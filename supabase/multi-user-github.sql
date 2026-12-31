-- Every verified GitHub account receives its own private diary.
-- Existing owner_id predicates and per-owner transaction locks remain unchanged.
-- Provider identity rows are managed by Supabase Auth, never by browser metadata.
begin;
create or replace function app_private.authorize_verified_identity() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.provider='github' then
  insert into public.allowed_owners(user_id) values(new.user_id) on conflict do nothing;
 end if;
 return new;
end;
$$;
revoke all on function app_private.authorize_verified_identity() from public,anon,authenticated;
insert into public.allowed_owners(user_id)
 select distinct user_id from auth.identities where provider='github'
 on conflict do nothing;
commit;
