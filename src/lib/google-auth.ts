import type {SupabaseClient} from '@supabase/supabase-js';
import type {RuntimeConfig} from '../types';

export async function startGoogleSignIn(client:Pick<SupabaseClient,'auth'>,config:RuntimeConfig,basePath:string,href:string){
 const response=await fetch(`${config.url}/auth/v1/settings`,{headers:{apikey:config.publishableKey},signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw new Error('Could not start Google sign-in. Please try again.');
 const settings=await response.json();
 if(settings.external?.google!==true)throw new Error('Google sign-in is being connected. Please try again shortly.');
 const redirect=new URL(basePath,href);redirect.search='';redirect.hash='';
 const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:redirect.href,queryParams:{prompt:'select_account'}}});
 if(error)throw error;
}
