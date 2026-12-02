import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import japanRaw from '../../public/data/japan.geojson?raw';
import { project } from './projection';

type Coord = [number, number];
type Polygon = Coord[][];
const polygons = (JSON.parse(japanRaw).features[0].geometry.coordinates as Polygon[]);
const lakes: Coord[][] = [
  [[136.15,35.46],[136.26,35.43],[136.27,35.32],[136.20,35.20],[136.07,35.08],[135.89,35.02],[135.87,35.12],[136.01,35.26],[136.04,35.39]],
  [[140.13,36.14],[140.33,36.11],[140.45,36.03],[140.37,35.93],[140.21,35.97]],
  [[144.25,43.65],[144.40,43.65],[144.43,43.58],[144.30,43.54],[144.23,43.60]],
  [[140.76,37.47],[140.84,37.49],[140.89,37.41],[140.84,37.34],[140.77,37.38]],
  [[132.93,35.47],[133.05,35.48],[133.10,35.43],[132.96,35.40]],
];
const bounds = polygons.map(p => {
  const ring = p[0];
  return [Math.min(...ring.map(c => c[0])), Math.min(...ring.map(c => c[1])), Math.max(...ring.map(c => c[0])), Math.max(...ring.map(c => c[1]))];
});
function insideRing(lon: number, lat: number, ring: Coord[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if (((a[1] > lat) !== (b[1] > lat)) && lon < (b[0] - a[0]) * (lat - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
export function isJapanLand(lon: number, lat: number) {
  if (lakes.some(ring => insideRing(lon,lat,ring))) return false;
  return polygons.some((p, i) => {
    const b = bounds[i];
    return lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3] && insideRing(lon, lat, p[0]) && !p.slice(1).some(r => insideRing(lon, lat, r));
  });
}
function shapeFrom(polygon: Polygon) {
  const toVectors = (ring: Coord[]) => ring.map(([lon, lat]) => { const p = project(lon, lat); return new THREE.Vector2(p.x, -p.z); });
  const shape = new THREE.Shape(toVectors(polygon[0]));
  polygon.slice(1).forEach(r => shape.holes.push(new THREE.Path(toVectors(r))));
  return shape;
}
const material = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: .95, ...extra });
function addMerged(group: THREE.Group, geometries: THREE.BufferGeometry[], mats: THREE.Material | THREE.Material[]) {
  if (!geometries.length) return;
  // Bake coast/top colors into vertices, then remove per-island material groups.
  // Keeping those groups after merging would still submit ~218 coastline draws.
  const prepared = geometries.map(source => {
    const geo = source.index ? source.toNonIndexed() : source;
    if (Array.isArray(mats)) {
      const colors = new Float32Array(geo.getAttribute('position').count * 3);
      for (const range of geo.groups) {
        const color = (mats[range.materialIndex ?? 0] as THREE.MeshStandardMaterial).color;
        for (let i = range.start; i < range.start + range.count; i++) {
          colors[i * 3] = color.r; colors[i * 3 + 1] = color.g; colors[i * 3 + 2] = color.b;
        }
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    }
    geo.clearGroups();
    return geo;
  });
  const merged = mergeGeometries(prepared, false)!;
  merged.clearGroups();
  const surface = Array.isArray(mats) ? material('#ffffff', { vertexColors: true }) : mats;
  const mesh = new THREE.Mesh(merged, surface);
  mesh.receiveShadow = !surface.transparent;
  mesh.castShadow = !surface.transparent;
  mesh.name = 'Raised Japanese coastline';
  group.add(mesh);
  prepared.forEach(g => g.dispose());
  geometries.forEach(g => { if (!prepared.includes(g)) g.dispose(); });
}
// Real mountain belts simplified to miniature ridges. These are artistic, not a DEM.
const ridges: { path: Coord[]; width: number; height: number }[] = [
  { path: [[142.8,45.1],[142.5,44.2],[142.9,43.5],[143,42.7],[143.2,42.1]], width:.27, height:2.3 },
  { path: [[140.2,42.2],[140.7,42.9],[141.3,43.4]], width:.2, height:1.3 },
  { path: [[140.85,40.7],[140.8,39.9],[140.9,39.2],[140.6,38.6],[140.3,37.9],[139.9,37.3]], width:.2, height:1.8 },
  { path: [[141.6,40.2],[141.4,39.5],[141.3,39]], width:.16, height:1.2 },
  { path: [[138.9,37.1],[138.3,36.7],[137.7,36.4],[137.5,35.9],[137.8,35.5]], width:.28, height:2.7 },
  { path: [[138.6,36.6],[138.4,36.1],[138.5,35.6]], width:.17, height:1.7 },
  { path: [[136.7,35.9],[136.3,35.5],[135.8,35.3],[135,35.2],[134.3,35.3],[133.6,35.1],[132.6,34.7],[131.7,34.3]], width:.2, height:1.4 },
  { path: [[135.7,34.2],[135.8,33.8],[135.5,33.6]], width:.2, height:1.4 },
  { path: [[134.1,33.9],[133.5,33.8],[132.9,33.7]], width:.22, height:1.7 },
  { path: [[130.8,33.4],[131.1,33.1],[131.1,32.7],[131.1,32.2],[130.9,31.8]], width:.24, height:1.9 },
];
function segmentDistance(lon: number, lat: number, a: Coord, b: Coord) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((lon-a[0])*dx + (lat-a[1])*dy)/(dx*dx+dy*dy)));
  return Math.hypot(lon-a[0]-t*dx, lat-a[1]-t*dy);
}
function elevation(lon: number, lat: number) {
  let h = 0;
  ridges.forEach(r => {
    let d = Infinity;
    for (let i=1; i<r.path.length; i++) d = Math.min(d, segmentDistance(lon,lat,r.path[i-1],r.path[i]));
    h = Math.max(h, Math.exp(-d*d/(r.width*r.width))*r.height);
  });
  return h;
}
function random(seed: number) { const v = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
function waterPolygon(group: THREE.Group, coords: Coord[], color = '#68bed0') {
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shapeFrom([coords])), material(color));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = .625;
  group.add(mesh);
}
function river(group: THREE.Group, path: Coord[]) {
  const vertices: number[] = [];
  for (let i=1; i<path.length; i++) {
    const a = project(...path[i-1]), b = project(...path[i]);
    const dx=b.x-a.x, dz=b.z-a.z, len=Math.hypot(dx,dz), w=.035;
    const nx=-dz/len*w, nz=dx/len*w;
    vertices.push(a.x+nx,.64,a.z+nz,a.x-nx,.64,a.z-nz,b.x+nx,.64,b.z+nz,b.x+nx,.64,b.z+nz,a.x-nx,.64,a.z-nz,b.x-nx,.64,b.z-nz);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.computeVertexNormals();
  group.add(new THREE.Mesh(geometry,material('#75c9d4',{side:THREE.DoubleSide})));
}

/** All geography is bundled. No paid services or runtime map tiles. */
export function createTerrain(quality: 'low' | 'high' = 'high') {
  const group = new THREE.Group();
  group.name = 'Japan miniature terrain';
  const mainland: THREE.BufferGeometry[] = [], northern: THREE.BufferGeometry[] = [], southern: THREE.BufferGeometry[] = [];
  const shoreGeometries: THREE.BufferGeometry[] = [];
  polygons.forEach(p => {
    const shape = shapeFrom(p);
    const geo = new THREE.ExtrudeGeometry(shape, { depth:.8, bevelEnabled:false, curveSegments:1 });
    geo.rotateX(-Math.PI/2).translate(0,-.2,0);
    const latitude = p[0].reduce((n,c)=>n+c[1],0)/p[0].length;
    (latitude>41.4 ? northern : latitude<30 ? southern : mainland).push(geo);
    const shore = new THREE.ShapeGeometry(shape);
    shore.rotateX(-Math.PI/2).translate(0,-.24,0);
    shore.computeBoundingBox();
    const center = shore.boundingBox!.getCenter(new THREE.Vector3());
    shore.translate(-center.x,0,-center.z).scale(1.025,1,1.025).translate(center.x,0,center.z);
    shoreGeometries.push(shore);
  });
  const cliff = material('#c2ac76');
  addMerged(group, mainland, [material('#b9ce87'), cliff]);
  addMerged(group, northern, [material('#b4cf9c'), cliff]);
  addMerged(group, southern, [material('#9dcf8f'), cliff]);
  addMerged(group, shoreGeometries, material('#5bbdc2', { transparent:true, opacity:.42, depthWrite:false }));
  // Faceted ridge silhouettes, with continuous height variations and snow above the tree line.
  const mountainPoints: {lon:number;lat:number;h:number}[] = [];
  const treePoints: {lon:number;lat:number;h:number}[] = [];
  const step=quality==='low'?.18:.13;
  let seed=0;
  for(let lat=24;lat<45.5;lat+=step) for(let lon=122.9;lon<145.8;lon+=step) {
    seed++;
    const x=lon+(random(seed)-.5)*step*.55, z=lat+(random(seed+1)-.5)*step*.55;
    if(!isJapanLand(x,z)) continue;
    const h=elevation(x,z);
    if(h>.4 && random(seed+8)>.12) mountainPoints.push({lon:x,lat:z,h:h*(.65+random(seed+2)*.45)});
    if(random(seed+6)>.52 && h<1.45) treePoints.push({lon:x,lat:z,h:Math.min(h*.08,.1)});
  }
  const cone = new THREE.ConeGeometry(1,1,5);
  const hills = new THREE.InstancedMesh(cone, material('#6a9a73',{flatShading:true}), mountainPoints.length);
  const snowPoints = mountainPoints.filter(p=>p.h>1.8);
  const snow = new THREE.InstancedMesh(new THREE.ConeGeometry(1,1,5),material('#f2f1da',{flatShading:true}),snowPoints.length);
  const transform=new THREE.Object3D(), color = new THREE.Color();
  mountainPoints.forEach((p,i)=>{
    const pos=project(p.lon,p.lat); const width=.45+p.h*.32;
    transform.position.set(pos.x,.6+p.h*.5,pos.z); transform.scale.set(width,p.h,width*.75); transform.rotation.y=random(i)*Math.PI;transform.updateMatrix();hills.setMatrixAt(i,transform.matrix);
    color.set(p.h>1.8?'#809b80':p.h>1?'#6e9e73':'#8aac76').multiplyScalar(.9+random(i+7)*.16); hills.setColorAt(i,color);
  });
  snowPoints.forEach((p,i)=>{
    const pos=project(p.lon,p.lat); const cap=.22*p.h;
    transform.position.set(pos.x,.6+p.h-cap*.5+.008,pos.z);transform.scale.set((.45+p.h*.32)*.22,cap,(.45+p.h*.32)*.75*.22);transform.rotation.y=random(mountainPoints.indexOf(p))*Math.PI;transform.updateMatrix();snow.setMatrixAt(i,transform.matrix);
  });
  hills.castShadow=true;hills.receiveShadow=true; hills.name='Japanese mountain ranges';snow.castShadow=true;
  group.add(hills,snow);
  const temperatePoints = treePoints.filter(p => p.lat >= 30);
  const tropicalPoints = treePoints.filter(p => p.lat < 30);
  const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(.14,.5,5),material('#467f64',{flatShading:true}),temperatePoints.length);
  temperatePoints.forEach((p,i)=>{
    const pos=project(p.lon,p.lat); const s=.6+random(i)*.8;
    transform.position.set(pos.x,.85+p.h,pos.z);transform.scale.set(s,s,s);transform.rotation.y=random(i+3)*6;transform.updateMatrix();trees.setMatrixAt(i,transform.matrix);
    color.set(p.lat>41?'#497c61':p.lat<31?'#267a60':'#548e67');trees.setColorAt(i,color);
  });
  trees.castShadow=true;trees.name='Instanced regional forests';group.add(trees);
  const subtropicalTrees = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.22,0),material('#3d8b64',{flatShading:true}),tropicalPoints.length);
  tropicalPoints.forEach((p,i)=>{
    const pos=project(p.lon,p.lat);const s=.7+random(i)*.6;
    transform.position.set(pos.x,.82+p.h,pos.z);transform.scale.set(s,s*1.2,s);transform.rotation.y=random(i)*6;transform.updateMatrix();subtropicalTrees.setMatrixAt(i,transform.matrix);
  });
  subtropicalTrees.castShadow=true;subtropicalTrees.name='Ryukyu and Ogasawara broadleaf woods';group.add(subtropicalTrees);
  // Muted rice-field mosaics in actual plains; hill regions retain forest and rock.
  const fields: {lon:number;lat:number}[] = [];
  const plains: {center:Coord;radius:number}[] = [
    {center:[141.8,43.2],radius:.5},{center:[139.15,37.8],radius:.25},
    {center:[139.65,36.02],radius:.5},{center:[136.8,35.18],radius:.22},
    {center:[133.95,34.68],radius:.18},{center:[130.55,33.2],radius:.2},
  ];
  plains.forEach(({center,radius},r) => {
    for(let x=-radius;x<=radius;x+=.075) for(let z=-radius;z<=radius;z+=.075) {
      const lon=center[0]+x,lat=center[1]+z;
      if(Math.hypot(x,z)<radius && isJapanLand(lon,lat) && elevation(lon,lat)<.25 && random(r*600+x*110+z*67)>.25) fields.push({lon,lat});
    }
  });
  const farms = new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),material('#c1cf7d',{side:THREE.DoubleSide}),fields.length);
  fields.forEach((p,i)=>{
    const pos=project(p.lon,p.lat);transform.position.set(pos.x,.633,pos.z);transform.rotation.set(-Math.PI/2,0,.08);transform.scale.set(.35,.45,1);transform.updateMatrix();farms.setMatrixAt(i,transform.matrix);
    color.set(['#b6c67d','#cfcc91','#9dbe7c','#c5d49a'][i%4]);farms.setColorAt(i,color);
  });
  farms.name='Lowland agricultural mosaics';group.add(farms);
  // Recognizable large lakes. Coastline source does not contain inland waters.
  lakes.forEach(coords => waterPolygon(group, coords));
  // Ishikari, Shinano, Tone, Kiso, Yodo, Yoshino, Chikugo: simplified surface waterways.
  [[[142.2,43.8],[141.8,43.7],[141.7,43.35],[141.38,43.2]],[[138.6,36.7],[138.8,37.1],[138.9,37.4],[139.05,37.93]],[[139.2,36.6],[139.6,36.2],[140.2,35.9],[140.86,35.74]],[[137.1,35.7],[136.9,35.4],[136.72,35.1],[136.72,35.02]],[[135.87,35.02],[135.75,34.87],[135.57,34.75],[135.43,34.67]],[[133.6,33.8],[133.9,34.05],[134.55,34.07]],[[130.9,33.35],[130.6,33.3],[130.34,33.15]]].forEach(p=>river(group,p as Coord[]));
  return group;
}
