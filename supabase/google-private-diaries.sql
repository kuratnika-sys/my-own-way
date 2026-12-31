-- Add Google registration while retaining existing GitHub accounts and their data.
begin;
create or replace function app_private.authorize_verified_identity() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.provider in ('github','google') then
  insert into public.allowed_owners(user_id) values(new.user_id) on conflict do nothing;
 end if;
 return new;
end;
$$;
revoke all on function app_private.authorize_verified_identity() from public,anon,authenticated;
insert into public.allowed_owners(user_id)
 select distinct user_id from auth.identities where provider in ('github','google')
 on conflict do nothing;
commit;
