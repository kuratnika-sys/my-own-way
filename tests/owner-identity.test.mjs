import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';

test('owner provisioning trusts the configured provider identity and denies other identities',{timeout:90000},async()=>{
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
  await db.exec('set role authenticated');
  await assert.rejects(()=>db.query("insert into app_private.owner_identity_allowlist values('github','someone-else')"),/permission denied/);
  await assert.rejects(()=>db.query("insert into auth.identities values($1,'github','verified-owner-identity')",[other]),/permission denied/);
  await assert.rejects(()=>db.query('select app_private.authorize_verified_identity()'),/permission denied/);
 }finally{await db.close();}
});
