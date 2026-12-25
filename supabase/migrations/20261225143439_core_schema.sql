-- Fixfolio core schema: 18 product tables plus the contact inbox.
-- Access rules live in the next migration. Nothing here is reachable through
-- the API until that migration grants it.

create schema if not exists private;
revoke all on schema private from public;

-- Shared helpers -----------------------------------------------------------

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- People and households ----------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text check (char_length(full_name) between 1 and 120),
  phone text check (phone ~ '^\+91[6-9][0-9]{9}$'),
  city text check (char_length(city) between 1 and 80),
  state text check (char_length(state) between 1 and 80),
  locale text not null default 'en' check (locale in ('en', 'hi')),
  email_notifications boolean not null default true,
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'My home' check (char_length(name) between 1 and 120),
  owner_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index households_owner_id_idx on public.households (owner_id);

create table public.household_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, user_id)
);
create index household_members_user_id_idx on public.household_members (user_id);
create unique index household_members_one_owner_idx
  on public.household_members (household_id) where role = 'owner';

-- Assets -------------------------------------------------------------------

create table public.asset_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  icon text not null,
  sort_order smallint not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  category_id uuid not null references public.asset_categories (id),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  name text not null check (char_length(name) between 1 and 160),
  brand text not null check (char_length(brand) between 1 and 120),
  model_number text check (char_length(model_number) <= 120),
  serial_number text check (char_length(serial_number) <= 120),
  purchase_date date,
  purchase_price numeric(12, 2) check (purchase_price >= 0),
  purchase_location text check (char_length(purchase_location) <= 200),
  seller_name text check (char_length(seller_name) <= 200),
  condition text check (condition in ('excellent', 'good', 'fair', 'poor', 'not_working')),
  expected_resale_price numeric(12, 2) check (expected_resale_price >= 0),
  image_path text,
  notes text check (char_length(notes) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Lets child rows prove that their asset is in the same household.
  unique (id, household_id)
);
create index assets_household_created_idx on public.assets (household_id, created_at desc);
create index assets_category_id_idx on public.assets (category_id);
create index assets_created_by_idx on public.assets (created_by);

-- Service providers --------------------------------------------------------

create table public.technicians (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  business_name text not null check (char_length(business_name) between 1 and 160),
  contact_phone text check (contact_phone ~ '^\+91[6-9][0-9]{9}$'),
  contact_email text check (char_length(contact_email) <= 254),
  about text check (char_length(about) <= 2000),
  city text check (char_length(city) <= 80),
  state text check (char_length(state) <= 80),
  service_areas text[] not null default '{}' check (cardinality(service_areas) <= 50),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.technician_services (
  id uuid primary key default gen_random_uuid(),
  technician_id uuid not null references public.technicians (id) on delete cascade,
  category_id uuid not null references public.asset_categories (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (technician_id, category_id)
);
create index technician_services_category_id_idx on public.technician_services (category_id);

-- A customer's consent for one technician to see one asset until a set time.
-- Whether it is active is worked out from the timestamps, never stored.
create table public.access_permissions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  asset_id uuid not null,
  technician_id uuid references public.technicians (id) on delete cascade,
  invited_email text check (char_length(invited_email) <= 254),
  granted_by uuid default auth.uid() references auth.users (id) on delete set null,
  can_view_history boolean not null default false,
  accepted_at timestamptz,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (asset_id, household_id)
    references public.assets (id, household_id) on delete cascade,
  check (technician_id is not null or invited_email is not null),
  check (accepted_at is null or technician_id is not null),
  check (expires_at > created_at and expires_at <= created_at + interval '1 year')
);
create index access_permissions_asset_idx on public.access_permissions (asset_id, household_id);
create index access_permissions_household_idx on public.access_permissions (household_id);
create index access_permissions_technician_idx on public.access_permissions (technician_id);
create index access_permissions_granted_by_idx on public.access_permissions (granted_by);

-- Service history ----------------------------------------------------------

create table public.service_records (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  asset_id uuid not null,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  -- Who wrote the record. Only provider records can ever be "approved".
  source text not null default 'customer' check (source in ('customer', 'technician')),
  technician_id uuid references public.technicians (id) on delete set null,
  approval_status text not null default 'not_required'
    check (approval_status in ('not_required', 'pending', 'approved', 'rejected')),
  reviewed_at timestamptz,
  service_date date not null,
  service_type text not null check (service_type in (
    'routine_maintenance', 'repair', 'installation',
    'inspection', 'part_replacement', 'warranty_service'
  )),
  provider_name text check (char_length(provider_name) <= 200),
  provider_phone text check (char_length(provider_phone) <= 20),
  description text check (char_length(description) <= 4000),
  labour_charges numeric(12, 2) not null default 0 check (labour_charges >= 0),
  parts_cost numeric(12, 2) not null default 0 check (parts_cost >= 0),
  other_charges numeric(12, 2) not null default 0 check (other_charges >= 0),
  total_amount numeric(14, 2) not null
    generated always as (labour_charges + parts_cost + other_charges) stored,
  next_service_date date,
  notes text check (char_length(notes) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, household_id),
  foreign key (asset_id, household_id)
    references public.assets (id, household_id) on delete cascade,
  check (
    (source = 'customer' and approval_status = 'not_required' and technician_id is null)
    or (source = 'technician' and approval_status <> 'not_required')
  ),
  check (next_service_date is null or next_service_date >= service_date)
);
create index service_records_asset_date_idx
  on public.service_records (asset_id, household_id, service_date desc);
create index service_records_household_date_idx
  on public.service_records (household_id, service_date desc);
create index service_records_technician_idx on public.service_records (technician_id);
create index service_records_created_by_idx on public.service_records (created_by);

create table public.service_parts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  service_record_id uuid not null,
  name text not null check (char_length(name) between 1 and 200),
  part_number text check (char_length(part_number) <= 120),
  quantity integer not null default 1 check (quantity between 1 and 1000),
  unit_cost numeric(12, 2) check (unit_cost >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (service_record_id, household_id)
    references public.service_records (id, household_id) on delete cascade
);
create index service_parts_record_idx on public.service_parts (service_record_id, household_id);
create index service_parts_household_idx on public.service_parts (household_id);

-- Warranties ---------------------------------------------------------------

-- An extended warranty is simply another row for the same asset.
create table public.warranties (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  asset_id uuid not null,
  warranty_type text not null default 'manufacturer'
    check (warranty_type in ('manufacturer', 'seller', 'extended')),
  provider text check (char_length(provider) <= 200),
  start_date date,
  -- Null means unknown. It is never guessed from the product category.
  end_date date,
  coverage_notes text check (char_length(coverage_notes) <= 4000),
  source text not null default 'entered' check (source in ('entered', 'document')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, household_id),
  foreign key (asset_id, household_id)
    references public.assets (id, household_id) on delete cascade,
  check (end_date >= start_date)
);
create index warranties_asset_idx on public.warranties (asset_id, household_id);
create index warranties_household_end_idx on public.warranties (household_id, end_date);

-- Documents ----------------------------------------------------------------

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  asset_id uuid,
  service_record_id uuid,
  warranty_id uuid,
  uploaded_by uuid default auth.uid() references auth.users (id) on delete set null,
  kind text not null check (kind in ('invoice', 'receipt', 'warranty_card', 'manual', 'other')),
  file_name text not null check (char_length(file_name) between 1 and 255),
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png')),
  size_bytes integer not null check (size_bytes between 1 and 10485760),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- The file must sit in its own household's folder.
  check (storage_path like household_id::text || '/%'),
  foreign key (asset_id, household_id)
    references public.assets (id, household_id) on delete cascade,
  foreign key (service_record_id, household_id)
    references public.service_records (id, household_id) on delete set null (service_record_id),
  foreign key (warranty_id, household_id)
    references public.warranties (id, household_id) on delete set null (warranty_id)
);
create index documents_household_created_idx on public.documents (household_id, created_at desc);
create index documents_asset_idx on public.documents (asset_id, household_id);
create index documents_service_record_idx on public.documents (service_record_id, household_id);
create index documents_warranty_idx on public.documents (warranty_id, household_id);
create index documents_uploaded_by_idx on public.documents (uploaded_by);

-- Reminders and notifications ----------------------------------------------

create table public.maintenance_reminders (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  asset_id uuid not null,
  warranty_id uuid,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  kind text not null default 'maintenance' check (kind in ('maintenance', 'warranty')),
  title text not null check (char_length(title) between 1 and 160),
  due_date date not null,
  repeat_every smallint check (repeat_every between 1 and 365),
  repeat_unit text check (repeat_unit in ('day', 'week', 'month', 'year')),
  notify_days_before smallint[] not null default '{30,7,0}'
    check (cardinality(notify_days_before) <= 10
      and 0 <= all (notify_days_before) and 365 >= all (notify_days_before)),
  estimated_cost numeric(12, 2) check (estimated_cost >= 0),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (asset_id, household_id)
    references public.assets (id, household_id) on delete cascade,
  foreign key (warranty_id, household_id)
    references public.warranties (id, household_id) on delete cascade,
  check ((repeat_every is null) = (repeat_unit is null)),
  check (kind = 'warranty' or warranty_id is null)
);
create index maintenance_reminders_household_due_idx
  on public.maintenance_reminders (household_id, due_date);
create index maintenance_reminders_asset_idx
  on public.maintenance_reminders (asset_id, household_id);
create index maintenance_reminders_warranty_idx
  on public.maintenance_reminders (warranty_id, household_id);
create index maintenance_reminders_created_by_idx on public.maintenance_reminders (created_by);
-- For the daily job, which looks across all households.
create index maintenance_reminders_open_due_idx
  on public.maintenance_reminders (due_date) where completed_at is null;

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  reminder_id uuid references public.maintenance_reminders (id) on delete cascade,
  kind text not null check (kind in ('maintenance', 'warranty', 'service_record', 'access', 'billing', 'system')),
  title text not null check (char_length(title) between 1 and 200),
  body text check (char_length(body) <= 2000),
  link text check (link ~ '^/([^/\\]|$)'),
  -- Stops the daily job from sending the same alert twice.
  dedupe_key text,
  read_at timestamptz,
  emailed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_reminder_idx on public.notifications (reminder_id);

-- Resale passports ---------------------------------------------------------

create table public.resale_passports (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  asset_id uuid not null,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  -- Only a SHA-256 hash is kept, so a database leak does not leak live links.
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  include_serial_number boolean not null default false,
  include_purchase_price boolean not null default false,
  include_service_costs boolean not null default false,
  include_documents boolean not null default false,
  consented_at timestamptz not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (asset_id, household_id)
    references public.assets (id, household_id) on delete cascade,
  check (expires_at > created_at and expires_at <= created_at + interval '1 year')
);
create index resale_passports_asset_idx on public.resale_passports (asset_id, household_id);
create index resale_passports_household_idx on public.resale_passports (household_id);
create index resale_passports_created_by_idx on public.resale_passports (created_by);

-- Plans and payments -------------------------------------------------------

-- No row means the free plan. Only the server can write here.
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan text not null check (plan in ('premium', 'technician')),
  status text not null check (status in ('pending', 'active', 'past_due', 'cancelled', 'expired')),
  provider text not null default 'razorpay' check (provider in ('razorpay', 'manual')),
  provider_subscription_id text unique,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index subscriptions_user_id_idx on public.subscriptions (user_id);
create unique index subscriptions_one_live_per_plan_idx
  on public.subscriptions (user_id, plan) where status in ('active', 'past_due');

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subscription_id uuid references public.subscriptions (id) on delete set null,
  provider text not null default 'razorpay' check (provider in ('razorpay', 'manual')),
  provider_order_id text,
  provider_payment_id text unique,
  amount_paise integer not null check (amount_paise >= 0),
  currency text not null default 'INR' check (currency = 'INR'),
  status text not null check (status in ('created', 'authorized', 'captured', 'failed', 'refunded')),
  failure_reason text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_user_created_idx on public.payments (user_id, created_at desc);
create index payments_subscription_idx on public.payments (subscription_id);

-- Audit log ----------------------------------------------------------------

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references public.households (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (action in ('created', 'updated', 'deleted')),
  entity_type text not null,
  entity_id uuid not null,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index audit_logs_household_created_idx on public.audit_logs (household_id, created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id);

create function private.write_audit_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  row_data jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  household uuid := (row_data ->> 'household_id')::uuid;
begin
  -- Deleting an account deletes its household, and then touches rows that are
  -- on their way out too. There is no log left to write those changes to.
  if not exists (select 1 from public.households h where h.id = household) then
    return null;
  end if;

  insert into public.audit_logs (household_id, actor_id, action, entity_type, entity_id, metadata)
  values (
    household,
    (select auth.uid()),
    case tg_op when 'INSERT' then 'created' when 'UPDATE' then 'updated' else 'deleted' end,
    tg_table_name,
    (row_data ->> 'id')::uuid,
    -- Only ids, never names, prices or notes.
    jsonb_strip_nulls(jsonb_build_object('asset_id', row_data ->> 'asset_id'))
  );
  return null;
end;
$$;

-- Contact inbox ------------------------------------------------------------

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 254),
  message text not null check (char_length(message) between 10 and 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index contact_messages_created_idx on public.contact_messages (created_at desc);

-- Triggers -----------------------------------------------------------------

do $$
declare
  t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function private.set_updated_at()', t);
  end loop;

  foreach t in array array[
    'assets', 'documents', 'service_records', 'warranties',
    'maintenance_reminders', 'access_permissions', 'resale_passports'
  ] loop
    execute format(
      'create trigger write_audit_log after insert or update or delete on public.%I
         for each row execute function private.write_audit_log()', t);
  end loop;
end;
$$;

-- Every new account gets a profile and a household of its own.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_household uuid;
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(left(trim(new.raw_user_meta_data ->> 'full_name'), 120), ''));

  insert into public.households (owner_id) values (new.id) returning id into new_household;

  insert into public.household_members (household_id, user_id, role)
  values (new_household, new.id, 'owner');

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Reference data -----------------------------------------------------------

insert into public.asset_categories (slug, name, icon, sort_order) values
  ('air-conditioners', 'Air conditioners', 'air-vent', 1),
  ('refrigerators', 'Refrigerators', 'refrigerator', 2),
  ('washing-machines', 'Washing machines', 'washing-machine', 3),
  ('water-purifiers', 'Water purifiers', 'droplets', 4),
  ('geysers', 'Geysers', 'heater', 5),
  ('televisions', 'Televisions', 'tv', 6),
  ('laptops', 'Laptops', 'laptop', 7),
  ('smartphones', 'Smartphones', 'smartphone', 8),
  ('kitchen-appliances', 'Kitchen appliances', 'microwave', 9),
  ('other-electronics', 'Other electronics', 'plug', 10),
  ('furniture', 'Furniture', 'sofa', 11),
  ('other', 'Other household assets', 'package', 12);
