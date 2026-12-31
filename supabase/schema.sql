-- My Own Way: initial schema for a NEW, separate Supabase project.
-- Review before applying. This file has not been applied to any cloud database.
begin;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists app_private;
revoke all on schema app_private from public;

create table if not exists public.allowed_owners (
 user_id uuid primary key references auth.users(id) on delete cascade
);
create table if not exists public.countries (
 id text primary key check (id ~ '^[A-Z0-9]{3}$'),
 name text not null,
 name_ru text,
 iso2 text,
 lon double precision not null check(lon between -180 and 180),
 lat double precision not null check(lat between -90 and 90)
);
create table if not exists public.cities (
 id text primary key check(id ~ '^[0-9]{1,12}$'),
 country_id text not null references public.countries(id),
 name text not null,
 name_ru text,
 region text,
 lon double precision not null check(lon between -180 and 180),
 lat double precision not null check(lat between -90 and 90),
 boundary_key text
);
create index if not exists cities_country_idx on public.cities(country_id);
create table if not exists public.visited_countries (
 owner_id uuid not null references auth.users(id) on delete cascade,
 country_id text not null references public.countries(id),
 created_at timestamptz not null default now(),
 primary key(owner_id,country_id)
);
create table if not exists public.visited_cities (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 city_id text not null references public.cities(id),
 created_at timestamptz not null default now(),
 unique(owner_id,city_id),
 unique(owner_id,id)
);
create index if not exists visited_cities_owner_idx on public.visited_cities(owner_id);

create or replace function app_private.clean_text(value text) returns text
language sql immutable set search_path = '' as $$
 select nullif(btrim(value,E' \n\r\t\f\v'||chr(160)||chr(8239)||chr(12288)), '');
$$;

create table if not exists public.memories (
 id uuid primary key,
 owner_id uuid not null references auth.users(id) on delete cascade,
 visited_city_id uuid not null,
 event_date date,
 person text check(person is null or (char_length(person) between 1 and 120 and app_private.clean_text(person) is not null)),
 music text check(music is null or (char_length(music) between 1 and 200 and app_private.clean_text(music) is not null)),
 note text check(note is null or (char_length(note) between 1 and 200 and app_private.clean_text(note) is not null)),
 version integer not null default 1 check(version>0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key(owner_id,visited_city_id) references public.visited_cities(owner_id,id) on delete cascade,
 check(event_date is not null or person is not null or music is not null or note is not null)
);
create index if not exists memories_owner_city_date_idx on public.memories(owner_id,visited_city_id,event_date desc nulls last,created_at desc,id desc);
create table if not exists public.share_links (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 token_hash text not null unique,
 created_at timestamptz not null default now(),
 revoked_at timestamptz
);
create unique index if not exists share_links_one_active_idx on public.share_links(owner_id) where revoked_at is null;

create or replace function app_private.is_owner(p_owner_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
 select p_owner_id = auth.uid() and exists(select 1 from public.allowed_owners a where a.user_id=auth.uid());
$$;
create or replace function app_private.assert_owner() returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid:=auth.uid();
begin
 if v_owner is null then raise exception 'forbidden' using errcode='42501'; end if;
 -- Serializes this owner's mutations, including first-visit creation and counted deletion.
 perform 1 from public.allowed_owners a where a.user_id=v_owner for update;
 if not found then raise exception 'forbidden' using errcode='42501'; end if;
 return v_owner;
end;
$$;
create or replace function app_private.memory_json(m public.memories) returns jsonb
language sql stable set search_path = '' as $$
 select jsonb_build_object('id',(m).id,'cityId',v.city_id,'date',(m).event_date,'person',(m).person,'music',(m).music,'note',(m).note,'createdAt',(m).created_at,'version',(m).version)
 from public.visited_cities v where v.owner_id=(m).owner_id and v.id=(m).visited_city_id;
$$;

alter table public.allowed_owners enable row level security;
alter table public.countries enable row level security;
alter table public.cities enable row level security;
alter table public.visited_countries enable row level security;
alter table public.visited_cities enable row level security;
alter table public.memories enable row level security;
alter table public.share_links enable row level security;
revoke all on public.allowed_owners,public.countries,public.cities,public.visited_countries,public.visited_cities,public.memories,public.share_links from public,anon,authenticated;
grant select on public.countries,public.cities,public.visited_countries,public.visited_cities,public.memories to authenticated;
-- No grants or policies on allowed_owners: only an administrator can authorize an account.
create policy countries_owner_read on public.countries for select to authenticated using(app_private.is_owner(auth.uid()));
create policy cities_owner_read on public.cities for select to authenticated using(app_private.is_owner(auth.uid()));
create policy countries_visit_owner_read on public.visited_countries for select to authenticated using(app_private.is_owner(owner_id));
create policy countries_visit_owner_insert on public.visited_countries for insert to authenticated with check(app_private.is_owner(owner_id));
create policy countries_visit_owner_update on public.visited_countries for update to authenticated using(app_private.is_owner(owner_id)) with check(app_private.is_owner(owner_id));
create policy countries_visit_owner_delete on public.visited_countries for delete to authenticated using(app_private.is_owner(owner_id));
create policy cities_visit_owner_read on public.visited_cities for select to authenticated using(app_private.is_owner(owner_id));
create policy cities_visit_owner_insert on public.visited_cities for insert to authenticated with check(app_private.is_owner(owner_id));
create policy cities_visit_owner_update on public.visited_cities for update to authenticated using(app_private.is_owner(owner_id)) with check(app_private.is_owner(owner_id));
create policy cities_visit_owner_delete on public.visited_cities for delete to authenticated using(app_private.is_owner(owner_id));
create policy memories_owner_read on public.memories for select to authenticated using(app_private.is_owner(owner_id));
create policy memories_owner_insert on public.memories for insert to authenticated with check(app_private.is_owner(owner_id));
create policy memories_owner_update on public.memories for update to authenticated using(app_private.is_owner(owner_id)) with check(app_private.is_owner(owner_id));
create policy memories_owner_delete on public.memories for delete to authenticated using(app_private.is_owner(owner_id));
create policy share_links_owner on public.share_links for all to authenticated using(app_private.is_owner(owner_id)) with check(app_private.is_owner(owner_id));

create or replace function app_private.mark_city_visited(p_city_id text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid:=app_private.assert_owner();v_visit uuid;
begin
 if not exists(select 1 from public.cities where id=p_city_id) then raise exception 'validation_error'; end if;
 insert into public.visited_cities(owner_id,city_id) values(v_owner,p_city_id) on conflict(owner_id,city_id) do nothing;
 select id into v_visit from public.visited_cities where owner_id=v_owner and city_id=p_city_id;
 return v_visit;
end;
$$;
create or replace function app_private.unmark_city_visited(p_city_id text,p_confirmed_memory_count integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid:=app_private.assert_owner();v_visit uuid;v_count integer;
begin
 select id into v_visit from public.visited_cities where owner_id=v_owner and city_id=p_city_id;
 if v_visit is null then return jsonb_build_object('removed',true); end if;
 select count(*) into v_count from public.memories where owner_id=v_owner and visited_city_id=v_visit;
 if p_confirmed_memory_count is null or p_confirmed_memory_count<>v_count then raise exception 'conflict'; end if;
 delete from public.visited_cities where owner_id=v_owner and id=v_visit;
 return jsonb_build_object('removed',true,'deletedMemories',v_count);
end;
$$;
create or replace function app_private.set_country_visited(p_country_id text,p_visited boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid:=app_private.assert_owner();v_visited boolean;
begin
 if p_visited is null or not exists(select 1 from public.countries where id=p_country_id) then raise exception 'validation_error'; end if;
 if p_visited then insert into public.visited_countries(owner_id,country_id) values(v_owner,p_country_id) on conflict do nothing;
 else delete from public.visited_countries where owner_id=v_owner and country_id=p_country_id; end if;
 select exists(select 1 from public.visited_countries where owner_id=v_owner and country_id=p_country_id)
 or exists(select 1 from public.visited_cities v join public.cities c on c.id=v.city_id where v.owner_id=v_owner and c.country_id=p_country_id) into v_visited;
 return jsonb_build_object('visited',v_visited);
end;
$$;
create or replace function app_private.save_memory(p_id uuid,p_city_id text,p_person text,p_music text,p_note text,p_event_date date,p_expected_version integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid:=app_private.assert_owner();v_visit uuid;v_old public.memories;v_saved public.memories;
begin
 p_person:=app_private.clean_text(p_person);p_music:=app_private.clean_text(p_music);p_note:=app_private.clean_text(p_note);
 if p_id is null or not exists(select 1 from public.cities where id=p_city_id)
 or char_length(p_person)>120 or char_length(p_music)>200 or char_length(p_note)>200
 or (p_person is null and p_music is null and p_note is null and p_event_date is null) then raise exception 'validation_error'; end if;
 select * into v_old from public.memories where id=p_id and owner_id=v_owner;
 if found then
  select id into v_visit from public.visited_cities where owner_id=v_owner and city_id=p_city_id;
  if v_visit is distinct from v_old.visited_city_id then raise exception 'validation_error'; end if;
  if p_expected_version is null and v_old.person is not distinct from p_person and v_old.music is not distinct from p_music and v_old.note is not distinct from p_note and v_old.event_date is not distinct from p_event_date then return app_private.memory_json(v_old); end if;
  if p_expected_version is distinct from v_old.version then raise exception 'conflict'; end if;
  update public.memories set person=p_person,music=p_music,note=p_note,event_date=p_event_date,version=version+1,updated_at=now() where id=p_id and owner_id=v_owner returning * into v_saved;
 else
  if p_expected_version is not null then raise exception 'conflict'; end if;
  v_visit:=app_private.mark_city_visited(p_city_id);
  begin
   insert into public.memories(id,owner_id,visited_city_id,event_date,person,music,note) values(p_id,v_owner,v_visit,p_event_date,p_person,p_music,p_note) returning * into v_saved;
  exception when unique_violation then raise exception 'conflict'; end;
 end if;
 return app_private.memory_json(v_saved);
end;
$$;
create or replace function app_private.delete_memory(p_id uuid,p_expected_version integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid:=app_private.assert_owner();v_version integer;
begin
 select version into v_version from public.memories where id=p_id and owner_id=v_owner;
 if not found then return jsonb_build_object('deleted',true);end if;
 if p_expected_version is distinct from v_version then raise exception 'conflict'; end if;
 delete from public.memories where owner_id=v_owner and id=p_id;
 return jsonb_build_object('deleted',true);
end;
$$;
create or replace function app_private.get_owner_diary() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid:=app_private.assert_owner();
begin
 return jsonb_build_object(
 'visits',coalesce((select jsonb_agg(city_id order by city_id) from public.visited_cities where owner_id=v_owner),'[]'::jsonb),
 'manualCountries',coalesce((select jsonb_agg(country_id order by country_id) from public.visited_countries where owner_id=v_owner),'[]'::jsonb),
 'memories',coalesce((select jsonb_agg(app_private.memory_json(m) order by m.event_date desc nulls last,m.created_at desc,m.id desc) from public.memories m where m.owner_id=v_owner),'[]'::jsonb));
end;
$$;
create or replace function app_private.create_share_link() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid:=app_private.assert_owner();v_token text;
begin
 v_token:=rtrim(translate(encode(extensions.gen_random_bytes(32),'base64'),'+/','-_'),'=');
 update public.share_links set revoked_at=now() where owner_id=v_owner and revoked_at is null;
 insert into public.share_links(owner_id,token_hash) values(v_owner,encode(extensions.digest(v_token,'sha256'),'hex'));
 return jsonb_build_object('token',v_token);
end;
$$;
create or replace function app_private.revoke_share_link() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid:=app_private.assert_owner();
begin update public.share_links set revoked_at=now() where owner_id=v_owner and revoked_at is null;return jsonb_build_object('revoked',true);end;
$$;
create or replace function app_private.shared_owner(p_token text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_owner uuid;
begin
 if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' then raise exception 'share_unavailable';end if;
 select s.owner_id into v_owner from public.share_links s join public.allowed_owners a on a.user_id=s.owner_id where s.token_hash=encode(extensions.digest(p_token,'sha256'),'hex') and s.revoked_at is null;
 if v_owner is null then raise exception 'share_unavailable';end if;
 return v_owner;
end;
$$;
create or replace function app_private.get_shared_diary(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_owner uuid:=app_private.shared_owner(p_token);
begin
 return jsonb_build_object('schemaVersion',1,
 'visits',coalesce((select jsonb_agg(city_id order by city_id) from public.visited_cities where owner_id=v_owner),'[]'::jsonb),
 'manualCountries',coalesce((select jsonb_agg(country_id order by country_id) from public.visited_countries where owner_id=v_owner),'[]'::jsonb),
 'memories','[]'::jsonb,
 'memoryCounts',coalesce((select jsonb_object_agg(city_id,total) from(select v.city_id,count(m.id)total from public.visited_cities v left join public.memories m on m.owner_id=v.owner_id and m.visited_city_id=v.id where v.owner_id=v_owner group by v.city_id)counts),'{}'::jsonb));
end;
$$;
create or replace function app_private.get_shared_memories(p_token text,p_city_id text,p_cursor jsonb,p_limit integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_owner uuid:=app_private.shared_owner(p_token);v_date date;v_created timestamptz;v_id uuid;v_result jsonb;
begin
 if p_limit is null or p_limit not between 1 and 50 then raise exception 'validation_error';end if;
 if p_cursor is not null then
  begin v_date:=(p_cursor->>'date')::date;v_created:=(p_cursor->>'createdAt')::timestamptz;v_id:=(p_cursor->>'id')::uuid;
  exception when others then raise exception 'validation_error';end;
  if v_created is null or v_id is null then raise exception 'validation_error';end if;
 end if;
 with candidates as (
  select m.* from public.memories m join public.visited_cities v on v.id=m.visited_city_id and v.owner_id=m.owner_id
  where m.owner_id=v_owner and v.city_id=p_city_id
  and (p_cursor is null or (coalesce(m.event_date,'-infinity'::date),m.created_at,m.id)<(coalesce(v_date,'-infinity'::date),v_created,v_id))
  order by m.event_date desc nulls last,m.created_at desc,m.id desc limit p_limit+1
 ), page as (select * from candidates order by event_date desc nulls last,created_at desc,id desc limit p_limit)
 select jsonb_build_object('memories',coalesce((select jsonb_agg(app_private.memory_json(p::public.memories) order by p.event_date desc nulls last,p.created_at desc,p.id desc) from page p),'[]'::jsonb),
 'nextCursor',case when (select count(*) from candidates)>p_limit then (select jsonb_build_object('date',event_date,'createdAt',created_at,'id',id) from page order by event_date asc nulls first,created_at asc,id asc limit 1) else null end) into v_result;
 return v_result;
end;
$$;

-- Exposed wrappers are invokers, never privileged owners. The private implementations
-- validate auth.uid()/allowed_owners or an active share token on every request.
create or replace function public.mark_city_visited(p_city_id text) returns uuid language sql security invoker set search_path='' as $$select app_private.mark_city_visited(p_city_id);$$;
create or replace function public.unmark_city_visited(p_city_id text,p_confirmed_memory_count integer default 0) returns jsonb language sql security invoker set search_path='' as $$select app_private.unmark_city_visited(p_city_id,p_confirmed_memory_count);$$;
create or replace function public.set_country_visited(p_country_id text,p_visited boolean) returns jsonb language sql security invoker set search_path='' as $$select app_private.set_country_visited(p_country_id,p_visited);$$;
create or replace function public.save_memory(p_id uuid,p_city_id text,p_person text,p_music text,p_note text,p_event_date date,p_expected_version integer) returns jsonb language sql security invoker set search_path='' as $$select app_private.save_memory(p_id,p_city_id,p_person,p_music,p_note,p_event_date,p_expected_version);$$;
create or replace function public.delete_memory(p_id uuid,p_expected_version integer) returns jsonb language sql security invoker set search_path='' as $$select app_private.delete_memory(p_id,p_expected_version);$$;
create or replace function public.get_owner_diary() returns jsonb language sql security invoker set search_path='' as $$select app_private.get_owner_diary();$$;
create or replace function public.create_share_link() returns jsonb language sql security invoker set search_path='' as $$select app_private.create_share_link();$$;
create or replace function public.revoke_share_link() returns jsonb language sql security invoker set search_path='' as $$select app_private.revoke_share_link();$$;
create or replace function public.get_shared_diary(p_token text) returns jsonb language sql security invoker set search_path='' as $$select app_private.get_shared_diary(p_token);$$;
create or replace function public.get_shared_memories(p_token text,p_city_id text,p_cursor jsonb default null,p_limit integer default 50) returns jsonb language sql security invoker set search_path='' as $$select app_private.get_shared_memories(p_token,p_city_id,p_cursor,p_limit);$$;

revoke all on all functions in schema app_private from public,anon,authenticated;
grant usage on schema app_private to authenticated,anon;
grant execute on function app_private.is_owner(uuid) to authenticated;
grant execute on function app_private.mark_city_visited(text),app_private.unmark_city_visited(text,integer),app_private.set_country_visited(text,boolean),app_private.save_memory(uuid,text,text,text,text,date,integer),app_private.delete_memory(uuid,integer),app_private.get_owner_diary(),app_private.create_share_link(),app_private.revoke_share_link() to authenticated;
grant execute on function app_private.get_shared_diary(text),app_private.get_shared_memories(text,text,jsonb,integer) to anon,authenticated;
revoke all on function public.mark_city_visited(text),public.unmark_city_visited(text,integer),public.set_country_visited(text,boolean),public.save_memory(uuid,text,text,text,text,date,integer),public.delete_memory(uuid,integer),public.get_owner_diary(),public.create_share_link(),public.revoke_share_link(),public.get_shared_diary(text),public.get_shared_memories(text,text,jsonb,integer) from public,anon,authenticated;
grant execute on function public.mark_city_visited(text),public.unmark_city_visited(text,integer),public.set_country_visited(text,boolean),public.save_memory(uuid,text,text,text,text,date,integer),public.delete_memory(uuid,integer),public.get_owner_diary(),public.create_share_link(),public.revoke_share_link() to authenticated;
grant execute on function public.get_shared_diary(text),public.get_shared_memories(text,text,jsonb,integer) to anon,authenticated;
commit;
