import {test,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {createRepository,validateMemory,setRuntimeConfig,getRuntimeConfig,isSupabaseConfigured} from '../src/lib/store.ts';
class MemoryStorage{map=new Map();getItem(k){return this.map.get(k)??null;}setItem(k,v){this.map.set(k,String(v));}removeItem(k){this.map.delete(k);}clear(){this.map.clear();}}
beforeEach(()=>{Object.defineProperty(globalThis,'localStorage',{value:new MemoryStorage(),configurable:true});});
const input=()=>({id:crypto.randomUUID(),cityId:'2988507',date:null,person:null,music:null,note:'A little story'});

test('a first dot atomically creates one visit; retrying the same UUID does not duplicate',async()=>{
 const repo=createRepository('demo'),dot=input();await repo.saveMemory(dot,null);await repo.saveMemory(dot,null);const state=await repo.load();assert.equal(state.visits.filter(id=>id===dot.cityId).length,1);assert.equal(state.memories.filter(m=>m.id===dot.id).length,1);
});
test('200 Unicode code points accepted, 201 rejected; empty and invalid dates rejected',()=>{
 const dot=input();assert.equal(Array.from(validateMemory({...dot,note:'😀'.repeat(200)}).note).length,200);assert.throws(()=>validateMemory({...dot,note:'😀'.repeat(201)}),{code:'validation_error'});assert.throws(()=>validateMemory({...dot,note:' \n\u00a0 '}),{code:'validation_error'});assert.throws(()=>validateMemory({...dot,date:'2025-02-29'}),{code:'validation_error'});assert.equal(validateMemory({...dot,date:'2024-02-29'}).date,'2024-02-29');
});
test('stale edits and deletions do not overwrite newer data',async()=>{
 const repo=createRepository('demo'),dot=input();await repo.saveMemory(dot,null);await repo.saveMemory({...dot,note:'Newer'},1);await assert.rejects(repo.saveMemory({...dot,note:'Old tab'},1),{code:'conflict'});await assert.rejects(repo.deleteMemory(dot.id,1),{code:'conflict'});assert.equal((await repo.load()).memories.find(m=>m.id===dot.id).note,'Newer');
});
test('deleting last memory keeps visit; counted visit deletion is atomic',async()=>{
 const repo=createRepository('demo'),dot=input();await repo.saveMemory(dot,null);await assert.rejects(repo.markCity(dot.cityId,false,0),{code:'conflict'});assert.ok((await repo.load()).memories.find(m=>m.id===dot.id));await repo.deleteMemory(dot.id,1);assert.ok((await repo.load()).visits.includes(dot.cityId));await repo.markCity(dot.cityId,false,0);assert.ok(!(await repo.load()).visits.includes(dot.cityId));
});
test('legacy prototype cards are migrated once, preserving the original source and UUID cards',async()=>{
 const personalId=crypto.randomUUID();const old={visits:['lisbon','paris'],manualCountries:['250'],memories:[{id:'demo-lisbon',cityId:'lisbon',date:null,person:'Masha',music:null,note:'Old seed',createdAt:'2025-01-01T00:00:00Z',version:1},{id:personalId,cityId:'paris',date:null,person:null,music:null,note:'Personal story',createdAt:'2025-01-02T00:00:00Z',version:1}]};const raw=JSON.stringify(old);localStorage.setItem('my-atlas-prototype-v1',raw);const repo=createRepository('demo'),first=await repo.load(),second=await repo.load();assert.deepEqual(first,second);assert.equal(localStorage.getItem('my-atlas-prototype-v1'),raw);assert.equal(first.memories.find(m=>m.note==='Personal story').id,personalId);const migrated=first.memories.find(m=>m.note==='Old seed');assert.match(migrated.id,/^[0-9a-f-]{36}$/i);await repo.saveMemory({...migrated,note:'Editable migrated seed'},1);assert.equal((await repo.load()).memories.find(m=>m.id===migrated.id).note,'Editable migrated seed');
});
test('storage failures do not turn unsuccessful writes into success',async()=>{
 Object.defineProperty(globalThis,'localStorage',{value:{getItem(){return null;},setItem(){throw new Error('quota');}},configurable:true});await assert.rejects(createRepository('demo').saveMemory(input(),null),{code:'storage_unavailable'});
});
test('demo does not manufacture a public sharing link',async()=>{await assert.rejects(createRepository('demo').createShare(),{code:'requires_supabase'});});
test('configuration accepts only public keys and rejects a secret or privileged JWT',()=>{
 setRuntimeConfig({url:'https://example.supabase.co',publishableKey:'sb_publishable_test'});assert.ok(isSupabaseConfigured());assert.equal(getRuntimeConfig().url,'https://example.supabase.co');assert.throws(()=>setRuntimeConfig({url:'https://example.supabase.co',publishableKey:'sb_secret_test'}),{code:'invalid_config'});const jwt='x.'+btoa(JSON.stringify({role:'service_role'}))+'.x';assert.throws(()=>setRuntimeConfig({url:'https://example.supabase.co',publishableKey:jwt}),{code:'invalid_config'});setRuntimeConfig({url:'',publishableKey:''});assert.ok(!isSupabaseConfigured());
});
