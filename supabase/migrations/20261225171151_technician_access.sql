-- Phase 5: technicians, and the consent that lets one of them work on one
-- asset until a set time.
--
-- Nothing that earlier versions of the app use is removed, and what changes
-- only gets looser, so they keep working against this database.
--
-- Technicians never get to read a customer's tables. They go through the
-- functions below, and each function returns only what the customer agreed to.

-- New columns --------------------------------------------------------------

alter table public.access_permissions
  -- What the customer calls the person they invited.
  add column invite_name text check (char_length(invite_name) between 1 and 120),
  -- How long access lasts, counted from the day it is accepted. Until then,
  -- expires_at is the last moment the invitation can be accepted.
  add column access_days smallint check (access_days between 1 and 180);

-- An invitation by link has no email address, so a name is enough.
alter table public.access_permissions drop constraint access_permissions_check;
alter table public.access_permissions add constraint access_permissions_someone_invited
  check (technician_id is not null or invited_email is not null or invite_name is not null);

-- What the customer told the technician when declining a record.
alter table public.service_records
  add column review_note text check (char_length(review_note) between 1 and 500);

-- Only a hash of each link is kept, and out of the API's reach, so neither a
-- database leak nor a browser can turn it back into a working link.
create table private.invitation_links (
  permission_id uuid primary key references public.access_permissions (id) on delete cascade,
  token_hash bytea not null unique
);
revoke all on private.invitation_links from public, anon, authenticated, service_role;
alter table private.invitation_links enable row level security;

-- Helpers ------------------------------------------------------------------

-- The signed-in technician's access, if it is active at this moment. Every
-- function for technicians starts here.
create function private.active_access(p_permission_id uuid)
returns public.access_permissions
language sql
stable
security definer
set search_path = ''
as $$
  select p from public.access_permissions p
  join public.technicians t on t.id = p.technician_id
  where p.id = p_permission_id
    and t.user_id = (select auth.uid())
    and p.accepted_at is not null
    and p.revoked_at is null
    and p.expires_at > now();
$$;

create function private.is_member(p_household uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.household_members
    where household_id = p_household and user_id = (select auth.uid()));
$$;

-- Tells everyone in a household. `title` is the plain fallback, and `details`
-- lets the app word it in the reader's language.
create function private.notify_household(p_household uuid, p_kind text, p_title text, p_link text, p_details jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, kind, title, link, details)
  select user_id, p_kind, left(p_title, 200), p_link, p_details
  from public.household_members where household_id = p_household;
$$;
revoke all on function private.active_access(uuid), private.is_member(uuid),
  private.notify_household(uuid, text, text, text, jsonb)
  from public, anon, authenticated, service_role;

-- The technician's own profile ---------------------------------------------

-- The profile and its categories are saved together or not at all. It runs as
-- the caller, so the access rules on both tables apply.
create function public.save_technician_profile(p_profile jsonb, p_category_ids uuid[])
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  technician uuid;
begin
  insert into public.technicians as t (business_name, contact_phone, contact_email, about, city, state, service_areas)
  select r.business_name, r.contact_phone, r.contact_email, r.about, r.city, r.state, coalesce(r.service_areas, '{}')
  from jsonb_to_record(p_profile) as r (business_name text, contact_phone text, contact_email text,
    about text, city text, state text, service_areas text[])
  on conflict (user_id) do update set business_name = excluded.business_name,
    contact_phone = excluded.contact_phone, contact_email = excluded.contact_email, about = excluded.about,
    city = excluded.city, state = excluded.state, service_areas = excluded.service_areas
  returning t.id into technician;

  delete from public.technician_services s
  where s.technician_id = technician and s.category_id <> all (p_category_ids);
  insert into public.technician_services (technician_id, category_id)
  select technician, c from unnest(p_category_ids) as c
  on conflict (technician_id, category_id) do nothing;
  return technician;
end;
$$;

-- Giving and ending access: the customer -----------------------------------

-- Returns the secret for the link. This is the only time anyone can see it.
create function public.invite_technician(p_asset_id uuid, p_name text, p_access_days integer, p_can_view_history boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  household uuid;
  permission uuid;
  token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  select a.household_id into household from public.assets a
  where a.id = p_asset_id and private.is_member(a.household_id);
  if household is null then
    raise exception 'asset not found' using errcode = 'P0002';
  end if;

  -- One at a time for each household, so parallel requests can't slip past the limit.
  perform pg_advisory_xact_lock(hashtextextended('invite_technician:' || household, 0));
  if (select count(*) from public.access_permissions p
      where p.household_id = household and p.created_at > now() - interval '1 day') >= 20 then
    raise exception 'too many invitations today' using errcode = 'P0001', hint = 'rate_limited';
  end if;

  insert into public.access_permissions (household_id, asset_id, granted_by, invite_name, access_days, can_view_history, expires_at)
  values (household, p_asset_id, auth.uid(), trim(p_name), p_access_days, p_can_view_history, now() + interval '7 days')
  returning id into permission;
  insert into private.invitation_links (permission_id, token_hash)
  values (permission, extensions.digest(token, 'sha256'));
  return token;
end;
$$;

-- Ends access at once, or cancels an invitation that nobody has accepted.
create function public.end_technician_access(p_permission_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.access_permissions p set revoked_at = now()
  where p.id = p_permission_id and p.revoked_at is null and private.is_member(p.household_id);
  return found;
end;
$$;

-- Everyone this household has invited, with how to reach the ones who accepted.
create function public.household_technicians()
returns table (
  id uuid, asset_id uuid, asset_name text, invite_name text, can_view_history boolean,
  created_at timestamptz, accepted_at timestamptz, expires_at timestamptz, revoked_at timestamptz,
  business_name text, contact_phone text, contact_email text, city text, state text
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.asset_id, a.name, p.invite_name, p.can_view_history,
    p.created_at, p.accepted_at, p.expires_at, p.revoked_at,
    t.business_name, t.contact_phone, t.contact_email, t.city, t.state
  from public.access_permissions p
  join public.assets a on a.id = p.asset_id
  left join public.technicians t on t.id = p.technician_id
  where private.is_member(p.household_id)
  order by p.created_at desc, p.id;
$$;

-- Accepting: the technician ------------------------------------------------

-- What someone holding a working link sees before they accept.
create function public.preview_invitation(p_token text)
returns table (customer_name text, category_name text, category_slug text, access_days smallint, can_view_history boolean, own_household boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(f.full_name, ''), c.name, c.slug, p.access_days, p.can_view_history, private.is_member(p.household_id)
  from private.invitation_links l
  join public.access_permissions p on p.id = l.permission_id
  join public.assets a on a.id = p.asset_id
  join public.asset_categories c on c.id = a.category_id
  left join public.profiles f on f.id = p.granted_by
  where l.token_hash = extensions.digest(p_token, 'sha256')
    and (select auth.uid()) is not null
    and p.accepted_at is null and p.revoked_at is null and p.expires_at > now();
$$;

-- Returns the access it opened, or null if the link no longer works.
create function public.accept_invitation(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  technician public.technicians;
  permission public.access_permissions;
begin
  select * into technician from public.technicians t where t.user_id = auth.uid();
  if technician.id is null then
    raise exception 'no technician profile' using errcode = 'P0002';
  end if;

  -- Locked, so that two people opening the link at once can't both get in.
  select p.* into permission
  from public.access_permissions p join private.invitation_links l on l.permission_id = p.id
  where l.token_hash = extensions.digest(p_token, 'sha256')
  for update of p;
  if permission.id is null or permission.revoked_at is not null or permission.accepted_at is not null
    or permission.expires_at <= now() then
    return null;
  end if;
  -- Nobody confirms work on their own home.
  if private.is_member(permission.household_id) then
    raise exception 'own household' using errcode = '42501';
  end if;

  -- The newest invitation replaces any earlier access to the same asset.
  update public.access_permissions p set revoked_at = now()
  where p.asset_id = permission.asset_id and p.technician_id = technician.id
    and p.revoked_at is null and p.expires_at > now();
  update public.access_permissions p
  set technician_id = technician.id, accepted_at = now(), expires_at = now() + p.access_days * interval '1 day'
  where p.id = permission.id;
  delete from private.invitation_links l where l.permission_id = permission.id;

  perform private.notify_household(permission.household_id, 'access',
    technician.business_name || ' accepted your invitation', '/technicians',
    (select jsonb_build_object('event', 'accepted', 'business', technician.business_name, 'asset_id', a.id, 'asset_name', a.name)
     from public.assets a where a.id = permission.asset_id));
  return permission.id;
end;
$$;

-- What a technician can see ------------------------------------------------

create function public.technician_assets()
returns table (
  permission_id uuid, customer_name text, asset_name text, brand text, model_number text, serial_number text,
  category_slug text, category_name text, can_view_history boolean, accepted_at timestamptz, expires_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, coalesce(f.full_name, ''), a.name, a.brand, a.model_number, a.serial_number,
    c.slug, c.name, p.can_view_history, p.accepted_at, p.expires_at
  from public.access_permissions p
  join public.technicians t on t.id = p.technician_id and t.user_id = (select auth.uid())
  join public.assets a on a.id = p.asset_id
  join public.asset_categories c on c.id = a.category_id
  left join public.profiles f on f.id = p.granted_by
  where p.accepted_at is not null and p.revoked_at is null and p.expires_at > now()
  order by p.accepted_at desc, p.id;
$$;

-- Past work on the asset, if the customer chose to share it: what and when,
-- never what it cost, who did it or the customer's own notes.
create function public.technician_asset_history(p_permission_id uuid)
returns table (id uuid, service_date date, service_type text, description text, parts text[], confirmed boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.service_date, r.service_type, r.description,
    array(select s.name from public.service_parts s where s.service_record_id = r.id order by s.created_at, s.id),
    r.approval_status = 'approved'
  from private.active_access(p_permission_id) p
  join public.service_records r on r.asset_id = p.asset_id
  where p.can_view_history and r.approval_status in ('not_required', 'approved')
  order by r.service_date desc, r.id;
$$;

-- Everything the technician has sent. Once access ends they keep their own
-- work, but no longer see whose it was or what the asset is called.
create function public.technician_records()
returns table (
  id uuid, permission_id uuid, customer_name text, asset_name text, category_name text,
  service_date date, service_type text, description text, notes text,
  labour_charges numeric, parts_cost numeric, other_charges numeric, total_amount numeric,
  next_service_date date, parts jsonb, approval_status text, review_note text, reviewed_at timestamptz, updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, p.id, f.full_name, case when p.id is not null then a.name end, c.name,
    r.service_date, r.service_type, r.description, r.notes,
    r.labour_charges, r.parts_cost, r.other_charges, r.total_amount, r.next_service_date,
    (select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'quantity', s.quantity, 'unit_cost', s.unit_cost) order by s.created_at, s.id), '[]')
      from public.service_parts s where s.service_record_id = r.id),
    r.approval_status, r.review_note, r.reviewed_at, r.updated_at
  from public.technicians t
  join public.service_records r on r.technician_id = t.id
  join public.assets a on a.id = r.asset_id
  join public.asset_categories c on c.id = a.category_id
  left join public.access_permissions p on p.asset_id = r.asset_id and p.technician_id = t.id
    and p.accepted_at is not null and p.revoked_at is null and p.expires_at > now()
  left join public.profiles f on f.id = p.granted_by
  where t.user_id = (select auth.uid())
  order by r.service_date desc, r.created_at desc, r.id;
$$;

-- Sending a record ---------------------------------------------------------

-- Adds a record, or replaces one that isn't approved yet. Either way it waits
-- for the customer. Who sent it comes from the profile, never from the form.
create function public.send_service_record(p_permission_id uuid, p_id uuid, p_record jsonb, p_parts jsonb default '[]')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  access public.access_permissions := private.active_access(p_permission_id);
  technician public.technicians;
  record_id uuid := p_id;
begin
  if access.id is null or private.is_member(access.household_id) then
    raise exception 'no access' using errcode = '42501';
  end if;
  -- Held until the end, so that access can't be ended halfway through.
  perform 1 from public.access_permissions p where p.id = access.id and p.revoked_at is null for update;
  if not found then
    raise exception 'no access' using errcode = '42501';
  end if;
  if (p_record ->> 'service_date')::date > (now() at time zone 'Asia/Kolkata')::date then
    raise exception 'date in the future' using errcode = '22008';
  end if;
  if jsonb_array_length(p_parts) > 50 then
    raise exception 'too many parts' using errcode = '22023';
  end if;
  select * into technician from public.technicians t where t.id = access.technician_id;

  if record_id is null then
    if (select count(*) from public.service_records s
        where s.asset_id = access.asset_id and s.technician_id = technician.id and s.approval_status = 'pending') >= 20 then
      raise exception 'too many waiting records' using errcode = 'P0001', hint = 'rate_limited';
    end if;
    insert into public.service_records (
      household_id, asset_id, created_by, source, technician_id, approval_status, provider_name, provider_phone,
      service_date, service_type, description, labour_charges, parts_cost, other_charges, next_service_date, notes)
    select access.household_id, access.asset_id, auth.uid(), 'technician', technician.id, 'pending',
      technician.business_name, technician.contact_phone,
      r.service_date, r.service_type, r.description, r.labour_charges, r.parts_cost, r.other_charges, r.next_service_date, r.notes
    from jsonb_to_record(p_record) as r (
      service_date date, service_type text, description text, labour_charges numeric,
      parts_cost numeric, other_charges numeric, next_service_date date, notes text)
    returning id into record_id;
  else
    update public.service_records s
    set service_date = r.service_date, service_type = r.service_type, description = r.description,
      labour_charges = r.labour_charges, parts_cost = r.parts_cost, other_charges = r.other_charges,
      next_service_date = r.next_service_date, notes = r.notes,
      provider_name = technician.business_name, provider_phone = technician.contact_phone,
      approval_status = 'pending', review_note = null, reviewed_at = null
    from jsonb_to_record(p_record) as r (
      service_date date, service_type text, description text, labour_charges numeric,
      parts_cost numeric, other_charges numeric, next_service_date date, notes text)
    where s.id = record_id and s.asset_id = access.asset_id and s.technician_id = technician.id
      and s.approval_status in ('pending', 'rejected');
    if not found then
      raise exception 'record not found' using errcode = 'P0002';
    end if;
    delete from public.service_parts p where p.service_record_id = record_id;
  end if;

  insert into public.service_parts (household_id, service_record_id, name, part_number, quantity, unit_cost)
  select access.household_id, record_id, p.name, p.part_number, coalesce(p.quantity, 1), p.unit_cost
  from jsonb_to_recordset(p_parts) as p (name text, part_number text, quantity integer, unit_cost numeric);

  -- One unread notification for each record, however often it is corrected.
  delete from public.notifications n where n.link = '/service-history/' || record_id || '/review' and n.read_at is null;
  perform private.notify_household(access.household_id, 'service_record',
    technician.business_name || ' sent a service record for your approval',
    '/service-history/' || record_id || '/review',
    (select jsonb_build_object('event', 'sent', 'business', technician.business_name, 'asset_id', a.id, 'asset_name', a.name)
     from public.assets a where a.id = access.asset_id));
  return record_id;
end;
$$;

-- Takes back a record that the customer hasn't approved. It needs no access:
-- it only removes the technician's own claim.
create function public.withdraw_service_record(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.service_records s using public.technicians t
  where s.id = p_id and t.id = s.technician_id and t.user_id = auth.uid()
    and s.approval_status in ('pending', 'rejected');
  if not found then
    return false;
  end if;
  delete from public.notifications n where n.link = '/service-history/' || p_id || '/review';
  return true;
end;
$$;

-- Deciding on a record: the customer ---------------------------------------

-- `p_version` is the updated_at of the record the customer was looking at. If
-- the technician has changed it since, nothing happens and the answer is
-- "changed", so nobody approves an amount they haven't seen.
create function public.review_service_record(
  p_id uuid, p_version timestamptz, p_approve boolean, p_note text default null, p_reminder jsonb default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  record public.service_records;
begin
  select * into record from public.service_records s
  where s.id = p_id and s.source = 'technician' and private.is_member(s.household_id) for update;
  if record.id is null then
    return 'missing';
  end if;
  if record.approval_status <> 'pending' or record.updated_at <> p_version then
    return 'changed';
  end if;

  update public.service_records s
  set approval_status = case when p_approve then 'approved' else 'rejected' end,
    review_note = case when p_approve then null else nullif(trim(p_note), '') end, reviewed_at = now()
  where s.id = p_id;
  update public.notifications n set read_at = now()
  where n.link = '/service-history/' || p_id || '/review' and n.read_at is null;

  if p_approve and p_reminder ->> 'id' is not null then
    update public.maintenance_reminders m
    set due_date = coalesce(r.due_date, m.due_date), completed_at = r.completed_at, last_done_on = r.last_done_on
    from jsonb_to_record(p_reminder) as r (due_date date, completed_at timestamptz, last_done_on date)
    where m.id = (p_reminder ->> 'id')::uuid and m.asset_id = record.asset_id and m.household_id = record.household_id;
    if not found then
      raise exception 'reminder not found' using errcode = 'P0002';
    end if;
  elsif p_approve and p_reminder is not null then
    insert into public.maintenance_reminders (household_id, asset_id, created_by, title, due_date)
    select record.household_id, record.asset_id, auth.uid(), r.title, r.due_date
    from jsonb_to_record(p_reminder) as r (title text, due_date date);
  end if;
  return 'done';
end;
$$;

revoke all on function
  public.save_technician_profile(jsonb, uuid[]),
  public.invite_technician(uuid, text, integer, boolean),
  public.end_technician_access(uuid),
  public.household_technicians(),
  public.preview_invitation(text),
  public.accept_invitation(text),
  public.technician_assets(),
  public.technician_asset_history(uuid),
  public.technician_records(),
  public.send_service_record(uuid, uuid, jsonb, jsonb),
  public.withdraw_service_record(uuid),
  public.review_service_record(uuid, timestamptz, boolean, text, jsonb)
  from public, anon;
grant execute on function
  public.save_technician_profile(jsonb, uuid[]),
  public.invite_technician(uuid, text, integer, boolean),
  public.end_technician_access(uuid),
  public.household_technicians(),
  public.preview_invitation(text),
  public.accept_invitation(text),
  public.technician_assets(),
  public.technician_asset_history(uuid),
  public.technician_records(),
  public.send_service_record(uuid, uuid, jsonb, jsonb),
  public.withdraw_service_record(uuid),
  public.review_service_record(uuid, timestamptz, boolean, text, jsonb)
  to authenticated;
