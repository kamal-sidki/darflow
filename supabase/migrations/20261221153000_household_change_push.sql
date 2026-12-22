create table darflow.push_events (
  event_key text primary key default ('change:' || gen_random_uuid()::text),
  household_id uuid not null references darflow.households(id) on delete cascade,
  actor_id uuid,
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);
create index push_events_created_at_idx on darflow.push_events(created_at);
alter table darflow.push_events enable row level security;

create function darflow.household_change_push()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  collection text;
  label text;
  old_item jsonb;
  new_item jsonb;
  item_id text;
  item_name text;
  operation text;
  event_title text;
  event_body text;
begin
  foreach collection in array array['products', 'bring', 'meals', 'reminders'] loop
    label := case collection when 'products' then 'Course' when 'bring' then 'À ramener'
      when 'meals' then 'Repas' else 'Rappel' end;
    for old_item in select value from jsonb_array_elements(coalesce(old.snapshot -> collection, '[]'::jsonb)) loop
      item_id := old_item ->> 'id';
      select value into new_item from jsonb_array_elements(coalesce(new.snapshot -> collection, '[]'::jsonb))
        where value ->> 'id' = item_id limit 1;
      if new_item is null then
        item_name := coalesce(old_item ->> 'name', label);
        operation := 'supprimé';
      elsif new_item is distinct from old_item then
        item_name := coalesce(new_item ->> 'name', label);
        operation := 'modifié';
      else
        continue;
      end if;
      event_title := label || ' ' || operation;
      event_body := item_name;
      if collection = 'meals' then event_body := coalesce(new_item ->> 'date', old_item ->> 'date', '') || ' · ' || item_name; end if;
      insert into darflow.push_events (household_id, actor_id, title, body)
        values (new.id, auth.uid(), event_title, event_body);
      new_item := null;
    end loop;
    for new_item in select value from jsonb_array_elements(coalesce(new.snapshot -> collection, '[]'::jsonb)) loop
      item_id := new_item ->> 'id';
      if not exists (select 1 from jsonb_array_elements(coalesce(old.snapshot -> collection, '[]'::jsonb)) value
          where value ->> 'id' = item_id) then
        item_name := coalesce(new_item ->> 'name', label);
        event_title := label || ' ajouté';
        event_body := item_name;
        if collection = 'meals' then event_body := coalesce(new_item ->> 'date', '') || ' · ' || item_name; end if;
        insert into darflow.push_events (household_id, actor_id, title, body)
          values (new.id, auth.uid(), event_title, event_body);
      end if;
    end loop;
  end loop;
  return new;
end
$$;

create trigger darflow_household_change_push
after update of snapshot on darflow.households
for each row when (old.snapshot is distinct from new.snapshot)
execute function darflow.household_change_push();

create function public.darflow_push_events(dispatcher text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare jobs jsonb;
begin
  if dispatcher is null or not exists (select 1 from darflow.push_config where dispatch_token = dispatcher) then
    raise exception 'Dispatch access denied' using errcode = '42501';
  end if;
  delete from darflow.push_events where created_at < now() - interval '7 days';
  with due as (
    select d.endpoint, e.event_key, e.title, e.body
    from darflow.push_events e
    join darflow.members m on m.household_id = e.household_id
    join darflow.push_devices d on d.user_id = m.user_id
    where e.actor_id is distinct from d.user_id
      and not exists (select 1 from darflow.push_deliveries sent
        where sent.endpoint = d.endpoint and sent.event_key = e.event_key)
    order by e.created_at limit 50
  ), claimed as (
    insert into darflow.push_deliveries (endpoint, event_key)
    select endpoint, event_key from due on conflict do nothing
    returning endpoint, event_key
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'subscription', d.subscription, 'tag', due.event_key, 'kind', 'change',
    'title', due.title, 'body', due.body)), '[]'::jsonb)
  into jobs from claimed join due using (endpoint, event_key)
  join darflow.push_devices d using (endpoint);
  return jobs;
end
$$;

revoke execute on function public.darflow_push_events(text) from public, anon, authenticated;
grant execute on function public.darflow_push_events(text) to service_role;
