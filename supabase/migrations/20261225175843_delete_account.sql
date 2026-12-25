-- Phase 7: people can delete their own account.
--
-- Everything here is added. Nothing that earlier versions of the app use is
-- changed or removed, so they keep working against this database.

-- Deletes the signed-in person's account, their household and everything in it.
-- Answers:
--   login_needed  they last typed their password too long ago
--   files_left    their files have to be deleted first
--   deleted       it is gone, and cannot be brought back
--
-- The login has to be recent so that someone who picks up an unlocked phone, or
-- gets hold of a session, can't do this without the password. The time comes
-- from the signed login token, never from the request.
--
-- Files can only be deleted through the storage service, not from here, so this
-- refuses while any are left. Otherwise nobody would own them, and private
-- bills would stay behind for good.
create function public.delete_my_account()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  person uuid := (select auth.uid());
  last_login timestamptz;
begin
  if person is null then
    return 'login_needed';
  end if;
  select to_timestamp(max((method ->> 'timestamp')::bigint)) into last_login
  from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]')) as method
  where method ->> 'method' = 'password';
  if last_login is null or last_login < now() - interval '10 minutes' then
    return 'login_needed';
  end if;

  if exists (
    select 1 from storage.objects o
    where o.bucket_id in ('documents', 'asset-images')
      and (storage.foldername(o.name))[1] in (select h.id::text from public.households h where h.owner_id = person)
  ) then
    return 'files_left';
  end if;

  -- Everything else hangs off this row and goes with it.
  delete from auth.users where id = person;
  return 'deleted';
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
