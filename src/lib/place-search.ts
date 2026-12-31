import type {City,Country} from '../types';

export const normalizePlaceText=(value:string)=>value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/ё/g,'е');
// PPLX = a section of a populated place. Historical/abandoned/destroyed
// settlements are also excluded from the picker, while saved IDs stay valid.
export const isSelectableCity=(city:City)=>!city.parentCityId&&!['PPLX','PPLH','PPLCH','PPLQ','PPLW'].includes(city.featureCode||'');

export function findPlaces(term:string,cities:City[],countries:Country[]){
 const q=normalizePlaceText(term.trim());
 const countryIndex=new Map(countries.map(c=>[c.id,c]));
 if(!q)return {countries:[] as Country[],cities:cities.filter(c=>isSelectableCity(c)&&['2988507','2267057','1850147'].includes(c.id))};
 const co=countries.filter(c=>normalizePlaceText(`${c.name} ${c.nameRu||''} ${c.iso2||''}`).includes(q)).sort((a,b)=>Number(normalizePlaceText(b.name)===q)-Number(normalizePlaceText(a.name)===q)).slice(0,4);
 const matches:{city:City;rank:number}[]=[];
 for(const city of cities){
  if(!isSelectableCity(city))continue;
  const names=[city.name,city.nameRu||'',...(city.aliases||[])].filter(Boolean).map(normalizePlaceText);
  let rank=names.some(name=>name===q)?0:names.some(name=>name.startsWith(q))?1:names.some(name=>name.includes(q))?2:3;
  const context=normalizePlaceText(`${city.region||''} ${countryIndex.get(city.countryId)?.name||''} ${countryIndex.get(city.countryId)?.nameRu||''}`);
  if(rank===3&&!context.includes(q))continue;
  matches.push({city,rank});
 }
 matches.sort((a,b)=>a.rank-b.rank||(b.city.population||0)-(a.city.population||0)||a.city.name.localeCompare(b.city.name)||a.city.id.localeCompare(b.city.id));
 return {countries:co,cities:matches.slice(0,16).map(match=>match.city)};
}
