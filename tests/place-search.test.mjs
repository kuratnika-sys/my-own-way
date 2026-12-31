import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {findPlaces,isSelectableCity} from '../src/lib/place-search.ts';

const cities=JSON.parse(fs.readFileSync(new URL('../public/data/cities.json',import.meta.url)));
const countries=JSON.parse(fs.readFileSync(new URL('../public/data/countries.json',import.meta.url)));
test('all catalog records have official settlement classification',()=>{
 assert.ok(cities.every(c=>c.featureCode&&Number.isFinite(c.population)));
 const districts=cities.filter(c=>c.featureCode==='PPLX');
 assert.ok(districts.length>2000);
 assert.ok(districts.every(c=>!isSelectableCity(c)));
 // Classification does not erase existing visit/memory IDs.
 assert.equal(cities.find(c=>c.id==='461740')?.name,'Zyuzino');
});
test('city names outrank regional matches across countries and alphabets',()=>{
 for(const [query,id]of [['Москва','524901'],['Moscow','524901'],['Paris','2988507'],['Париж','2988507'],['London','2643743'],['Berlin','2950159'],['Tokyo','1850147'],['Barcelona','3128760'],['Lisbon','2267057']]){
  const result=findPlaces(query,cities,countries);
  assert.equal(result.cities[0]?.id,id,query);
  assert.ok(result.cities.every(isSelectableCity),query);
 }
});
test('districts cannot masquerade as cities in exact-name or regional searches',()=>{
 for(const query of ['Zyuzino','Зюзино','Moscow','London','Paris','Berlin','Tokyo','New York','Barcelona','Russia','France']){
  const result=findPlaces(query,cities,countries);
  assert.ok(result.cities.every(c=>c.featureCode!=='PPLX'),query);
  assert.ok(!result.cities.some(c=>c.id==='461740'),query);
 }
});
test('administrative wards with misleading PPL codes stay attached to their cities',()=>{
 const index=new Map(cities.map(c=>[c.id,c]));
 for(const city of cities.filter(c=>c.parentCityId)){
  assert.ok(index.has(city.parentCityId));
  assert.ok(!isSelectableCity(city));
 }
 assert.equal(index.get('2970479').parentCityId,'2988507');
 assert.equal(index.get('8469289').parentCityId,'1850147');
 assert.ok(isSelectableCity(index.get('1863440')),'Hachioji remains a separate city');
 assert.ok(isSelectableCity(index.get('1853677')),'Ota in Gunma remains a separate city');
 assert.ok(!findPlaces('Paris',cities,countries).cities.some(c=>/^Paris \d/.test(c.name)));
});
test('an exact alias is matched independently and search handles accents and empty queries',()=>{
 assert.equal(findPlaces('Париж',cities,countries).cities[0].name,'Paris');
 assert.ok(findPlaces('São Paulo',cities,countries).cities.some(c=>c.name==='Sao Paulo'));
 assert.deepEqual(findPlaces('',cities,countries).cities.map(c=>c.name).sort(),['Lisbon','Paris','Tokyo']);
 assert.equal(findPlaces('no_such_city_987654321',cities,countries).cities.length,0);
});
