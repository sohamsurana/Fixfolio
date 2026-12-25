-- Phase 6: resale passports, a read-only report about one asset that its owner
-- shares with a buyer through a link.
--
-- Everything here is added. Nothing that earlier versions of the app use is
-- changed or removed, so they keep working against this database.
--
-- A passport is a copy made at the moment of consent, not a window into the
-- household's records. What the owner adds later is never shared by surprise.

-- Until now nothing could create a passport, so there are no rows to fill in.
-- The column is not granted to browsers: only the functions below read it.
alter table public.resale_passports add column report jsonb not null;

-- Takes out mobile numbers and email addresses that someone typed into a name
-- or a description. The owner still checks the rest in the preview.
create function private.without_contacts(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(
    regexp_replace(p_text, '[^\s@,;:()<>]+@[^\s@,;:()<>]+\.[^\s@,;:()<>]+', '•••', 'g'),
    '(?<![0-9])(\+?91[ -]?|0)?[6-9][0-9]{4}[ -]?[0-9]{5}(?![0-9])', '•••', 'g');
$$;

-- The report itself. It leaves out who the owner is, where they bought the
-- asset, who serviced it, private notes, file names and the files, always.
create function private.build_passport(
  p_asset_id uuid, p_serial boolean, p_price boolean, p_costs boolean, p_documents boolean
)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'name', private.without_contacts(a.name),
    'brand', a.brand,
    'model_number', a.model_number,
    'category', c.name,
    'category_slug', c.slug,
    'condition', a.condition,
    'purchase_date', a.purchase_date,
    'warranties', (
      select coalesce(jsonb_agg(jsonb_build_object('type', w.warranty_type, 'start_date', w.start_date, 'end_date', w.end_date)
        order by w.created_at, w.id), '[]')
      from public.warranties w where w.asset_id = a.id),
    -- Records that are waiting or declined are nobody's agreed history.
    'services', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'date', r.service_date, 'type', r.service_type, 'description', private.without_contacts(r.description),
          'confirmed', r.approval_status = 'approved',
          'parts', (
            select coalesce(jsonb_agg(jsonb_build_object('name', private.without_contacts(p.name), 'quantity', p.quantity)
              order by p.created_at, p.id), '[]')
            from public.service_parts p where p.service_record_id = r.id))
        || case when p_costs then jsonb_build_object('total', r.total_amount) else '{}' end
        order by r.service_date desc, r.created_at desc, r.id), '[]')
      from public.service_records r
      where r.asset_id = a.id and r.approval_status in ('not_required', 'approved')))
    || case when p_serial then jsonb_build_object('serial_number', a.serial_number) else '{}' end
    || case when p_price then jsonb_build_object('purchase_price', a.purchase_price) else '{}' end
    || case when p_documents then jsonb_build_object('documents', (
      select coalesce(jsonb_agg(jsonb_build_object('kind', d.kind, 'count', d.count) order by d.kind), '[]')
      from (select kind, count(*) from public.documents where asset_id = a.id group by kind) d)) else '{}' end
  from public.assets a join public.asset_categories c on c.id = a.category_id
  where a.id = p_asset_id;
$$;
revoke all on function private.without_contacts(text), private.build_passport(uuid, boolean, boolean, boolean, boolean)
  from public, anon, authenticated, service_role;

-- Exactly what a buyer would see. The fingerprint lets the next function prove
-- that the owner agreed to this report and not to one that has changed since.
create function public.preview_resale_passport(
  p_asset_id uuid, p_serial boolean, p_price boolean, p_costs boolean, p_documents boolean
)
returns table (report jsonb, fingerprint text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.assets a where a.id = p_asset_id and private.is_member(a.household_id)) then
    raise exception 'asset not found' using errcode = 'P0002';
  end if;
  return query select b.r, md5(b.r::text)
    from (select private.build_passport(p_asset_id, p_serial, p_price, p_costs, p_documents) as r) b;
end;
$$;

-- Returns the secret for the link, which is the only time anyone can see it,
-- or null if the report is no longer the one the owner looked at.
create function public.create_resale_passport(
  p_asset_id uuid, p_serial boolean, p_price boolean, p_costs boolean, p_documents boolean,
  p_days integer, p_fingerprint text, p_consent boolean
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  household uuid;
  content jsonb;
  token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  select a.household_id into household from public.assets a
  where a.id = p_asset_id and private.is_member(a.household_id);
  if household is null then
    raise exception 'asset not found' using errcode = 'P0002';
  end if;
  if p_consent is not true then
    raise exception 'consent is needed' using errcode = '22023';
  end if;
  if p_days is null or p_days not between 1 and 90 then
    raise exception 'length not allowed' using errcode = '22023';
  end if;

  -- One at a time for each household, so parallel requests can't slip past the limit.
  perform pg_advisory_xact_lock(hashtextextended('create_resale_passport:' || household, 0));
  if (select count(*) from public.resale_passports p
      where p.household_id = household and p.created_at > now() - interval '1 day') >= 20 then
    raise exception 'too many passports today' using errcode = 'P0001', hint = 'rate_limited';
  end if;

  content := private.build_passport(p_asset_id, p_serial, p_price, p_costs, p_documents);
  if md5(content::text) is distinct from p_fingerprint then
    return null;
  end if;
  insert into public.resale_passports (household_id, asset_id, created_by, token_hash, report,
    include_serial_number, include_purchase_price, include_service_costs, include_documents, consented_at, expires_at)
  values (household, p_asset_id, auth.uid(), encode(extensions.digest(token, 'sha256'), 'hex'), content,
    p_serial, p_price, p_costs, p_documents, now(), now() + p_days * interval '1 day');
  return token;
end;
$$;

-- Stops the link at once, and wipes the copy that was shared through it.
create function public.stop_resale_passport(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.resale_passports p set revoked_at = now(), report = '{}'
  where p.id = p_id and p.revoked_at is null and private.is_member(p.household_id);
  return found;
end;
$$;

-- What anyone holding a working link sees, logged in or not. No row comes back
-- for a link that is wrong, stopped or out of time, and nothing says which.
create function public.view_resale_passport(p_token text)
returns table (report jsonb, created_at timestamptz, expires_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.report, p.created_at, p.expires_at
  from public.resale_passports p
  where p.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and p.revoked_at is null and p.expires_at > now();
$$;

revoke all on function
  public.preview_resale_passport(uuid, boolean, boolean, boolean, boolean),
  public.create_resale_passport(uuid, boolean, boolean, boolean, boolean, integer, text, boolean),
  public.stop_resale_passport(uuid),
  public.view_resale_passport(text)
  from public, anon;
grant execute on function
  public.preview_resale_passport(uuid, boolean, boolean, boolean, boolean),
  public.create_resale_passport(uuid, boolean, boolean, boolean, boolean, integer, text, boolean),
  public.stop_resale_passport(uuid),
  public.view_resale_passport(text)
  to authenticated;
grant execute on function public.view_resale_passport(text) to anon;
