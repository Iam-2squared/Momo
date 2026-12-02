import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const network = JSON.parse(readFileSync(new URL('../src/data/network.json', import.meta.url)));
const progression = JSON.parse(readFileSync(new URL('../src/data/progression.json', import.meta.url)));
const { places, routes } = network;
const points = new Map(places.map(p => [p.id, p]));
const edges = new Map(routes.map(r => [r.id, r]));
const prefectures = ['北海道','青森県','岩手県','宮城県','秋田県','山形県','福島県','茨城県','栃木県','群馬県','埼玉県','千葉県','東京都','神奈川県','新潟県','富山県','石川県','福井県','山梨県','長野県','岐阜県','静岡県','愛知県','三重県','滋賀県','京都府','大阪府','兵庫県','奈良県','和歌山県','鳥取県','島根県','岡山県','広島県','山口県','徳島県','香川県','愛媛県','高知県','福岡県','佐賀県','長崎県','熊本県','大分県','宮崎県','鹿児島県','沖縄県'];

test('47 prefectures each contain at least one city, including all main islands', () => {
  const cities = new Set(places.filter(p => p.category === 'city').map(p => p.prefecture));
  for (const prefecture of prefectures) assert.ok(cities.has(prefecture), `${prefecture} is missing`);
  assert.equal(prefectures.length, 47);
  for (const id of ['sapporo','aomori','tokushima','matsuyama','fukuoka','kagoshima','naha','ishigaki','iriomote','yakushima','chichijima']) assert.ok(points.has(id), `${id} is missing`);
});

test('all point and edge identifiers are unique, coordinates finite and edges valid', () => {
  assert.equal(points.size, places.length);
  assert.equal(edges.size, routes.length);
  for (const p of places) {
    assert.ok(Number.isFinite(p.lat) && p.lat >= 20 && p.lat <= 46, p.id);
    assert.ok(Number.isFinite(p.lon) && p.lon >= 122 && p.lon <= 146, p.id);
    assert.ok(p.name && p.description && p.industries.length, p.id);
  }
  for (const r of routes) {
    assert.ok(points.has(r.from) && points.has(r.to), r.id);
    assert.notEqual(r.from, r.to, r.id);
    assert.equal(r.simplified, true, 'game routes must not claim exact real transport geometry');
    assert.ok(r.coordinates.length >= 2, r.id);
    assert.deepEqual(r.coordinates[0], [points.get(r.from).lon, points.get(r.from).lat], r.id);
    assert.deepEqual(r.coordinates.at(-1), [points.get(r.to).lon, points.get(r.to).lat], r.id);
  }
});

test('the entire transport network is reachable from Nagoya, including islands', () => {
  const adjacent = new Map(places.map(p => [p.id, []]));
  for (const route of routes) {
    adjacent.get(route.from).push(route.to);
    adjacent.get(route.to).push(route.from);
  }
  const reached = new Set(['nagoya']);
  const queue = ['nagoya'];
  for (let i=0; i<queue.length; i++) for (const next of adjacent.get(queue[i])) {
    if (!reached.has(next)) { reached.add(next); queue.push(next); }
  }
  assert.deepEqual(places.filter(p => !reached.has(p.id)).map(p => p.id), []);
});

test('all eight preview transport modes exist and every sea/air connection is explicit', () => {
  assert.deepEqual([...new Set(routes.map(r => r.mode))].sort(), ['air','bus','express','ferry','rail','ropeway','shinkansen','walk']);
  const okinawaStage = progression.chapters.find(c => c.from === 'kagoshima' && c.to === 'naha');
  const returnStage = progression.chapters.find(c => c.from === 'naha');
  for (const stage of [okinawaStage, returnStage]) for (const branch of stage.branches) {
    assert.ok(branch.routeIds.some(id => ['air','ferry'].includes(edges.get(id).mode)), branch.id);
  }
  const hokkaidoReturn = progression.chapters.find(c => c.from === 'asahikawa');
  for (const branch of hokkaidoReturn.branches) assert.ok(branch.routeIds.some(id => edges.get(id).mode === 'air') || branch.stops.includes('okutsugaru'), branch.id);
  const fuji = ['kawaguchiko','fujibus','fuji5','fujisummit'];
  for (let i=0; i<fuji.length-1; i++) assert.ok(routes.some(r => r.from===fuji[i] && r.to===fuji[i+1]));
  assert.ok(routes.some(r => r.from==='arakawa' && r.to==='jomonsugi' && r.mode==='walk'));
});

test('progression begins in Nagoya, ends in Tokyo and has all 12 chapter groups', () => {
  assert.equal(progression.start, 'nagoya');
  assert.equal(progression.goal, 'tokyo');
  assert.equal(progression.chapters[0].from, progression.start);
  assert.equal(progression.chapters.at(-1).to, progression.goal);
  assert.deepEqual([...new Set(progression.chapters.map(c => c.chapterNumber))], Array.from({length:12},(_,i)=>i+1));
  assert.deepEqual(progression.mandatory, [progression.start, ...progression.chapters.map(c => c.to)]);
  const required = ['nagoya','kyoto','osaka','kobe','tokushima','takamatsu','kochi','matsuyama','okayama','hiroshima','yamaguchi','fukuoka','saga','nagasaki','kumamoto','oita','miyazaki','kagoshima','naha','kanazawa','toyama','nagano','niigata','yamagata','sendai','morioka','aomori','hakodate','sapporo','asahikawa','fukushima','utsunomiya','yokohama','tokyo'];
  for (const city of required) assert.ok(progression.mandatory.includes(city), city);
});

test('each stage offers 2–3 connected branches that rejoin its mandatory destination', () => {
  progression.chapters.forEach((stage,index) => {
    if (index) assert.equal(progression.chapters[index-1].to, stage.from, stage.id);
    assert.ok(stage.branches.length >= 2 && stage.branches.length <= 3, stage.id);
    const futureGates = new Set(progression.chapters.slice(index+1).map(c => c.to));
    for (const branch of stage.branches) {
      assert.equal(branch.stops[0], stage.from, branch.id);
      assert.equal(branch.stops.at(-1), stage.to, branch.id);
      assert.equal(branch.routeIds.length, branch.stops.length-1, branch.id);
      assert.ok(!branch.stops.slice(1,-1).some(s => futureGates.has(s)), `branch ${branch.id} reaches a future gate prematurely`);
      branch.routeIds.forEach((id,i) => {
        const edge=edges.get(id);
        assert.ok(edge, id);
        assert.equal(edge.from, branch.stops[i], id);
        assert.equal(edge.to, branch.stops[i+1], id);
      });
    }
  });
});

test('all possible branch choices preserve the mandatory order', () => {
  // Rejoining branches make this induction cover every itinerary without exponential enumeration.
  let position=progression.start;
  const completed=[];
  for(const stage of progression.chapters) {
    assert.equal(position,stage.from);
    for(const branch of stage.branches) assert.equal(branch.stops.at(-1),stage.to);
    completed.push(stage.to);
    position=stage.to;
  }
  assert.equal(position, progression.goal);
  assert.deepEqual(completed, progression.mandatory.slice(1));
});

test('Nagoya to Kyoto includes the three requested geographic alternatives', () => {
  const stage=progression.chapters[0];
  const [a,b,c]=stage.branches;
  for(const id of ['maibara','hikone','otsu']) assert.ok(a.stops.includes(id));
  for(const id of ['yokkaichi','tsu','ise','kameyama','iga']) assert.ok(b.stops.includes(id));
  for(const id of ['gifu','tsuruga','fukui','obama']) assert.ok(c.stops.includes(id));
});

test('coastal rail routes follow the land around major bays instead of cutting across open water', () => {
  const geography=JSON.parse(readFileSync(new URL('../public/data/japan.geojson', import.meta.url)));
  const rings=geography.features.flatMap(f => f.geometry.type==='MultiPolygon' ? f.geometry.coordinates.map(p=>p[0]) : [f.geometry.coordinates[0]]).map(ring=>({
    ring, minX:Math.min(...ring.map(p=>p[0])),maxX:Math.max(...ring.map(p=>p[0])),minY:Math.min(...ring.map(p=>p[1])),maxY:Math.max(...ring.map(p=>p[1]))
  }));
  function onLand(x,y) {
    return rings.some(({ring,minX,maxX,minY,maxY})=>{
      if(x<minX || x>maxX || y<minY || y>maxY) return false;
      let inside=false;
      for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
        const [xi,yi]=ring[i], [xj,yj]=ring[j];
        if((yi>y)!==(yj>y) && x<(xj-xi)*(y-yi)/(yj-yi)+xi) inside=!inside;
      }
      return inside;
    });
  }
  // The source coastline is generalized: allow small shore/harbour rounding, but reject the long sea shortcuts
  // that a two-point segment would create. Known bridges, tunnels, ships and aircraft are checked separately.
  const coastalPairs=[['itoigawa','niigata'],['niigata','tsuruoka'],['imabari','takamatsu'],['hakodate','oshambambe'],['oshambambe','higashimuroran'],['higashimuroran','tomakomai'],['hiroshima','iwakuni'],['wakayama','osaka'],['tokyo','chiba'],['tsu','ise']];
  for(const [from,to] of coastalPairs) {
    const route=routes.find(r=>r.from===from && r.to===to);
    assert.ok(route,`${from}→${to}`);
    let total=0,sea=0;
    for(let i=0;i<route.coordinates.length-1;i++) {
      const a=route.coordinates[i],b=route.coordinates[i+1];
      const steps=Math.max(2,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/0.02));
      for(let k=1;k<steps;k++) {
        total++;
        if(!onLand(a[0]+(b[0]-a[0])*k/steps,a[1]+(b[1]-a[1])*k/steps)) sea++;
      }
    }
    assert.ok(sea/total <= 0.15,`${from}→${to}: ${sea}/${total} samples lie offshore`);
  }
  // The Kii Peninsula excursion follows the coastal railway through these intermediate cities.
  for(const [from,to] of [['nara','wakayama'],['wakayama','gobo'],['gobo','kiitanabe'],['kiitanabe','kushimoto'],['kushimoto','shingu']]) {
    assert.ok(routes.some(r=>r.from===from && r.to===to && ['rail','express'].includes(r.mode)));
  }
  assert.ok(!routes.some(r=>r.from==='nara' && r.to==='shingu'), 'avoid a fictional railway through the middle of the Kii mountains');
});
