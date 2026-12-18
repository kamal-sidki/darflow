begin;

create schema darflow;
revoke all on schema darflow from public, anon, authenticated;

create table darflow.households (
  id uuid primary key default gen_random_uuid(),
  revision integer not null default 1,
  snapshot jsonb not null check (
    octet_length(snapshot::text) <= 1000000
    and snapshot ?& array['products', 'bring', 'meals', 'ideas', 'reminders', 'settings']
    and jsonb_typeof(snapshot -> 'products') = 'array'
    and jsonb_typeof(snapshot -> 'bring') = 'array'
    and jsonb_typeof(snapshot -> 'meals') = 'array'
    and jsonb_typeof(snapshot -> 'ideas') = 'array'
    and jsonb_typeof(snapshot -> 'reminders') = 'array'
    and jsonb_typeof(snapshot -> 'settings') = 'object'
  )
);

create table darflow.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  household_id uuid not null references darflow.households(id) on delete cascade
);

create table darflow.invites (
  household_id uuid primary key references darflow.households(id) on delete cascade,
  creator uuid not null references darflow.members(user_id) on delete cascade,
  code_hash bytea unique not null,
  expires_at timestamptz not null
);

alter table darflow.households enable row level security;
alter table darflow.members enable row level security;
alter table darflow.invites enable row level security;

create function darflow.household_for_user()
returns uuid language sql stable set search_path = '' as $$
  select household_id from darflow.members where user_id = auth.uid()
$$;

create function public.darflow_read()
returns jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(h) from darflow.households h where h.id = darflow.household_for_user()
$$;

create function public.darflow_create(initial_snapshot jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  house uuid;
begin
  if caller is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(caller::text, 0));
  house := darflow.household_for_user();
  if house is null then
    insert into darflow.households(snapshot) values (initial_snapshot) returning id into house;
    insert into darflow.members values (caller, house);
  end if;
  return public.darflow_read();
end
$$;

create function public.darflow_write(house_id uuid, previous_revision integer, next_snapshot jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  updated darflow.households;
begin
  if house_id is distinct from darflow.household_for_user() or house_id is null then
    raise exception 'Household access denied' using errcode = '42501';
  end if;
  update darflow.households h
  set snapshot = next_snapshot, revision = h.revision + 1
  where h.id = house_id and h.revision = previous_revision
  returning h.* into updated;
  if not found then return null; end if;
  return to_jsonb(updated);
end
$$;

create function public.darflow_invite()
returns text language plpgsql security definer set search_path = '' as $$
declare
  house uuid := darflow.household_for_user();
  code text := replace(gen_random_uuid()::text, '-', '');
begin
  if house is null then raise exception 'Household access denied' using errcode = '42501'; end if;
  insert into darflow.invites values (house, auth.uid(), sha256(convert_to(code, 'UTF8')), now() + interval '20 minutes')
  on conflict (household_id) do update
  set creator = excluded.creator, code_hash = excluded.code_hash, expires_at = excluded.expires_at;
  return code;
end
$$;

create function public.darflow_join(invitation text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  house uuid;
begin
  if caller is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if invitation is null or invitation !~ '^[0-9a-f]{32}$' then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended(caller::text, 0));
  if darflow.household_for_user() is not null then return public.darflow_read(); end if;
  delete from darflow.invites i
    where i.code_hash = sha256(convert_to(invitation, 'UTF8')) and i.expires_at > now()
    returning i.household_id into house;
  if house is null then return null; end if;
  insert into darflow.members values (caller, house);
  return public.darflow_read();
end
$$;

create function public.darflow_leave()
returns void language sql security definer set search_path = '' as $$
  delete from darflow.members where user_id = auth.uid()
$$;

revoke execute on function public.darflow_read(), public.darflow_create(jsonb),
  public.darflow_write(uuid, integer, jsonb), public.darflow_invite(),
  public.darflow_join(text), public.darflow_leave() from public, anon, authenticated;
grant execute on function public.darflow_read(), public.darflow_create(jsonb),
  public.darflow_write(uuid, integer, jsonb), public.darflow_invite(),
  public.darflow_join(text), public.darflow_leave() to authenticated;

commit;
