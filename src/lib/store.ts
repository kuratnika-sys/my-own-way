import {createClient, type SupabaseClient} from '@supabase/supabase-js';
import type {AtlasState, Memory, MemoryInput, Mode, Repository, RuntimeConfig, User} from '../types.ts';

const STORAGE_KEY='my-own-way-diary-v1';
const CONFIG_KEY='my-own-way-supabase-config-v1';
const DEMO_USER:User={id:'demo',name:'Local demo'};
const clients=new Map<string,SupabaseClient>();
const listeners=new Set<(user:User|null)=>void>();
const clone=<T>(value:T):T=>structuredClone(value);
const empty=():AtlasState=>({visits:[],manualCountries:[],memories:[]});
export class StoreError extends Error {code:string; constructor(code:string,message:string){super(message);this.name='StoreError';this.code=code;}}
function fail(code:string,message:string):never{throw new StoreError(code,message);}
function storage():Storage|null{try{return typeof localStorage!=='undefined'?localStorage:null;}catch{return null;}}
const env=(import.meta as ImportMeta & {env?:Record<string,string|undefined>}).env||{};
function validateConfig(config:RuntimeConfig):RuntimeConfig{
  const url=config.url.trim().replace(/\/+$/,'');const publishableKey=config.publishableKey.trim();
  if(!url&&!publishableKey)return{url:'',publishableKey:''};
  let parsed:URL;try{parsed=new URL(url);}catch{return fail('invalid_config','Enter a valid Supabase project URL.');}
  if(parsed.protocol!=='https:' && !(parsed.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(parsed.hostname)))fail('invalid_config','Use HTTPS for your Supabase project.');
  if(publishableKey.startsWith('sb_secret_')||publishableKey.includes('service_role'))fail('invalid_config','Use only a public publishable key, never a secret or service role key.');
  if(!publishableKey.startsWith('sb_publishable_')){
    try{const body=publishableKey.split('.')[1];const decoded=JSON.parse(atob(body.replace(/-/g,'+').replace(/_/g,'/')));if(decoded.role!=='anon')throw Error();}catch{fail('invalid_config','Use a Supabase publishable key or legacy anon key.');}
  }
  return{url,publishableKey};
}
export function getRuntimeConfig():RuntimeConfig{
  try{const raw=storage()?.getItem(CONFIG_KEY);if(raw)return validateConfig(JSON.parse(raw));}catch{}
  try{return validateConfig({url:env.VITE_SUPABASE_URL||'',publishableKey:env.VITE_SUPABASE_PUBLISHABLE_KEY||''});}catch{return{url:'',publishableKey:''};}
}
export function setRuntimeConfig(config:RuntimeConfig):void{const next=validateConfig(config);const store=storage();if(!store)fail('storage_unavailable','Browser storage is unavailable.');try{if(next.url)store.setItem(CONFIG_KEY,JSON.stringify(next));else store.removeItem(CONFIG_KEY);}catch{fail('storage_unavailable','Could not save the connection settings.');}}
export function isSupabaseConfigured():boolean{const c=getRuntimeConfig();return Boolean(c.url&&c.publishableKey);}

export function demoSeed():AtlasState{return{visits:['2267057','2735943','3169070','2996944','3128760','1850147'],manualCountries:[],memories:[
 {id:'f9d4a810-684d-42fc-bab5-000000000001',cityId:'2267057',date:'2026-09-14',person:'Masha',music:'A playlist for long walks',note:'Got lost in the little streets. Found the best view of the river and decided not to rush anywhere.',createdAt:'2026-09-14T15:00:00Z',version:1},
 {id:'f9d4a810-684d-42fc-bab5-000000000002',cityId:'1850147',date:'2026-04-08',person:'Sasha',music:'The sounds of the evening city',note:'Spent the evening walking without a plan. Somehow those are always the days I remember best.',createdAt:'2026-04-08T15:00:00Z',version:1},
 {id:'f9d4a810-684d-42fc-bab5-000000000003',cityId:'3169070',date:'2025-10-02',person:'Mum',music:null,note:'Coffee at a tiny table. Talking about everything and nothing. A perfectly happy day.',createdAt:'2025-10-02T15:00:00Z',version:1},
 {id:'f9d4a810-684d-42fc-bab5-000000000004',cityId:'2996944',date:null,person:'Lena',music:null,note:'Met again after a long time. A city where I now have my own person.',createdAt:'2025-06-21T15:00:00Z',version:1}
]};}
const legacyIds:Record<string,string>={paris:'2988507',lyon:'2996944',nice:'2990440',lisbon:'2267057',porto:'2735943',rome:'3169070',barcelona:'3128760',madrid:'3117735',tokyo:'1850147',kyoto:'1857910',berlin:'2950159',amsterdam:'2759794',athens:'264371',london:'2643743',tbilisi:'611717'};
function validState(value:unknown):value is AtlasState{const x=value as AtlasState;return Boolean(x&&Array.isArray(x.visits)&&x.visits.every(v=>typeof v==='string')&&Array.isArray(x.manualCountries)&&x.manualCountries.every(v=>typeof v==='string')&&Array.isArray(x.memories)&&x.memories.every(m=>m&&typeof m.id==='string'&&typeof m.cityId==='string'&&typeof m.createdAt==='string'&&Number.isInteger(m.version)));}
function readDemo():AtlasState{
  const store=storage();if(!store)return demoSeed();
  const current=store.getItem(STORAGE_KEY);
  if(current){try{const parsed=JSON.parse(current);if(validState(parsed))return parsed;}catch{}fail('storage_invalid','Your saved diary could not be read. Export or back up browser storage before resetting.');}
  const raw=store.getItem('my-atlas-prototype-v1');
  if(raw){try{
    const previous=JSON.parse(raw);if(!validState(previous))throw Error();
    const converted:AtlasState={visits:[...new Set(previous.visits.map(id=>legacyIds[id]||id))],manualCountries:previous.manualCountries,memories:previous.memories.map(m=>({...m,id:uuid.test(m.id)?m.id:crypto.randomUUID(),cityId:legacyIds[m.cityId]||m.cityId}))};
    store.setItem(STORAGE_KEY,JSON.stringify(converted));return converted;
  }catch{fail('storage_invalid','The earlier prototype diary could not be imported. Its original storage has been kept.');}}
  return demoSeed();
}
function writeDemo(value:AtlasState){const store=storage();if(!store)fail('storage_unavailable','Couldn’t save this dot. Browser storage is unavailable.');try{store.setItem(STORAGE_KEY,JSON.stringify(value));}catch{fail('storage_unavailable','Couldn’t save this dot. Browser storage is full or blocked.');}}
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const numericId=/^[0-9]{1,12}$/;
function placeId(value:string){if(!numericId.test(value))fail('validation_error','Select a valid city.');}
function normalizeText(value:string|null,max:number,label:string):string|null{const text=value===null?null:value.trim()||null;if(text&&Array.from(text).length>max)fail('validation_error',`${label} must be ${max} characters or fewer.`);return text;}
export function validateMemory(input:MemoryInput):MemoryInput{
  if(!uuid.test(input.id))fail('validation_error','The dot identifier is invalid.');placeId(input.cityId);
  const person=normalizeText(input.person,120,'People'),music=normalizeText(input.music,200,'Music'),note=normalizeText(input.note,200,'Note');let date=input.date||null;
  if(date){const parsed=new Date(`${date}T12:00:00Z`);if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(parsed.valueOf())||parsed.toISOString().slice(0,10)!==date)fail('validation_error','Enter a valid date.');}
  if(!person&&!music&&!note&&!date)fail('validation_error','Add a date, people, music, or a little story.');return{id:input.id,cityId:input.cityId,date,person,music,note};
}
function demoRepository():Repository{return{
 mode:'demo',getSession:async()=>DEMO_USER,onAuthStateChange(callback){listeners.add(callback);return()=>listeners.delete(callback);},signIn:async()=>fail('requires_supabase','Connect Supabase to sign in with GitHub.'),signOut:async()=>{listeners.forEach(fn=>fn(null));},load:async()=>clone(readDemo()),
 async markCity(cityId,visited,confirmedMemoryCount){placeId(cityId);const next=readDemo();if(visited){next.visits=[...new Set([...next.visits,cityId])];}else{const count=next.memories.filter(m=>m.cityId===cityId).length;if(confirmedMemoryCount!==undefined&&confirmedMemoryCount!==count)fail('conflict','This place changed. Review its stories and try again.');if(count&&confirmedMemoryCount===undefined)fail('confirmation_required','Confirm removal of this place and its stories.');next.visits=next.visits.filter(id=>id!==cityId);next.memories=next.memories.filter(m=>m.cityId!==cityId);}writeDemo(next);},
 async setCountryVisited(countryId,visited){if(!/^[A-Z0-9]{3}$/.test(countryId))fail('validation_error','Select a valid country.');const next=readDemo();next.manualCountries=visited?[...new Set([...next.manualCountries,countryId])]:next.manualCountries.filter(id=>id!==countryId);writeDemo(next);},
 async saveMemory(input,expectedVersion){const normalized=validateMemory(input),next=readDemo(),existing=next.memories.find(m=>m.id===input.id);if(existing){if(expectedVersion===null&&['cityId','date','person','music','note'].every(key=>existing[key as keyof Memory]===normalized[key as keyof MemoryInput]))return;if(existing.version!==expectedVersion)fail('conflict','This dot changed in another tab. Reopen it before saving.');if(existing.cityId!==normalized.cityId)fail('validation_error','A saved dot cannot move to another city.');}else if(expectedVersion!==null)fail('conflict','This dot was removed or changed.');const saved:Memory={...normalized,createdAt:existing?.createdAt||new Date().toISOString(),version:(existing?.version||0)+1};next.visits=[...new Set([...next.visits,normalized.cityId])];next.memories=next.memories.filter(m=>m.id!==input.id).concat(saved);writeDemo(next);},
 async deleteMemory(id,expectedVersion){const next=readDemo(),existing=next.memories.find(m=>m.id===id);if(!existing)return;if(existing.version!==expectedVersion)fail('conflict','This dot changed. Refresh it before deleting.');next.memories=next.memories.filter(m=>m.id!==id);writeDemo(next);},
 createShare:async()=>fail('requires_supabase','Public links need a connected Supabase project. Use the local guest preview instead.'),revokeShare:async()=>fail('requires_supabase','Public links are unavailable in local demo.'),getShared:async()=>fail('requires_supabase','Connect the original diary’s Supabase project to open this link.'),getSharedMemories:async()=>fail('requires_supabase','Connect Supabase to open shared stories.')
};}
function client():SupabaseClient{const config=getRuntimeConfig();if(!config.url||!config.publishableKey)fail('requires_supabase','Connect your Supabase project first.');const id=config.url+'|'+config.publishableKey;let result=clients.get(id);if(!result){result=createClient(config.url,config.publishableKey,{auth:{flowType:'pkce',detectSessionInUrl:true,persistSession:true,autoRefreshToken:true},global:{fetch:(input,init)=>fetch(input,{...init,signal:init?.signal||AbortSignal.timeout(15000)})}});clients.set(id,result);}return result;}
function userValue(user:{id:string;email?:string;user_metadata?:Record<string,unknown>}|null):User|null{return user?{id:user.id,email:user.email,name:typeof user.user_metadata?.full_name==='string'?user.user_metadata.full_name:undefined}:null;}
function mapMemory(row:Record<string,unknown>):Memory{return{id:String(row.id),cityId:String(row.cityId??row.city_id),date:(row.date??row.event_date??null) as string|null,person:(row.person??null)as string|null,music:(row.music??null)as string|null,note:(row.note??null)as string|null,createdAt:String(row.createdAt??row.created_at),version:Number(row.version||1)};}
function mapState(value:unknown):AtlasState{const data=value as Record<string,unknown>;if(!data||!Array.isArray(data.visits)||!Array.isArray(data.manualCountries))fail('invalid_response','The diary response was incomplete.');return{visits:data.visits.map(String),manualCountries:data.manualCountries.map(String),memories:Array.isArray(data.memories)?data.memories.map(row=>mapMemory(row as Record<string,unknown>)):[],memoryCounts:(data.memoryCounts||{})as Record<string,number>};}
function errorValue(error:unknown):StoreError{if(error instanceof StoreError)return error;const e=error as {message?:string;code?:string};const known=['forbidden','validation_error','conflict','share_unavailable','confirmation_required'];const code=known.find(code=>e.message?.includes(code))||(e.code==='57014'?'timeout':'request_failed');return new StoreError(code,code==='share_unavailable'?'This link is unavailable or has been turned off.':code==='forbidden'?'This account is not allowed to open this diary.':code==='conflict'?'This dot changed. Refresh it before trying again.':code==='validation_error'?'Check the fields and try again.':e.message||'Could not reach your diary. Try again.');}
async function rpc(name:string,args:Record<string,unknown>={}):Promise<unknown>{try{const{data,error}=await client().rpc(name,args).abortSignal(AbortSignal.timeout(15000));if(error)throw error;return data;}catch(error){throw errorValue(error);}}
function supabaseRepository():Repository{return{
 mode:'supabase',async getSession(){const{data,error}=await client().auth.getSession();if(error)throw errorValue(error);return userValue(data.session?.user||null);},onAuthStateChange(callback){const{data}=client().auth.onAuthStateChange((_event,session)=>callback(userValue(session?.user||null)));return()=>data.subscription.unsubscribe();},
 async signIn(){const redirect=new URL(import.meta.env?.BASE_URL||'./',location.href);redirect.search='';redirect.hash='';const{error}=await client().auth.signInWithOAuth({provider:'github',options:{redirectTo:redirect.href}});if(error)throw errorValue(error);},async signOut(){const{error}=await client().auth.signOut();if(error)throw errorValue(error);},
 async load(){return mapState(await rpc('get_owner_diary'));},async markCity(cityId,visited,confirmedMemoryCount){placeId(cityId);await rpc(visited?'mark_city_visited':'unmark_city_visited',visited?{p_city_id:cityId}:{p_city_id:cityId,p_confirmed_memory_count:confirmedMemoryCount??0});},async setCountryVisited(countryId,visited){await rpc('set_country_visited',{p_country_id:countryId,p_visited:visited});},
 async saveMemory(input,expectedVersion){const m=validateMemory(input);await rpc('save_memory',{p_id:m.id,p_city_id:m.cityId,p_person:m.person,p_music:m.music,p_note:m.note,p_event_date:m.date,p_expected_version:expectedVersion});},async deleteMemory(id,expectedVersion){await rpc('delete_memory',{p_id:id,p_expected_version:expectedVersion});},
 async createShare(){const result=await rpc('create_share_link') as {token?:string};if(!result?.token)fail('invalid_response','The share link could not be created.');return{token:result.token};},async revokeShare(){await rpc('revoke_share_link');},async getShared(token){if(!/^[A-Za-z0-9_-]{40,100}$/.test(token))fail('share_unavailable','This link is unavailable or has been turned off.');return mapState(await rpc('get_shared_diary',{p_token:token}));},async getSharedMemories(token,cityId,cursor){const result=await rpc('get_shared_memories',{p_token:token,p_city_id:cityId,p_cursor:cursor??null,p_limit:50})as {memories?:Record<string,unknown>[];nextCursor?:unknown};return{memories:(result.memories||[]).map(mapMemory),nextCursor:result.nextCursor??null};}
};}
export function createRepository(mode?:Mode):Repository{return(mode||(isSupabaseConfigured()?'supabase':'demo'))==='supabase'?supabaseRepository():demoRepository();}
