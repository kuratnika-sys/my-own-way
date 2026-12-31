import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import zlib from 'node:zlib';
import {normalizeWorldGeometry,worldOutlines} from './normalize-world-geometry.mjs';
import {cityParents} from './classify-city-parts.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const data=path.join(root,'public/data');
const source=path.join(data,'source');
const prototype=path.resolve(root,'../outputs/travel-atlas-prototype-v1/assets');
const topoContext={};
vm.runInNewContext(fs.readFileSync(path.join(prototype,'topojson-client.min.js'),'utf8'),topoContext);
const topo=JSON.parse(fs.readFileSync(path.join(prototype,'countries-110m.json'),'utf8'));
const geometry=topoContext.topojson.feature(topo,topo.objects.countries);
const intl=new Intl.DisplayNames(['ru'],{type:'region'});
const aliasesForCity=(name,ascii,alternates)=>[...new Set([name,ascii,...alternates.split(',').filter(x=>/[А-Яа-яЁё]/.test(x)).slice(0,4)])].filter(Boolean);
const admin=new Map(fs.readFileSync(path.join(source,'admin1CodesASCII.txt'),'utf8').split(/\r?\n/).filter(Boolean).map(row=>{const f=row.split('\t');return[f[0],f[1]];}));
const countryRows=fs.readFileSync(path.join(source,'countryInfo.txt'),'utf8').split(/\r?\n/).filter(row=>row&&!row.startsWith('#')).map(row=>row.split('\t')).filter(f=>!['530','891'].includes(f[2]));
const byIso=new Map(countryRows.map(f=>[f[0],{id:f[2].padStart(3,'0'),name:f[4],nameRu:intl.of(f[0])||f[4],iso2:f[0],coords:[0,0],capital:f[5]}]));
const ru={2988507:'Париж',2996944:'Лион',2990440:'Ницца',2267057:'Лиссабон',2735943:'Порту',3169070:'Рим',3128760:'Барселона',3117735:'Мадрид',1850147:'Токио',1857910:'Киото',2950159:'Берлин',2759794:'Амстердам',264371:'Афины',2643743:'Лондон',611717:'Тбилиси'};
const boundaries={'2988507':'paris','2996944':'lyon','2990440':'nice'};
const rows=fs.readFileSync(path.join(source,'cities15000.txt'),'utf8').split(/\r?\n/).filter(Boolean);
const parentCities=cityParents(rows.map(row=>row.split('\t')));
const missingIso=new Set();
const capitals=new Map();
const cities=rows.flatMap(row=>{
 const f=row.split('\t'),country=byIso.get(f[8]);if(!country){missingIso.add(f[8]);return[];}
 const result={id:f[0],name:f[2]||f[1],countryId:country.id,coords:[Number(f[5]),Number(f[4])],featureCode:f[7],population:Number(f[14])||0};
 if(parentCities.has(f[0]))result.parentCityId=parentCities.get(f[0]);
 const region=admin.get(`${f[8]}.${f[10]}`);if(region)result.region=region;
 const names=aliasesForCity(f[1],f[2],f[3]);if(ru[f[0]]){result.nameRu=ru[f[0]];names.push(ru[f[0]]);}
 result.aliases=[...new Set(names)].filter(x=>x!==result.name);
 if(!result.aliases.length)delete result.aliases;
 if(boundaries[f[0]])result.boundaryKey=boundaries[f[0]];
 if(f[7]==='PPLC')capitals.set(country.id,result.coords);
 return[result];
});
const specials={'N. Cyprus':{id:'XNC',name:'Northern Cyprus',nameRu:'Северный Кипр',coords:[33.5,35.25]},Somaliland:{id:'XSL',name:'Somaliland',nameRu:'Сомалиленд',coords:[46.4,9.5]},Kosovo:{id:'000',name:'Kosovo',nameRu:'Косово',iso2:'XK',coords:[21.16,42.67]}};
function averageSphere(coordinates){let x=0,y=0,z=0,n=0;function visit(v){if(typeof v[0]==='number'){const a=v[0]*Math.PI/180,b=v[1]*Math.PI/180;x+=Math.cos(b)*Math.cos(a);y+=Math.cos(b)*Math.sin(a);z+=Math.sin(b);n++;}else v.forEach(visit);}visit(coordinates);return n?[Math.atan2(y,x)*180/Math.PI,Math.atan2(z,Math.hypot(x,y))*180/Math.PI]:[0,0];}
const knownById=new Map([...byIso.values()].map(c=>[c.id,c]));
const islandCenters={'074':[3.36,-54.42],'086':[72.42,-7.32],'334':[73.5,-53.1],'772':[-171.81,-9.2],'581':[-177.37,28.21]};
for(const[id,coords]of Object.entries(islandCenters))if(knownById.has(id))knownById.get(id).coords=coords;
for(const feature of geometry.features){
 const special=specials[feature.properties.name];const id=feature.id?String(feature.id).padStart(3,'0'):special?.id;
 if(!id)throw new Error(`Unmapped world feature: ${feature.properties.name}`);
 let country=knownById.get(id);if(!country){country=special||{id,name:feature.properties.name,nameRu:feature.properties.name,coords:averageSphere(feature.geometry.coordinates)};knownById.set(id,country);}
 country.coords=capitals.get(id)||country.coords.some(Boolean)&&country.coords||averageSphere(feature.geometry.coordinates);
 feature.id=id;feature.properties={id,name:country.name};
}
for(const c of knownById.values())c.coords=capitals.get(c.id)||c.coords;
const countries=[...knownById.values()].map(({capital,...c})=>c).sort((a,b)=>a.name.localeCompare(b.name));
const cityById=new Map(cities.map(c=>[c.id,c]));
const seedIds=['2267057','2735943','3169070','2996944','3128760','1850147','2988507','2990440'];
for(const id of seedIds)if(!cityById.has(id))throw Error(`Missing seed city ${id}`);
for(const c of cities)if(!knownById.has(c.countryId))throw Error(`Missing parent ${c.countryId}`);
fs.mkdirSync(path.join(data,'boundaries'),{recursive:true});
for(const key of Object.values(boundaries))for(const suffix of ['.geojson','-original.geojson'])fs.copyFileSync(path.join(prototype,`${key}${suffix}`),path.join(data,'boundaries',`${key}${suffix}`));
for(const license of ['LICENSE-world-atlas.txt','LICENSE-topojson-client.txt','LICENSE-city-boundaries-ODbL.txt'])fs.copyFileSync(path.join(prototype,license),path.join(data,license));
const normalizedWorld=normalizeWorldGeometry(geometry);
const out={'countries.json':countries,'cities.json':cities,'countries.geojson':normalizedWorld,'country-outlines.geojson':worldOutlines(normalizedWorld)};
const files={};
for(const[name,value]of Object.entries(out)){const text=JSON.stringify(value),gzip=zlib.gzipSync(text);fs.writeFileSync(path.join(data,name),text,'utf8');fs.writeFileSync(path.join(data,name+'.gz'),gzip);files[name]={bytes:Buffer.byteLength(text),gzipBytes:gzip.length};}
const manifest={preparedAt:new Date().toISOString(),countries:countries.length,cities:cities.length,worldFeatures:geometry.features.length,cityBoundaries:Object.values(boundaries),files,missingIso:[...missingIso],countriesWithoutCenters:countries.filter(c=>c.coords.every(v=>v===0)).map(c=>c.id),specialIds:specials,sources:[{name:'GeoNames cities15000 and countryInfo/admin1',url:'https://download.geonames.org/export/dump/',license:'CC BY 4.0; attribution GeoNames'},{name:'Natural Earth via world-atlas 2.0.2',url:'https://www.naturalearthdata.com/about/terms-of-use/',license:'Public domain source data; world-atlas ISC'},{name:'API Découpage administratif',url:'https://www.data.gouv.fr/datasets/contours-administratifs',license:'ODbL 1.0; boundary geometry simplified; originals included'}]};
fs.writeFileSync(path.join(data,'manifest.json'),JSON.stringify(manifest,null,2));
console.log(JSON.stringify(manifest,null,2));
