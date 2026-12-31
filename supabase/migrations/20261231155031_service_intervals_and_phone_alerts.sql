-- A service interval for each asset, and alerts that reach a phone or computer
-- even when Fixfolio is closed.
--
-- Everything here is added. Nothing that earlier versions of the app use is
-- changed or removed, so they keep working against this database.

-- The interval is an ordinary repeating reminder with this mark, so the list,
-- the dashboard and the daily job already know what to do with it. The mark
-- lets the asset's own form find it again.
alter table public.maintenance_reminders
  add column is_service_interval boolean not null default false;
create unique index maintenance_reminders_one_interval_idx
  on public.maintenance_reminders (asset_id) where is_service_interval;

-- Devices that asked for alerts --------------------------------------------

create table public.push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- The login that turned it on. Logging out there ends the alerts too.
  session_id uuid not null,
  -- Where the browser's own push service takes messages for this device. Anyone
  -- who has it and the keys could send to it, so the API never returns them.
  endpoint text not null unique check (char_length(endpoint) <= 1000),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  created_at timestamptz not null default now()
);
create index push_devices_user_idx on public.push_devices (user_id);
alter table public.push_devices enable row level security;
revoke all on public.push_devices from public, anon, authenticated;
grant select (id, user_id, created_at) on public.push_devices to authenticated;
create policy "Read own devices" on public.push_devices
  for select to authenticated using (user_id = (select auth.uid()));

alter table public.notifications add column pushed_at timestamptz;

-- `push_function_url` stays empty until the function is deployed. The keys are
-- made by that function on its first run, and the private one never leaves here
-- except to it.
alter table private.job_settings
  add column push_function_url text,
  add column push_public_key text,
  add column push_private_key text;
alter table private.job_runs
  add column push_status text not null default 'not_configured'
    check (push_status in ('not_configured', 'started', 'ready', 'failing')),
  add column pushes_sent integer not null default 0;

-- The key a browser needs to subscribe, or null while phone alerts aren't set up.
create function public.push_public_key()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select push_public_key from private.job_settings where push_function_url is not null;
$$;

-- Remembers this device for the signed-in person. Someone else may have used it
-- before, so the newest login takes it over.
create function public.save_push_device(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  person uuid := (select auth.uid());
  login uuid := ((select auth.jwt()) ->> 'session_id')::uuid;
begin
  if person is null or login is null then
    raise exception 'login needed' using errcode = '42501';
  end if;
  -- Our server sends to this address, so only the browsers' real push services count.
  if p_endpoint is null or p_endpoint !~ ('^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|'
    || '([a-z0-9-]+\.)+push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)/') then
    raise exception 'unknown push service' using errcode = '22023';
  end if;
  insert into public.push_devices as d (user_id, session_id, endpoint, p256dh, auth)
  values (person, login, p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, session_id = excluded.session_id, p256dh = excluded.p256dh, auth = excluded.auth,
      created_at = now();
  -- Ten devices are plenty for one person. The oldest make room.
  delete from public.push_devices d where d.user_id = person and d.id not in (
    select k.id from public.push_devices k where k.user_id = person order by k.created_at desc, k.id limit 10);
end;
$$;

create function public.remove_push_device(p_endpoint text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_devices where endpoint = p_endpoint and user_id = (select auth.uid());
$$;

revoke all on function public.push_public_key(), public.save_push_device(text, text, text),
  public.remove_push_device(text) from public, anon;
grant execute on function public.push_public_key(), public.save_push_device(text, text, text),
  public.remove_push_device(text) to authenticated;

-- What the push function may do ---------------------------------------------

-- Returns the key pair. Given one, it is kept only if there is none yet, so two
-- first runs at once still end up with the same pair.
create function public.push_keys(p_secret text, p_public text default null, p_private text default null)
returns table (public_key text, private_key text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_job_secret(p_secret);
  if p_public is not null and p_private is not null then
    update private.job_settings set push_public_key = p_public, push_private_key = p_private
    where push_private_key is null;
  end if;
  return query select s.push_public_key, s.push_private_key from private.job_settings s;
end;
$$;

-- Hands out each person's waiting alerts with their devices, and marks them as
-- sent at the same moment, so two runs at once cannot send the same one twice.
create function public.claim_push_alerts(p_secret text, p_limit integer)
returns table (user_id uuid, devices jsonb, items jsonb)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform private.check_job_secret(p_secret);
  delete from public.push_devices d where not exists (
    select 1 from auth.sessions s where s.id = d.session_id and (s.not_after is null or s.not_after > now()));
  return query
  with waiting as (
    select n.id, n.user_id
    from public.notifications n
    where n.pushed_at is null and n.read_at is null
      and n.kind in ('maintenance', 'warranty')
      and n.created_at > now() - interval '2 days'
      and exists (select 1 from public.push_devices d where d.user_id = n.user_id)
    for update of n skip locked
  ), chosen as (
    select distinct w.user_id from waiting w limit greatest(0, p_limit)
  ), claimed as (
    update public.notifications n set pushed_at = now()
    from waiting w join chosen c on c.user_id = w.user_id
    where n.id = w.id
    returning n.id, n.user_id, n.kind, n.title, n.link, n.details
  )
  select c.user_id,
    (select jsonb_agg(jsonb_build_object('endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth))
      from public.push_devices d where d.user_id = c.user_id),
    jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'title', c.title, 'link', c.link, 'details', c.details)
      order by c.details ->> 'date', c.title)
  from claimed c
  group by c.user_id;
end;
$$;

-- Records how the run went, puts back alerts that reached no device, and forgets
-- devices that their push service says are gone.
create function public.finish_push_alerts(p_secret text, p_status text, p_sent integer, p_failed uuid[], p_gone text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_job_secret(p_secret);
  update public.notifications set pushed_at = null where id = any (p_failed);
  delete from public.push_devices where endpoint = any (p_gone);
  update private.job_runs set push_status = p_status, pushes_sent = p_sent
  where id = (select max(id) from private.job_runs);
end;
$$;

revoke all on function public.push_keys(text, text, text), public.claim_push_alerts(text, integer),
  public.finish_push_alerts(text, text, integer, uuid[], text[]) from public, anon, authenticated;
grant execute on function public.push_keys(text, text, text), public.claim_push_alerts(text, integer),
  public.finish_push_alerts(text, text, integer, uuid[], text[]) to service_role;

-- The daily job now calls both functions. -----------------------------------

create or replace function private.run_daily_reminders()
returns void
language plpgsql
set search_path = ''
as $$
declare
  settings private.job_settings;
  added integer;
  target text;
begin
  added := private.create_due_notifications((now() at time zone 'Asia/Kolkata')::date);
  select * into settings from private.job_settings;
  insert into private.job_runs (notifications_created, email_status, push_status)
  values (added,
    case when settings.email_function_url is null then 'not_configured' else 'started' end,
    case when settings.push_function_url is null then 'not_configured' else 'started' end);
  delete from private.job_runs where ran_at < now() - interval '90 days';

  foreach target in array array_remove(array[settings.email_function_url, settings.push_function_url], null) loop
    -- Sent after this transaction commits, so the functions see the new rows.
    perform net.http_post(
      url := target,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-secret', settings.job_secret),
      body := '{}'::jsonb,
      timeout_milliseconds := 10000);
  end loop;
end;
$$;
