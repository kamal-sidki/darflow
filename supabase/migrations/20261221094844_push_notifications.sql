create extension if not exists pg_cron;
create extension if not exists pg_net;

create table darflow.push_config (
  singleton boolean primary key default true check (singleton),
  dispatch_token text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  vapid jsonb
);
insert into darflow.push_config default values;

create table darflow.push_devices (
  endpoint text primary key,
  user_id uuid not null references darflow.members(user_id) on delete cascade,
  subscription jsonb not null,
  zone text not null,
  last_test timestamptz
);
create index push_devices_user_id_idx on darflow.push_devices(user_id);

create table darflow.push_deliveries (
  endpoint text not null references darflow.push_devices(endpoint) on delete cascade,
  event_key text not null,
  claimed_at timestamptz not null default now(),
  primary key (endpoint, event_key)
);
create index push_deliveries_claimed_at_idx on darflow.push_deliveries(claimed_at);

alter table darflow.push_config enable row level security;
alter table darflow.push_devices enable row level security;
alter table darflow.push_deliveries enable row level security;

create function public.darflow_push_keys(new_keys jsonb default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if new_keys is not null then
    update darflow.push_config set vapid = new_keys where vapid is null;
  end if;
  return (select vapid from darflow.push_config);
end
$$;

create function public.darflow_push_device(
  operation text, member_id uuid, device_endpoint text default null,
  device_subscription jsonb default null, device_zone text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  result jsonb;
begin
  if not exists (select 1 from darflow.members where user_id = member_id) then
    raise exception 'Household access denied' using errcode = '42501';
  end if;
  case operation
    when 'info' then
      return to_jsonb(exists (select 1 from darflow.push_devices where user_id = member_id and endpoint = device_endpoint));
    when 'register' then
      if not exists (select 1 from pg_catalog.pg_timezone_names where name = device_zone) then
        raise exception 'Invalid time zone' using errcode = '22023';
      end if;
      insert into darflow.push_devices (endpoint, user_id, subscription, zone)
      values (device_endpoint, member_id, device_subscription, device_zone)
      on conflict (endpoint) do update set subscription = excluded.subscription, zone = excluded.zone, user_id = excluded.user_id
      where push_devices.user_id = excluded.user_id
        or push_devices.subscription -> 'keys' = excluded.subscription -> 'keys';
      if not found then raise exception 'Invalid subscription' using errcode = '42501'; end if;
    when 'remove' then
      delete from darflow.push_devices where user_id = member_id and endpoint = device_endpoint;
    when 'test' then
      update darflow.push_devices
        set last_test = now()
        where user_id = member_id and endpoint = device_endpoint
          and (last_test is null or last_test < now() - interval '15 seconds')
        returning subscription into result;
      return result;
    else
      raise exception 'Invalid device operation' using errcode = '22023';
  end case;
  return null;
end
$$;

create function public.darflow_push_due(dispatcher text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  jobs jsonb;
begin
  if dispatcher is null or not exists (select 1 from darflow.push_config where dispatch_token = dispatcher) then
    raise exception 'Dispatch access denied' using errcode = '42501';
  end if;
  delete from darflow.push_deliveries where claimed_at < now() - interval '2 days';
  with local_devices as (
    select d.endpoint, h.snapshot, now() at time zone d.zone as local_now
    from darflow.push_devices d
    join darflow.members m on m.user_id = d.user_id
    join darflow.households h on h.id = m.household_id
  ), candidates as (
    select endpoint, local_now, 'bring' as kind,
      'bring:' || to_char(local_now, 'YYYY-MM-DD') as event_key,
      coalesce(nullif(snapshot #>> '{settings,bringTime}', ''), snapshot #>> '{settings,returnTime}') as clock
    from local_devices
    where snapshot #>> '{settings,bringAlerts}' = 'true'
      and exists (select 1 from jsonb_array_elements(snapshot -> 'bring') item
        where item ->> 'checked' = 'false' and item ->> 'date' <= to_char(local_now, 'YYYY-MM-DD'))
    union all
    select endpoint, local_now, 'reminder', 'reminder:' || (item ->> 'id') || ':' || (item ->> 'date'),
      coalesce(nullif(item ->> 'time', ''), '09:00')
    from local_devices cross join lateral jsonb_array_elements(snapshot -> 'reminders') item
    where snapshot #>> '{settings,taskAlerts}' = 'true'
      and item ->> 'completed' = 'false' and item ->> 'date' = to_char(local_now, 'YYYY-MM-DD')
  ), due as (
    select distinct c.endpoint, c.event_key, c.kind
    from candidates c
    where c.clock ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      and c.clock <= to_char(c.local_now, 'HH24:MI')
      and c.clock >= to_char(greatest(date_trunc('day', c.local_now), c.local_now - interval '15 minutes'), 'HH24:MI')
      and not exists (select 1 from darflow.push_deliveries sent
        where sent.endpoint = c.endpoint and sent.event_key = c.event_key)
    order by c.endpoint, c.event_key limit 50
  ), claimed as (
    insert into darflow.push_deliveries (endpoint, event_key)
    select endpoint, event_key from due on conflict do nothing
    returning endpoint, event_key
  )
  select coalesce(jsonb_agg(jsonb_build_object('subscription', d.subscription, 'tag', c.event_key, 'kind', due.kind)), '[]'::jsonb)
  into jobs
  from claimed c join due using (endpoint, event_key)
  join darflow.push_devices d using (endpoint);
  return jobs;
end
$$;

create function public.darflow_push_failed(device_endpoint text, event_key text, expired boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if expired then
    delete from darflow.push_devices where endpoint = device_endpoint;
  elsif event_key is not null then
    delete from darflow.push_deliveries d where d.endpoint = device_endpoint and d.event_key = darflow_push_failed.event_key;
  end if;
end
$$;

create function darflow.push_tick(function_url text)
returns void language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from darflow.push_devices) then
    perform net.http_post(
      url := function_url,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-darflow-dispatch',
        (select dispatch_token from darflow.push_config)),
      body := '{"action":"dispatch"}'::jsonb,
      timeout_milliseconds := 10000
    );
  end if;
end
$$;

revoke execute on function public.darflow_push_keys(jsonb),
  public.darflow_push_device(text, uuid, text, jsonb, text),
  public.darflow_push_due(text), public.darflow_push_failed(text, text, boolean)
  from public, anon, authenticated;
grant execute on function public.darflow_push_keys(jsonb),
  public.darflow_push_device(text, uuid, text, jsonb, text),
  public.darflow_push_due(text), public.darflow_push_failed(text, text, boolean)
  to service_role;
