import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const load = name => JSON.parse(readFileSync(new URL(`../src/data/${name}.json`, import.meta.url)));
const heritage = load('heritage');
const network = load('network');
const access = load('attraction-links');
const attractions = [...heritage.sites, ...heritage.landmarks];
const points = new Map([...network.places, ...attractions].map(p => [p.id, p]));
// Official UNESCO Japan list retrieved on 2026-12-02, not a count inferred from app data.
const expected = new Map([
  [1757, ['cultural', 2026]], [660, ['cultural', 1993]],
  [1418, ['cultural', 2013]], [972, ['cultural', 2000]],
  [1495, ['cultural', 2018]], [661, ['cultural', 1993]],
  [1277, ['cultural', 2011]], [775, ['cultural', 1996]],
  [688, ['cultural', 1994]], [870, ['cultural', 1998]],
  [734, ['cultural', 1995]], [776, ['cultural', 1996]],
  [1246, ['cultural', 2007]], [1632, ['cultural', 2021]],
  [1593, ['cultural', 2019]], [1535, ['cultural', 2017]],
  [1142, ['cultural', 2004]], [1698, ['cultural', 2024]],
  [913, ['cultural', 1999]], [1484, ['cultural', 2015]],
  [1321, ['cultural', 2016]], [1449, ['cultural', 2014]],
  [1574, ['natural', 2021]], [1362, ['natural', 2011]],
  [663, ['natural', 1993]], [1193, ['natural', 2005]],
  [662, ['natural', 1993]],
]);
const modelKinds = new Set(['castle','temple','torii','tower','skytree','factory','church','mountain','forest','island','village','dome','museum','tomb','mine','clock','onsen','city']);

test('all 27 official Japan properties are represented once, with verified year and classification', () => {
  assert.equal(heritage.checkedAt, '2026-12-02');
  assert.equal(heritage.sites.length, 27);
  assert.deepEqual(new Set(heritage.sites.map(s => s.unescoId)), new Set(expected.keys()));
  assert.equal(heritage.sites.filter(s => s.category === 'cultural').length, 22);
  assert.equal(heritage.sites.filter(s => s.category === 'natural').length, 5);
  for (const site of heritage.sites) {
    assert.deepEqual([site.category, site.year], expected.get(site.unescoId), site.name);
    assert.equal(site.sourceUrl, `https://whc.unesco.org/en/list/${site.unescoId}/`);
    assert.ok(site.officialName && site.components.length, site.id);
  }
});

test('attraction IDs, model kinds, categories, explanatory metadata and coordinates are valid', () => {
  assert.equal(new Set(attractions.map(s => s.id)).size, attractions.length);
  assert.equal(points.size, network.places.length + attractions.length, 'attraction IDs must not collide with transport point IDs');
  for (const point of attractions) {
    assert.ok(modelKinds.has(point.model), `missing model kind for ${point.id}`);
    assert.ok(Number.isFinite(point.lat) && point.lat >= 20 && point.lat <= 46, point.id);
    assert.ok(Number.isFinite(point.lon) && point.lon >= 122 && point.lon <= 154, point.id);
    for (const key of ['name','prefecture','region','description']) assert.ok(point[key]?.length, `${point.id}: ${key}`);
  }
  for (const point of heritage.landmarks) {
    assert.ok(['landmark','nature'].includes(point.category), point.id);
    assert.ok(!Object.hasOwn(point, 'unescoId'), 'additional visit points must not inflate property count');
    assert.ok(point.industries?.length, point.id);
  }
  assert.equal(heritage.sites.find(s => s.unescoId === 1418).category, 'cultural', 'Fujisan is a cultural heritage property');
  assert.ok(heritage.landmarks.find(s => s.id === 'landmark-aso'), 'Aso geopark must be separate from UNESCO World Heritage');
});

test('all specification priority landmarks and special access destinations are discoverable', () => {
  const labels = attractions.map(s => [s.name,s.description,...s.components ?? []].join(' ')).join('\n');
  for (const name of ['知床','白神山地','平泉','札幌時計台','函館','日光','富岡製糸場','東京タワー','東京スカイツリー','国立西洋美術館','小笠原','富士山','白川郷','五箇山','佐渡島の金山','松本城','名古屋城','伊勢神宮','恐竜博物館','古都京都','古都奈良','法隆寺','姫路城','高野山','大阪城','百舌鳥','厳島神社','原爆ドーム','石見銀山','出雲大社','道後温泉','四国遍路','阿蘇山','熊本城','軍艦島','長崎','宗像大社','屋久島','桜島','首里城跡','西表島','奄美大島','縄文杉','五合目']) {
    assert.ok(labels.includes(name), `missing priority landmark: ${name}`);
  }
});

test('each attraction has a valid preview connection with exact endpoint coordinates', () => {
  const attractionIds = new Set(attractions.map(s => s.id));
  const connected = new Set();
  const modes = new Set(['rail','express','shinkansen','bus','walk','air','ferry','ropeway']);
  assert.equal(new Set([...network.routes,...access.routes].map(r => r.id)).size, network.routes.length+access.routes.length);
  for (const route of access.routes) {
    const from = points.get(route.from), to = points.get(route.to);
    assert.ok(from && to, route.id);
    assert.notEqual(route.from, route.to, route.id);
    assert.ok(modes.has(route.mode), route.id);
    assert.equal(route.simplified, true, route.id);
    assert.match(route.name, /ゲーム用簡略/, route.id);
    assert.ok(route.coordinates.length >= 2, route.id);
    assert.deepEqual(route.coordinates[0], [from.lon,from.lat], route.id);
    assert.deepEqual(route.coordinates.at(-1), [to.lon,to.lat], route.id);
    for (const c of route.coordinates) assert.ok(c.length===2 && c.every(Number.isFinite), route.id);
    if (attractionIds.has(route.to)) connected.add(route.to);
    if (attractionIds.has(route.from)) connected.add(route.from);
  }
  assert.deepEqual(connected, attractionIds);
});

test('all heritage and landmark locations are reachable from Nagoya without island teleportation', () => {
  const adjacency = new Map([...points.keys()].map(id => [id, []]));
  for (const route of [...network.routes,...access.routes]) {
    adjacency.get(route.from).push(route.to);
    adjacency.get(route.to).push(route.from);
  }
  const reached = new Set(['nagoya']), queue=['nagoya'];
  for (let i=0;i<queue.length;i++) for (const id of adjacency.get(queue[i])) if (!reached.has(id)) {reached.add(id);queue.push(id);}
  assert.deepEqual(attractions.filter(s => !reached.has(s.id)).map(s => s.id), []);
  for (const [from,to] of [['takeshiba','chichijima'],['amami','landmark-tokunoshima'],['nagasaki','heritage-meiji-industry'],['hiroshima','heritage-itsukushima']]) {
    assert.ok([...network.routes,...access.routes].some(r=>r.from===from && r.to===to && r.mode==='ferry'), `${from} → ${to} requires a ship connection`);
  }
  for (const id of ['heritage-fujisan','heritage-yakushima','landmark-jomon-sugi']) {
    assert.equal(access.routes.find(r=>r.to===id).mode,'walk',`${id}: mountain access cannot be a bus to the summit`);
  }
});
