export type Coordinate = [number, number];
export interface Country {id:string;name:string;nameRu?:string;iso2?:string;coords:Coordinate}
export interface City {id:string;name:string;nameRu?:string;countryId:string;region?:string;coords:Coordinate;boundaryKey?:string;aliases?:string[];featureCode?:string;population?:number;parentCityId?:string}
export interface Memory {id:string;cityId:string;date:string|null;person:string|null;music:string|null;note:string|null;createdAt:string;version:number}
export interface AtlasState {visits:string[];manualCountries:string[];memories:Memory[];memoryCounts?:Record<string,number>}
export interface User {id:string;email?:string;name?:string}
export type Mode = 'demo'|'supabase';
export interface MemoryInput {id:string;cityId:string;date:string|null;person:string|null;music:string|null;note:string|null}
export interface RuntimeConfig {url:string;publishableKey:string}
export interface Repository {
 mode:Mode;
 getSession():Promise<User|null>;
 onAuthStateChange(callback:(user:User|null)=>void):()=>void;
 signIn():Promise<void>;
 signOut():Promise<void>;
 load():Promise<AtlasState>;
 markCity(cityId:string,visited:boolean,confirmedMemoryCount?:number):Promise<void>;
 setCountryVisited(countryId:string,visited:boolean):Promise<void>;
 saveMemory(input:MemoryInput,expectedVersion:number|null):Promise<void>;
 deleteMemory(id:string,expectedVersion:number):Promise<void>;
 createShare():Promise<{token:string}>;
 revokeShare():Promise<void>;
 getShared(token:string):Promise<AtlasState>;
 getSharedMemories(token:string,cityId:string,cursor?:unknown):Promise<{memories:Memory[];nextCursor:unknown|null}>;
}
