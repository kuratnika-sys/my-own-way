import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';

test('PostgreSQL: ownership, atomic visits, validation, conflicts and revocable read-only sharing', {timeout:90000}, async t=>{
  const db=new PGlite({extensions:{pgcrypto}});
  const owner='11111111-1111-4111-8111-111111111111';
  const other='22222222-2222-4222-8222-222222222222';
  const outsider='33333333-3333-4333-8333-333333333333';
  const m1='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const m2='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const rpc=async(name,args=[])=>{const params=args.map((_,i)=>'$'+(i+1)).join(',');return (await db.query(`select public.${name}(${params}) as value`,args)).rows[0].value;};
  async function as(role,user=''){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);await db.exec(`set role ${role}`);}
  try{
    await db.exec(`create schema auth;create table auth.users(id uuid primary key,email text);create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;create role anon;create role authenticated;create role service_role bypassrls;grant usage on schema auth to anon,authenticated,service_role;grant execute on function auth.uid() to anon,authenticated,service_role;`);
    await db.exec(await readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8'));
    await db.query('insert into auth.users(id,email) values ($1,$2),($3,$4),($5,$6)',[owner,'owner@example.invalid',other,'other@example.invalid',outsider,'outsider@example.invalid']);
    await db.query('insert into public.allowed_owners(user_id) values ($1),($2)',[owner,other]);
    await db.exec(`insert into public.countries(id,name,name_ru,lon,lat) values ('250','France','Франция',2.35,46.2),('380','Italy','Италия',12.5,42);insert into public.cities(id,country_id,name,name_ru,region,lon,lat) values ('2988507','250','Paris','Париж','Ile-de-France',2.3522,48.8566),('3169070','380','Rome','Рим','Lazio',12.4964,41.9028);`);
    await as('authenticated',owner);
    await t.test('repeated city mark is idempotent',async()=>{const a=await rpc('mark_city_visited',['2988507']);const b=await rpc('mark_city_visited',['2988507']);assert.equal(a,b);assert.equal((await rpc('get_owner_diary')).visits.length,1);});
    await t.test('manual country status remains separate from visited cities',async()=>{await rpc('set_country_visited',['250',true]);await rpc('set_country_visited',['250',false]);const s=await rpc('get_owner_diary');assert.equal(s.manualCountries.includes('250'),false);assert.equal(s.visits.includes('2988507'),true);});
    await t.test('first save atomically marks city and accepts 200 Unicode codepoints',async()=>{await rpc('save_memory',[m1,'3169070','A person','A playlist','🌍'.repeat(200),null,null]);const s=await rpc('get_owner_diary');assert.ok(s.visits.includes('3169070'));const m=s.memories.find(m=>m.id===m1);assert.ok(m);assert.equal(Array.from(m.note).length,200);assert.equal(m.date,null);});
    await t.test('empty and oversized cards are rejected without creating a visit',async()=>{await assert.rejects(rpc('save_memory',[m2,'2988507',null,null,null,null,null]));await assert.rejects(rpc('save_memory',[m2,'2988507',null,null,'a'.repeat(201),null,null]));});
    await t.test('retry does not create duplicate card and stale update does not overwrite',async()=>{await rpc('save_memory',[m1,'3169070','A person','A playlist','🌍'.repeat(200),null,null]);assert.equal((await rpc('get_owner_diary')).memories.length,1);await rpc('save_memory',[m1,'3169070','A person',null,'Changed',null,1]);await assert.rejects(rpc('save_memory',[m1,'3169070',null,null,'Lost update',null,1]));assert.equal((await rpc('get_owner_diary')).memories.find(m=>m.id===m1).note,'Changed');});
    await rpc('save_memory',[m2,'2988507','Another person',null,'Paris story','2026-12-30',null]);
    await t.test('other owner cannot read or modify first owner records',async()=>{await as('authenticated',other);assert.equal((await rpc('get_owner_diary')).memories.length,0);assert.equal((await db.query('select count(*)::int as n from public.memories')).rows[0].n,0);await assert.rejects(rpc('save_memory',[m1,'3169070',null,null,'Intrusion',null,2]));await as('authenticated',owner);assert.equal((await rpc('get_owner_diary')).memories.find(m=>m.id===m1).note,'Changed');});
    await t.test('non-allowed authenticated user is denied access and mutations',async()=>{await as('authenticated',outsider);await assert.rejects(rpc('get_owner_diary'));await assert.rejects(rpc('mark_city_visited',['2988507']));await as('authenticated',owner);});
    let token;
    await t.test('sharing returns a random token and stores no raw token',async()=>{token=(await rpc('create_share_link')).token;assert.match(token,/^[A-Za-z0-9_-]{43,}$/);await as('postgres');const rows=(await db.query('select * from public.share_links')).rows;assert.equal(JSON.stringify(rows).includes(token),false);await as('anon');await assert.rejects(db.query('select * from public.memories'));await assert.rejects(db.query('select * from public.share_links'));await assert.rejects(rpc('mark_city_visited',['2988507']));});
    await t.test('guest token reads whitelisted diary and paginated memories',async()=>{const state=await rpc('get_shared_diary',[token]);assert.equal(state.visits.length,2);assert.equal(state.memories.length,0);assert.equal(JSON.stringify(state).includes('owner@example.invalid'),false);assert.equal(JSON.stringify(state).includes(owner),false);const page=await rpc('get_shared_memories',[token,'3169070',null,1]);assert.equal(page.memories.length,1);assert.equal(page.memories[0].note,'Changed');});
    await t.test('revoke immediately denies subsequent requests',async()=>{await as('authenticated',owner);await rpc('revoke_share_link');await as('anon');await assert.rejects(rpc('get_shared_diary',[token]));await assert.rejects(rpc('get_shared_memories',[token,'3169070',null,50]));await as('authenticated',owner);});
    await t.test('delete card keeps visit and city deletion is atomic with count guard',async()=>{await assert.rejects(rpc('delete_memory',[m1,1]));await rpc('delete_memory',[m1,2]);let s=await rpc('get_owner_diary');assert.ok(s.visits.includes('3169070'));assert.equal(s.memories.some(m=>m.id===m1),false);await assert.rejects(rpc('unmark_city_visited',['2988507',0]));s=await rpc('get_owner_diary');assert.equal(s.memories.some(m=>m.id===m2),true);await rpc('unmark_city_visited',['2988507',1]);s=await rpc('get_owner_diary');assert.equal(s.visits.includes('2988507'),false);assert.equal(s.memories.some(m=>m.id===m2),false);});
  }finally{await db.close();}
});
