import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=async name=>JSON.parse(await readFile(new URL('../public/data/'+name,import.meta.url),'utf8'));
test('catalog has unique IDs, valid coordinates and no missing city parents',async()=>{
 const countries=await read('countries.json'),cities=await read('cities.json');
 assert.ok(cities.length>34000);assert.ok(countries.length>240);
 const ids=new Set(countries.map(c=>c.id));assert.equal(ids.size,countries.length);assert.equal(new Set(cities.map(c=>c.id)).size,cities.length);
 for(const city of cities){assert.ok(ids.has(city.countryId),city.name);assert.match(city.id,/^\d+$/);assert.ok(city.coords[0]>=-180&&city.coords[0]<=180);assert.ok(city.coords[1]>=-90&&city.coords[1]<=90);}
 const known={'2988507':'Paris','2996944':'Lyon','2990440':'Nice','2267057':'Lisbon','2735943':'Porto','3169070':'Rome','3128760':'Barcelona','1850147':'Tokyo'};
 for(const[id,name]of Object.entries(known))assert.equal(cities.find(c=>c.id===id)?.name,name);
});
test('city areas are real polygon data and references resolve',async()=>{
 for(const name of ['paris','lyon','nice']){const feature=await read('boundaries/'+name+'.geojson');assert.ok(['Polygon','MultiPolygon'].includes(feature.geometry.type));assert.ok(feature.geometry.coordinates.length>0);}
 const world=await read('countries.geojson');assert.equal(world.type,'FeatureCollection');assert.equal(world.features.length,177);assert.ok(world.features.every(f=>typeof f.properties.id==='string'));
});
