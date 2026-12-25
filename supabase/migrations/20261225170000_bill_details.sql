-- Phase 4: what a bill says about itself, and a daily limit for the optional
-- AI reading.
--
-- Everything here is added. Nothing that earlier versions of the app use is
-- changed or removed, so they keep working against this database.

alter table public.documents
  add column invoice_number text check (char_length(invoice_number) between 1 and 60),
  add column tax_amount numeric(12, 2) check (tax_amount >= 0);
grant update (invoice_number, tax_amount) on public.documents to authenticated;

-- Reading a bill with AI costs money, so each person gets a set number a day.
-- Only counts are kept, never anything from the bill.
create table private.ai_scans (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  used integer not null default 1,
  primary key (user_id, day)
);
revoke all on private.ai_scans from public, anon, authenticated, service_role;
alter table private.ai_scans enable row level security;

-- True if the signed-in person may read one more bill with AI today. Counting
-- and checking are one step, so parallel requests cannot slip past the limit.
create function public.claim_ai_scan()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  person uuid := (select auth.uid());
  today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if person is null then
    return false;
  end if;
  delete from private.ai_scans where user_id = person and day < today;
  insert into private.ai_scans as s (user_id, day) values (person, today)
  on conflict (user_id, day) do update set used = s.used + 1 where s.used < 20;
  return found;
end;
$$;
revoke all on function public.claim_ai_scan() from public, anon;
grant execute on function public.claim_ai_scan() to authenticated;
