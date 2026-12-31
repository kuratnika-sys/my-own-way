-- Optional deployment migration: authorize only a configured, verified GitHub identity.
-- Configure the non-public allowlist separately, as administrator. No user-editable
-- metadata participates in authorization. Other accounts receive no diary access.
begin;
create table if not exists app_private.owner_identity_allowlist (
 provider text not null check(provider='github'),
 provider_id text not null,
 primary key(provider,provider_id)
);
alter table app_private.owner_identity_allowlist enable row level security;
revoke all on app_private.owner_identity_allowlist from public,anon,authenticated;

create or replace function app_private.authorize_verified_identity() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from app_private.owner_identity_allowlist a
   where a.provider=new.provider and a.provider_id=new.provider_id) then
  insert into public.allowed_owners(user_id) values(new.user_id) on conflict do nothing;
 end if;
 return new;
end;
$$;
revoke all on function app_private.authorize_verified_identity() from public,anon,authenticated;
create trigger travel_diary_authorize_identity
 after insert on auth.identities for each row
 execute function app_private.authorize_verified_identity();
commit;
