import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';

test('verified GitHub users each receive isolated diaries after multi-user provisioning',{timeout:90000},async()=>{
 const db=new PGlite({extensions:{pgcrypto}});
 const owner='aaaaaaaa-1111-4111-8111-111111111111',other='bbbbbbbb-2222-4222-8222-222222222222';
 try{
  await db.exec(`create schema auth;create table auth.users(id uuid primary key);create table auth.identities(user_id uuid references auth.users(id),provider text,provider_id text);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;create role anon;create role authenticated;grant usage on schema auth to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;`);
  await db.exec(await fs.readFile(new URL('../supabase/schema.sql',import.meta.url),'utf8'));
  await db.exec(await fs.readFile(new URL('../supabase/owner-github-identity.sql',import.meta.url),'utf8'));
  await db.query("insert into app_private.owner_identity_allowlist values('github','verified-owner-identity')");
  await db.query('insert into auth.users values($1),($2)',[owner,other]);
  await db.query("insert into auth.identities values($1,'github','someone-else'),($1,'email','verified-owner-identity')",[other]);
  assert.equal((await db.query('select count(*)::int as n from public.allowed_owners')).rows[0].n,0);
  await db.query("insert into auth.identities values($1,'github','verified-owner-identity')",[owner]);
  assert.deepEqual((await db.query('select user_id from public.allowed_owners')).rows,[{user_id:owner}]);
  await db.exec(await fs.readFile(new URL('../supabase/multi-user-github.sql',import.meta.url),'utf8'));
  assert.equal((await db.query('select count(*)::int as n from public.allowed_owners')).rows[0].n,2);
  const newcomer='cccccccc-3333-4333-8333-333333333333';
  await db.query('insert into auth.users values($1)',[newcomer]);
  await db.query("insert into auth.identities values($1,'github','new-user-github-id')",[newcomer]);
  assert.equal((await db.query('select count(*)::int as n from public.allowed_owners')).rows[0].n,3);
  await db.exec('set role authenticated');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
  assert.equal((await db.query('select app_private.is_owner($1) as allowed',[owner])).rows[0].allowed,true);
  assert.equal((await db.query('select app_private.is_owner($1) as allowed',[other])).rows[0].allowed,false);
  await db.exec('reset role');
  await db.query("insert into public.countries(id,name,lon,lat) values('250','France',2,48)");
  await db.query("insert into public.cities(id,country_id,name,lon,lat) values('2988507','250','Paris',2,48)");
  await db.exec('set role authenticated');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
  await db.query("select public.save_memory($1,'2988507',null,null,'Owner private story',null,null)",['dddddddd-4444-4444-8444-444444444444']);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[other]);
  assert.equal((await db.query('select * from public.memories')).rows.length,0);
  const emptyDiary=(await db.query('select public.get_owner_diary() as diary')).rows[0].diary;
  assert.deepEqual(emptyDiary.visits,[]);
  assert.deepEqual(emptyDiary.memories,[]);
  await db.query("select public.save_memory($1,'2988507',null,null,'Other private story',null,null)",['eeeeeeee-5555-4555-8555-555555555555']);
  assert.deepEqual((await db.query('select note from public.memories')).rows,[{note:'Other private story'}]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
  assert.deepEqual((await db.query('select note from public.memories')).rows,[{note:'Owner private story'}]);
  await assert.rejects(()=>db.query("insert into app_private.owner_identity_allowlist values('github','someone-else')"),/permission denied/);
  await assert.rejects(()=>db.query("insert into auth.identities values($1,'github','verified-owner-identity')",[other]),/permission denied/);
  await assert.rejects(()=>db.query('select app_private.authorize_verified_identity()'),/permission denied/);
 }finally{await db.close();}
});
