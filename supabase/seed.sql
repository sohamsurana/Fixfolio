-- Development only. `supabase db reset` runs this on your own machine; it is
-- never sent to the hosted project.
--
-- Sign in with  demo@fixfolio.test  /  fixfolio-demo-1

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
) values (
  '00000000-0000-0000-0000-000000000000', '11111111-1111-4111-8111-111111111111',
  'authenticated', 'authenticated', 'demo@fixfolio.test',
  extensions.crypt('fixfolio-demo-1', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{"full_name":"Demo User"}', now(), now(),
  '', '', '', ''
);
insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
values (
  gen_random_uuid(), '11111111-1111-4111-8111-111111111111', '11111111-1111-4111-8111-111111111111', 'email',
  '{"sub":"11111111-1111-4111-8111-111111111111","email":"demo@fixfolio.test","email_verified":true}',
  now(), now(), now()
);

with home as (
  select id from public.households where owner_id = '11111111-1111-4111-8111-111111111111'
), ac as (
  insert into public.assets (household_id, category_id, created_by, name, brand, model_number, purchase_date, purchase_price)
  select home.id, c.id, '11111111-1111-4111-8111-111111111111', 'Bedroom AC', 'Sample Brand', 'SB-15T', current_date - 700, 38490
  from home, public.asset_categories c where c.slug = 'air-conditioners'
  returning id, household_id
), warranty as (
  insert into public.warranties (household_id, asset_id, start_date, end_date)
  select household_id, id, current_date - 700, current_date + 30 from ac
)
insert into public.service_records (household_id, asset_id, created_by, service_date, service_type, provider_name, labour_charges, parts_cost)
select household_id, id, '11111111-1111-4111-8111-111111111111', current_date - 200, 'routine_maintenance', 'Neighbourhood AC Service', 599, 0 from ac;
