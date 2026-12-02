import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(new URL('../public/data/japan.geojson',import.meta.url),'utf8'));
const polygons: number[][][][] = data.features[0].geometry.coordinates;
function contains(lon:number,lat:number) {
  return polygons.some(poly=>{
    const ring=poly[0];let contained=false;
    for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
      const a=ring[i],b=ring[j];
      if((a[1]>lat)!==(b[1]>lat) && lon<(b[0]-a[0])*(lat-a[1])/(b[1]-a[1])+a[0]) contained=!contained;
    }
    return contained;
  });
}
test('bundled real coastline retains all major regions and representative remote islands',()=>{
  assert.equal(data.features[0].geometry.type,'MultiPolygon');
  for(const [name,lon,lat] of [
    ['北海道',141.35,43.06],['本州',136.9,35.1],['四国',133.53,33.56],['九州',130.7,32.8],
    ['沖縄',127.75,26.3],['佐渡',138.4,38],['屋久島',130.53,30.35],['奄美大島',129.5,28.3],
    ['西表島',123.8,24.35],['小笠原・父島',142.215,27.07],['礼文島',141.04,45.35],['対馬',129.33,34.39],
  ] as [string,number,number][]) assert.ok(contains(lon,lat),`${name} must remain in bundled geography`);
});
test('coastline preserves ocean gaps instead of flattening the archipelago',()=>{
  for(const [lon,lat] of [[135,38],[140,31],[130,28],[140.5,41.6],[134,34.4]]) assert.equal(contains(lon,lat),false,`${lon},${lat} must remain ocean`);
});
test('source geometry is finite and closed and carries reuse terms',()=>{
  assert.equal(data.license,'Public domain');
  for(const poly of polygons) for(const ring of poly) {
    assert.ok(ring.length>=4);
    assert.deepEqual(ring[0],ring[ring.length-1]);
    ring.forEach(p=>{assert.ok(p.every(Number.isFinite));assert.ok(p[0]>=122&&p[0]<=155);assert.ok(p[1]>=20&&p[1]<=46);});
  }
});
