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

update public.profiles
set phone = '+919876543210', city = 'Jaipur', state = 'Rajasthan', onboarded_at = now()
where id = '11111111-1111-4111-8111-111111111111';

-- A handful of made-up things, with dates relative to today so that every
-- warranty state and every chart has something to show.
insert into public.assets (household_id, category_id, created_by, name, brand, model_number, serial_number, purchase_date, purchase_price, seller_name, condition, created_at)
select h.id, c.id, h.owner_id, v.name, v.brand, v.model, v.serial, current_date - v.bought, v.price, 'Sample Electronics', v.condition, now() - v.added * interval '1 day'
from public.households h, (values
  ('air-conditioners', 'Bedroom AC', 'Sample Cool', 'SB-15T', 'AC15T-0042', 700, 38490, 'good', 1),
  ('refrigerators', 'Kitchen fridge', 'Sample Frost', 'FR-260D', 'FR26-1187', 1500, 27990, 'good', 2),
  ('water-purifiers', 'RO water purifier', 'Sample Pure', 'RO-8L', null, 420, 14500, 'fair', 3),
  ('washing-machines', 'Washing machine', 'Sample Wash', 'WM-7F', 'WM7F-3310', 300, 21990, 'excellent', 4),
  ('geysers', 'Bathroom geyser', 'Sample Heat', null, null, null, null, null, 5)
) as v (slug, name, brand, model, serial, bought, price, condition, added)
join public.asset_categories c on c.slug = v.slug
where h.owner_id = '11111111-1111-4111-8111-111111111111';

insert into public.warranties (household_id, asset_id, start_date, end_date)
select a.household_id, a.id, a.purchase_date, current_date + v.ends
from public.assets a join (values
  ('Bedroom AC', 25), ('Kitchen fridge', -400), ('RO water purifier', 75), ('Washing machine', 430)
) as v (name, ends) on v.name = a.name
where a.created_by = '11111111-1111-4111-8111-111111111111';

insert into public.service_records (household_id, asset_id, created_by, service_date, service_type, provider_name, description, labour_charges, parts_cost)
select a.household_id, a.id, a.created_by, current_date - v.ago, v.type, 'Neighbourhood Service', v.work, v.labour, v.parts
from public.assets a join (values
  ('Bedroom AC', 250, 'routine_maintenance', 'Filters and coils cleaned', 599, 0),
  ('Bedroom AC', 40, 'repair', 'Capacitor replaced', 450, 800),
  ('RO water purifier', 190, 'part_replacement', 'Filters replaced', 250, 1100),
  ('Kitchen fridge', 100, 'repair', 'Door gasket replaced', 300, 800)
) as v (name, ago, type, work, labour, parts) on v.name = a.name
where a.created_by = '11111111-1111-4111-8111-111111111111';

insert into public.maintenance_reminders (household_id, asset_id, created_by, title, due_date, repeat_every, repeat_unit, estimated_cost)
select a.household_id, a.id, a.created_by, v.title, current_date + v.due, 6, 'month', v.cost
from public.assets a join (values
  ('RO water purifier', 'Change RO filters', -5, 1350), ('Bedroom AC', 'AC service', 45, null)
) as v (name, title, due, cost) on v.name = a.name
where a.created_by = '11111111-1111-4111-8111-111111111111';

-- As if they had been set two months ago, so that there are alerts to look at.
update public.maintenance_reminders set created_at = now() - interval '60 days';
update public.warranties set created_at = now() - interval '60 days';
select private.create_due_notifications((now() at time zone 'Asia/Kolkata')::date);

-- The email function as the local database reaches it.
update private.job_settings set email_function_url = 'http://supabase_kong_fixfolio:8000/functions/v1/send-reminder-emails';
