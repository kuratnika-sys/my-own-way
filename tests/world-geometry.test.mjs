import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {normalizeWorldGeometry,worldOutlines} from '../scripts/normalize-world-geometry.mjs';

const world = JSON.parse(fs.readFileSync(new URL('../public/data/countries.geojson', import.meta.url)));
const insideRing = ([x,y], ring) => {
  let inside = false;
  for (let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const a=ring[i],b=ring[j];
    if ((a[1]>y)!==(b[1]>y) && x < (b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]) inside=!inside;
  }
  return inside;
};
const contains = (id,point) => world.features.find(f=>f.id===id).geometry.coordinates.some(polygon => insideRing(point,polygon[0])&&!polygon.slice(1).some(hole=>insideRing(point,hole)));

test('world rings stay closed and never connect across the whole longitude range',()=>{
  assert.equal(world.features.length,177);
  for(const feature of world.features)for(const polygon of feature.geometry.coordinates)for(const ring of polygon){
    assert.deepEqual(ring[0],ring.at(-1),feature.id);
    for(let i=1;i<ring.length;i++){
      assert.ok(Math.abs(ring[i][0]-ring[i-1][0])<=180,`${feature.id}: longitude jump`);
      assert.ok(ring[i][0]>=-180&&ring[i][0]<=180);
    }
  }
});
test('Fiji occupies both sides of the date line, with no stripe through Africa',()=>{
  assert.ok(contains('242',[178,-17.8]));
  assert.ok(contains('242',[179.7,-16.5]));
  assert.ok(contains('242',[-179.9,-16.3]));
  for(const lon of [-120,-60,0,30,100])assert.equal(contains('242',[lon,-16.4]),false);
});
test('Russia keeps the mainland and Chukotka without wrapping across the Arctic',()=>{
  assert.ok(contains('643',[100,60]));
  assert.ok(contains('643',[179,66]));
  assert.ok(contains('643',[-175,66]));
  assert.equal(contains('643',[-40,68]),false);
});
test('Antarctica closes at the South Pole and normalization is repeatable',()=>{
  for(const lon of [-170,-80,0,80,170])assert.ok(contains('010',[lon,-89]));
  assert.equal(contains('010',[0,0]),false);
  assert.deepEqual(normalizeWorldGeometry(world),world);
});
test('visible outlines exclude artificial date-line and polar closing edges',()=>{
  const outlines=worldOutlines(world);
  assert.equal(outlines.features.length,world.features.length);
  for(const feature of outlines.features)for(const line of feature.geometry.coordinates)for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i];
    assert.ok(!(Math.abs(a[0])===180&&a[0]===b[0]),feature.id);
    assert.ok(!(a[1]<=-85.05112878&&b[1]<=-85.05112878),feature.id);
    assert.ok(Math.abs(a[0]-b[0])<=180,feature.id);
  }
});
