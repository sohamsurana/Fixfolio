-- Phase 3: saving a service record in one step, warranty alerts, and the one
-- scheduled job a day that turns due dates into notifications and emails.
--
-- Everything here is added. Nothing that earlier versions of the app use is
-- changed or removed, so they keep working against this database.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net;

-- New columns --------------------------------------------------------------

-- How many days before the end date to send an alert. Empty means none.
alter table public.warranties
  add column notify_days_before smallint[] not null default '{30,7,0}'
    check (cardinality(notify_days_before) <= 10
      and 0 <= all (notify_days_before) and 365 >= all (notify_days_before));
grant update (notify_days_before) on public.warranties to authenticated;

alter table public.maintenance_reminders add column last_done_on date;
grant update (last_done_on) on public.maintenance_reminders to authenticated;

-- `details` holds the asset's name and the date, so that the app and the email
-- can word the message in the reader's language. `title` is the plain fallback.
alter table public.notifications
  add column warranty_id uuid references public.warranties (id) on delete cascade,
  add column details jsonb not null default '{}';
create index notifications_warranty_idx on public.notifications (warranty_id);
create index notifications_email_queue_idx on public.notifications (created_at)
  where emailed_at is null;

-- Saving a service record --------------------------------------------------

-- The record, its parts, its receipt and the reminder it settles are saved
-- together or not at all. It runs as the caller, so every access rule applies.
create function public.save_service_record(
  p_id uuid,
  p_asset_id uuid,
  p_record jsonb,
  p_parts jsonb default '[]',
  p_receipt jsonb default null,
  p_reminder jsonb default null
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  household uuid;
  record_id uuid := p_id;
begin
  select a.household_id into household from public.assets a where a.id = p_asset_id;
  if household is null then
    raise exception 'asset not found' using errcode = 'P0002';
  end if;

  if record_id is null then
    insert into public.service_records (
      household_id, asset_id, service_date, service_type, provider_name, provider_phone,
      description, labour_charges, parts_cost, other_charges, next_service_date, notes)
    select household, p_asset_id, r.service_date, r.service_type, r.provider_name, r.provider_phone,
      r.description, r.labour_charges, r.parts_cost, r.other_charges, r.next_service_date, r.notes
    from jsonb_to_record(p_record) as r (
      service_date date, service_type text, provider_name text, provider_phone text, description text,
      labour_charges numeric, parts_cost numeric, other_charges numeric, next_service_date date, notes text)
    returning id into record_id;
  else
    update public.service_records s
    set service_date = r.service_date, service_type = r.service_type,
      provider_name = r.provider_name, provider_phone = r.provider_phone, description = r.description,
      labour_charges = r.labour_charges, parts_cost = r.parts_cost, other_charges = r.other_charges,
      next_service_date = r.next_service_date, notes = r.notes
    from jsonb_to_record(p_record) as r (
      service_date date, service_type text, provider_name text, provider_phone text, description text,
      labour_charges numeric, parts_cost numeric, other_charges numeric, next_service_date date, notes text)
    where s.id = record_id and s.asset_id = p_asset_id and s.source = 'customer';
    if not found then
      raise exception 'service record not found' using errcode = 'P0002';
    end if;
    delete from public.service_parts p where p.service_record_id = record_id;
  end if;

  insert into public.service_parts (household_id, service_record_id, name, part_number, quantity, unit_cost)
  select household, record_id, p.name, p.part_number, coalesce(p.quantity, 1), p.unit_cost
  from jsonb_to_recordset(p_parts) as p (name text, part_number text, quantity integer, unit_cost numeric);

  if p_receipt is not null then
    insert into public.documents (
      household_id, asset_id, service_record_id, kind, file_name, storage_path, mime_type, size_bytes)
    select household, p_asset_id, record_id, 'receipt', d.file_name, d.storage_path, d.mime_type, d.size_bytes
    from jsonb_to_record(p_receipt) as d (file_name text, storage_path text, mime_type text, size_bytes integer);
  end if;

  if p_reminder ->> 'id' is not null then
    update public.maintenance_reminders m
    set due_date = coalesce(r.due_date, m.due_date), completed_at = r.completed_at, last_done_on = r.last_done_on
    from jsonb_to_record(p_reminder) as r (due_date date, completed_at timestamptz, last_done_on date)
    where m.id = (p_reminder ->> 'id')::uuid and m.asset_id = p_asset_id;
    if not found then
      raise exception 'reminder not found' using errcode = 'P0002';
    end if;
  elsif p_reminder is not null then
    insert into public.maintenance_reminders (household_id, asset_id, title, due_date)
    select household, p_asset_id, r.title, r.due_date
    from jsonb_to_record(p_reminder) as r (title text, due_date date);
  end if;

  return record_id;
end;
$$;
revoke all on function public.save_service_record(uuid, uuid, jsonb, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.save_service_record(uuid, uuid, jsonb, jsonb, jsonb, jsonb) to authenticated;

-- The daily job ------------------------------------------------------------

-- One row. `email_function_url` stays empty until email is set up, and then the
-- job creates in-app notifications only.
create table private.job_settings (
  only_row boolean primary key default true check (only_row),
  email_function_url text,
  job_secret text not null default encode(extensions.gen_random_bytes(32), 'hex')
);
insert into private.job_settings default values;

-- What happened on each run, for the app to report and for finding problems.
create table private.job_runs (
  id bigint generated always as identity primary key,
  ran_at timestamptz not null default now(),
  notifications_created integer not null,
  email_status text not null default 'not_configured'
    check (email_status in ('not_configured', 'started', 'ready', 'failing')),
  emails_sent integer not null default 0
);
revoke all on private.job_settings, private.job_runs from public, anon, authenticated, service_role;
alter table private.job_settings enable row level security;
alter table private.job_runs enable row level security;

-- Adds the notifications that are due on p_today. Running it again adds nothing.
create function private.create_due_notifications(p_today date)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  added integer;
begin
  with due as (
    select r.household_id, r.id as reminder_id, null::uuid as warranty_id, 'maintenance' as kind,
      r.title, r.due_date as on_date, r.notify_days_before as days, r.created_at,
      jsonb_build_object('asset_id', a.id, 'asset_name', a.name, 'date', r.due_date) as details
    from public.maintenance_reminders r join public.assets a on a.id = r.asset_id
    where r.kind = 'maintenance' and r.completed_at is null
    union all
    select w.household_id, null, w.id, 'warranty', 'Warranty ends', w.end_date, w.notify_days_before, w.created_at,
      jsonb_build_object('asset_id', a.id, 'asset_name', a.name, 'date', w.end_date, 'warranty_type', w.warranty_type)
    from public.warranties w join public.assets a on a.id = w.asset_id
    where w.end_date is not null
  ), points as (
    -- Only the nearest alert day that has passed, so a missed run sends one
    -- alert and not several. Older than a week is too late to be useful, and
    -- days before the entry was made were never promised.
    select distinct on (due.reminder_id, due.warranty_id) due.*, d as days_before
    from due cross join lateral unnest(due.days) as d
    where due.on_date - d between p_today - 7 and p_today
      and due.on_date - d >= (due.created_at at time zone 'Asia/Kolkata')::date
    order by due.reminder_id, due.warranty_id, d
  )
  insert into public.notifications (user_id, reminder_id, warranty_id, kind, title, link, details, dedupe_key)
  select m.user_id, p.reminder_id, p.warranty_id, p.kind, p.title,
    '/assets/' || (p.details ->> 'asset_id') || '?tab=' || p.kind, p.details,
    p.kind || ':' || coalesce(p.reminder_id, p.warranty_id) || ':' || p.on_date || ':' || p.days_before
  from points p join public.household_members m on m.household_id = p.household_id
  on conflict (user_id, dedupe_key) do nothing;
  get diagnostics added = row_count;
  return added;
end;
$$;

create function private.run_daily_reminders()
returns void
language plpgsql
set search_path = ''
as $$
declare
  settings private.job_settings;
  added integer;
begin
  added := private.create_due_notifications((now() at time zone 'Asia/Kolkata')::date);
  select * into settings from private.job_settings;
  insert into private.job_runs (notifications_created, email_status)
  values (added, case when settings.email_function_url is null then 'not_configured' else 'started' end);
  delete from private.job_runs where ran_at < now() - interval '90 days';

  if settings.email_function_url is not null then
    -- Sent after this transaction commits, so the function sees the new rows.
    perform net.http_post(
      url := settings.email_function_url,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-secret', settings.job_secret),
      body := '{}'::jsonb,
      timeout_milliseconds := 10000);
  end if;
end;
$$;
revoke all on function private.create_due_notifications(date), private.run_daily_reminders()
  from public, anon, authenticated, service_role;

-- 02:30 UTC is 8:00 in the morning in India.
select cron.schedule('fixfolio-daily-reminders', '30 2 * * *', 'select private.run_daily_reminders()');

-- What the email function may do --------------------------------------------

create function private.check_job_secret(p_secret text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_secret is null or not exists (select 1 from private.job_settings where job_secret = p_secret) then
    raise exception 'wrong job secret' using errcode = '42501';
  end if;
end;
$$;
revoke all on function private.check_job_secret(text) from public, anon, authenticated, service_role;

-- Hands out one digest per person and marks those notifications as emailed, so
-- that two runs at once cannot send the same thing twice. Only people who have
-- confirmed their address and want emails are included, and only about alerts
-- from the last two days that they haven't seen in the app.
create function public.claim_reminder_emails(p_secret text, p_limit integer)
returns table (user_id uuid, email text, full_name text, items jsonb)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform private.check_job_secret(p_secret);
  return query
  with waiting as (
    select n.id, n.user_id
    from public.notifications n
    join public.profiles p on p.id = n.user_id and p.email_notifications
    join auth.users u on u.id = n.user_id and u.email is not null and u.email_confirmed_at is not null
    where n.emailed_at is null and n.read_at is null
      and n.kind in ('maintenance', 'warranty')
      and n.created_at > now() - interval '2 days'
    for update of n skip locked
  ), chosen as (
    select distinct w.user_id from waiting w limit greatest(0, p_limit)
  ), claimed as (
    update public.notifications n set emailed_at = now()
    from waiting w join chosen c on c.user_id = w.user_id
    where n.id = w.id
    returning n.id, n.user_id, n.kind, n.title, n.link, n.details
  )
  select c.user_id, u.email::text, p.full_name,
    jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'title', c.title, 'link', c.link, 'details', c.details)
      order by c.details ->> 'date', c.title)
  from claimed c
  join auth.users u on u.id = c.user_id
  join public.profiles p on p.id = c.user_id
  group by c.user_id, u.email, p.full_name;
end;
$$;

-- Records how the run went and puts back the notifications that did not go out.
create function public.finish_reminder_emails(p_secret text, p_status text, p_sent integer, p_failed uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_job_secret(p_secret);
  update public.notifications set emailed_at = null where id = any (p_failed);
  update private.job_runs set email_status = p_status, emails_sent = p_sent
  where id = (select max(id) from private.job_runs);
end;
$$;
revoke all on function public.claim_reminder_emails(text, integer),
  public.finish_reminder_emails(text, text, integer, uuid[]) from public, anon, authenticated;
grant execute on function public.claim_reminder_emails(text, integer),
  public.finish_reminder_emails(text, text, integer, uuid[]) to service_role;

-- Lets the app say plainly whether emails go out.
create function public.email_reminders_ready()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select email_status = 'ready' from private.job_runs
    where email_status <> 'started' order by id desc limit 1), false);
$$;
revoke all on function public.email_reminders_ready() from public, anon;
grant execute on function public.email_reminders_ready() to authenticated;
