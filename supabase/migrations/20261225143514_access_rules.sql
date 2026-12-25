-- Access rules. Everything is closed first, then opened one grant at a time.
--
-- Not opened yet, on purpose:
--   * technicians reading or writing customer data (Phase 5)
--   * public resale reports (Phase 6)
-- Until those phases add narrow functions for them, nobody outside a household
-- can reach its rows.

-- Close everything ---------------------------------------------------------

revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

do $$
declare
  t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

grant select, insert, update, delete on all tables in schema public to service_role;

-- Membership checks --------------------------------------------------------

-- Security definer so that policies can check membership without recursing
-- into the policies on household_members.
create function private.my_household_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select household_id from public.household_members where user_id = (select auth.uid());
$$;

create function private.my_owned_household_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.households where owner_id = (select auth.uid());
$$;

create function private.my_technician_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.technicians where user_id = (select auth.uid());
$$;

revoke all on function
  private.my_household_ids(), private.my_owned_household_ids(), private.my_technician_id()
  from public;
grant usage on schema private to authenticated;
grant execute on function
  private.my_household_ids(), private.my_owned_household_ids(), private.my_technician_id()
  to authenticated;

-- Profiles -----------------------------------------------------------------

grant select on public.profiles to authenticated;
grant update (full_name, phone, city, state, locale, email_notifications, onboarded_at)
  on public.profiles to authenticated;

create policy "Read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "Update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Households ---------------------------------------------------------------

grant select on public.households to authenticated;
grant update (name) on public.households to authenticated;

create policy "Members read their household" on public.households
  for select to authenticated using (id in (select private.my_household_ids()));
create policy "Owner renames the household" on public.households
  for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- No insert policy: nobody can add themselves, or anyone else, to a household.
grant select, delete on public.household_members to authenticated;

create policy "Members see who is in their household" on public.household_members
  for select to authenticated using (household_id in (select private.my_household_ids()));
create policy "Owner removes members, members can leave" on public.household_members
  for delete to authenticated
  using (
    role <> 'owner'
    and (user_id = (select auth.uid())
      or household_id in (select private.my_owned_household_ids()))
  );

-- Categories ---------------------------------------------------------------

grant select on public.asset_categories to anon, authenticated;
create policy "Anyone reads categories" on public.asset_categories
  for select to anon, authenticated using (true);

-- Household records --------------------------------------------------------

grant select, insert, delete on
  public.assets, public.documents, public.warranties, public.maintenance_reminders,
  public.service_records, public.service_parts
  to authenticated;

-- Column lists keep household_id, created_by and similar fields fixed for good.
grant update (category_id, name, brand, model_number, serial_number, purchase_date,
  purchase_price, purchase_location, seller_name, condition, expected_resale_price,
  image_path, notes) on public.assets to authenticated;
grant update (asset_id, service_record_id, warranty_id, kind, file_name)
  on public.documents to authenticated;
grant update (warranty_type, provider, start_date, end_date, coverage_notes, source)
  on public.warranties to authenticated;
grant update (title, due_date, repeat_every, repeat_unit, notify_days_before,
  estimated_cost, completed_at) on public.maintenance_reminders to authenticated;
grant update (service_date, service_type, provider_name, provider_phone, description,
  labour_charges, parts_cost, other_charges, next_service_date, notes)
  on public.service_records to authenticated;
grant update (name, part_number, quantity, unit_cost)
  on public.service_parts to authenticated;

create policy "Household reads assets" on public.assets
  for select to authenticated using (household_id in (select private.my_household_ids()));
create policy "Household adds assets" on public.assets
  for insert to authenticated with check (
    household_id in (select private.my_household_ids())
    and created_by = (select auth.uid()));
create policy "Household edits assets" on public.assets
  for update to authenticated
  using (household_id in (select private.my_household_ids()))
  with check (household_id in (select private.my_household_ids()));
create policy "Household deletes assets" on public.assets
  for delete to authenticated using (household_id in (select private.my_household_ids()));

create policy "Household reads documents" on public.documents
  for select to authenticated using (household_id in (select private.my_household_ids()));
create policy "Household adds documents" on public.documents
  for insert to authenticated with check (
    household_id in (select private.my_household_ids())
    and uploaded_by = (select auth.uid()));
create policy "Household edits documents" on public.documents
  for update to authenticated
  using (household_id in (select private.my_household_ids()))
  with check (household_id in (select private.my_household_ids()));
create policy "Household deletes documents" on public.documents
  for delete to authenticated using (household_id in (select private.my_household_ids()));

create policy "Household reads warranties" on public.warranties
  for select to authenticated using (household_id in (select private.my_household_ids()));
create policy "Household adds warranties" on public.warranties
  for insert to authenticated
  with check (household_id in (select private.my_household_ids()));
create policy "Household edits warranties" on public.warranties
  for update to authenticated
  using (household_id in (select private.my_household_ids()))
  with check (household_id in (select private.my_household_ids()));
create policy "Household deletes warranties" on public.warranties
  for delete to authenticated using (household_id in (select private.my_household_ids()));

create policy "Household reads reminders" on public.maintenance_reminders
  for select to authenticated using (household_id in (select private.my_household_ids()));
create policy "Household adds reminders" on public.maintenance_reminders
  for insert to authenticated with check (
    household_id in (select private.my_household_ids())
    and created_by = (select auth.uid()));
create policy "Household edits reminders" on public.maintenance_reminders
  for update to authenticated
  using (household_id in (select private.my_household_ids()))
  with check (household_id in (select private.my_household_ids()));
create policy "Household deletes reminders" on public.maintenance_reminders
  for delete to authenticated using (household_id in (select private.my_household_ids()));

-- A household writes only its own entries. It cannot create or alter a
-- provider's record, so a "verified" badge can never be self-awarded.
create policy "Household reads service records" on public.service_records
  for select to authenticated using (household_id in (select private.my_household_ids()));
create policy "Household adds its own service records" on public.service_records
  for insert to authenticated with check (
    household_id in (select private.my_household_ids())
    and created_by = (select auth.uid())
    and source = 'customer');
create policy "Household edits its own service records" on public.service_records
  for update to authenticated
  using (household_id in (select private.my_household_ids()) and source = 'customer')
  with check (household_id in (select private.my_household_ids()) and source = 'customer');
create policy "Household deletes service records" on public.service_records
  for delete to authenticated using (household_id in (select private.my_household_ids()));

create policy "Household reads parts" on public.service_parts
  for select to authenticated using (household_id in (select private.my_household_ids()));
create policy "Household adds parts to its own records" on public.service_parts
  for insert to authenticated with check (
    household_id in (select private.my_household_ids())
    and exists (select 1 from public.service_records r
      where r.id = service_record_id and r.source = 'customer'));
create policy "Household edits parts on its own records" on public.service_parts
  for update to authenticated
  using (
    household_id in (select private.my_household_ids())
    and exists (select 1 from public.service_records r
      where r.id = service_record_id and r.source = 'customer'))
  with check (household_id in (select private.my_household_ids()));
create policy "Household deletes parts from its own records" on public.service_parts
  for delete to authenticated using (
    household_id in (select private.my_household_ids())
    and exists (select 1 from public.service_records r
      where r.id = service_record_id and r.source = 'customer'));

-- Consent and sharing: readable now, writable when Phases 5 and 6 add the flows.
grant select on public.access_permissions to authenticated;
create policy "Household reads access it has given" on public.access_permissions
  for select to authenticated using (household_id in (select private.my_household_ids()));

-- token_hash is left out: no browser needs it.
grant select (id, household_id, asset_id, created_by, include_serial_number,
  include_purchase_price, include_service_costs, include_documents,
  consented_at, expires_at, revoked_at, created_at, updated_at)
  on public.resale_passports to authenticated;
create policy "Household reads its resale passports" on public.resale_passports
  for select to authenticated using (household_id in (select private.my_household_ids()));

-- Service providers manage only their own profile --------------------------

grant select, insert, delete on public.technicians to authenticated;
grant update (business_name, contact_phone, contact_email, about, city, state, service_areas)
  on public.technicians to authenticated;
create policy "Provider reads own profile" on public.technicians
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Provider creates own profile" on public.technicians
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Provider edits own profile" on public.technicians
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Provider deletes own profile" on public.technicians
  for delete to authenticated using (user_id = (select auth.uid()));

grant select, insert, delete on public.technician_services to authenticated;
create policy "Provider reads own services" on public.technician_services
  for select to authenticated using (technician_id = (select private.my_technician_id()));
create policy "Provider adds own services" on public.technician_services
  for insert to authenticated with check (technician_id = (select private.my_technician_id()));
create policy "Provider removes own services" on public.technician_services
  for delete to authenticated using (technician_id = (select private.my_technician_id()));

-- Written by the server only -----------------------------------------------

grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy "Read own notifications" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Mark own notifications as read" on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Delete own notifications" on public.notifications
  for delete to authenticated using (user_id = (select auth.uid()));

grant select on public.subscriptions, public.payments, public.audit_logs to authenticated;
create policy "Read own subscriptions" on public.subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Read own payments" on public.payments
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Household reads its activity" on public.audit_logs
  for select to authenticated using (household_id in (select private.my_household_ids()));

-- Contact form -------------------------------------------------------------

-- The table has no policies, so messages can be read only in the Supabase
-- dashboard. This function is the single way in, and it limits how often.
create function public.submit_contact_message(p_name text, p_email text, p_message text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean_email text := lower(trim(p_email));
begin
  -- One at a time, so that parallel requests cannot slip past the limits.
  perform pg_advisory_xact_lock(hashtext('submit_contact_message'));

  if (select count(*) from public.contact_messages
      where email = clean_email and created_at > now() - interval '1 hour') >= 3
    or (select count(*) from public.contact_messages
      where created_at > now() - interval '1 hour') >= 60 then
    return 'rate_limited';
  end if;

  insert into public.contact_messages (name, email, message)
  values (trim(p_name), clean_email, trim(p_message));
  return 'ok';
end;
$$;
revoke all on function public.submit_contact_message(text, text, text) from public;
grant execute on function public.submit_contact_message(text, text, text) to anon, authenticated;

-- File storage -------------------------------------------------------------

-- Both buckets are private. Files live under "<household id>/..." and are
-- opened through short-lived signed links.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('documents', 'documents', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png']),
  ('asset-images', 'asset-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "Household reads its files" on storage.objects
  for select to authenticated using (
    bucket_id in ('documents', 'asset-images')
    and (storage.foldername(name))[1] in (select id::text from private.my_household_ids() as id));
create policy "Household uploads its files" on storage.objects
  for insert to authenticated with check (
    bucket_id in ('documents', 'asset-images')
    and (storage.foldername(name))[1] in (select id::text from private.my_household_ids() as id));
create policy "Household deletes its files" on storage.objects
  for delete to authenticated using (
    bucket_id in ('documents', 'asset-images')
    and (storage.foldername(name))[1] in (select id::text from private.my_household_ids() as id));
