import test from 'node:test';
import assert from 'node:assert/strict';
import {startGoogleSignIn} from '../src/lib/google-auth.ts';
const config={url:'https://example.supabase.co',publishableKey:'sb_publishable_test'};

test('Google sign-in uses the deployed base path, account chooser and no callback fragments',async()=>{
 const previous=globalThis.fetch;let request;
 globalThis.fetch=async(url,options)=>{assert.equal(url,config.url+'/auth/v1/settings');assert.equal(options.headers.apikey,config.publishableKey);return new Response(JSON.stringify({external:{google:true}}));};
 const client={auth:{signInWithOAuth:async input=>{request=input;return{error:null}}}};
 try{
  await startGoogleSignIn(client,config,'/my-own-way/','https://kuratnika-sys.github.io/my-own-way/?code=old#/login');
  assert.deepEqual(request,{provider:'google',options:{redirectTo:'https://kuratnika-sys.github.io/my-own-way/',queryParams:{prompt:'select_account'}}});
 }finally{globalThis.fetch=previous;}
});
test('disabled provider is reported without sending the person to an error page',async()=>{
 const previous=globalThis.fetch;let navigated=false;
 globalThis.fetch=async()=>new Response(JSON.stringify({external:{github:true,google:false}}));
 try{await assert.rejects(()=>startGoogleSignIn({auth:{signInWithOAuth:async()=>{navigated=true;}}},config,'./','http://127.0.0.1:4317/'),/Google sign-in is being connected/);assert.equal(navigated,false);}
 finally{globalThis.fetch=previous;}
});
