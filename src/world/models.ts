import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Original low-poly miniatures, authored for Momo. No external model assets. */
const palette = {
  ivory: '#fff5d9', stone: '#b5b7a5', dark: '#31483e', teal: '#31756c',
  wood: '#8b5134', red: '#d95638', gold: '#e9bf58', glass: '#77b8c6',
  green: '#74a460', blue: '#57869d', roof: '#4b6863', white: '#fffdfa',
};
const materials = new Map<string, THREE.MeshStandardMaterial>();
const cube = new THREE.BoxGeometry(1, 1, 1);
const sphere = new THREE.IcosahedronGeometry(1, 0);
const cylinders = new Map<string, THREE.CylinderGeometry>();
const cones = new Map<number, THREE.ConeGeometry>();

function material(color: string, roughness = 0.85) {
  const key = `${color}-${roughness}`;
  let result = materials.get(key);
  if (!result) {
    result = new THREE.MeshStandardMaterial({ color, roughness, flatShading: true });
    materials.set(key, result);
  }
  return result;
}

function part(
  parent: THREE.Object3D, geometry: THREE.BufferGeometry, color: string,
  x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1,
) {
  const mesh = new THREE.Mesh(geometry, material(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function box(parent: THREE.Object3D, color: string, w: number, h: number, d: number, x = 0, y = h / 2, z = 0) {
  return part(parent, cube, color, x, y, z, w, h, d);
}

function cylinder(parent: THREE.Object3D, color: string, bottom: number, top: number, h: number, x = 0, y = h / 2, z = 0, sides = 8) {
  const key = `${bottom}-${top}-${h}-${sides}`;
  let geometry = cylinders.get(key);
  if (!geometry) {
    geometry = new THREE.CylinderGeometry(top, bottom, h, sides);
    cylinders.set(key, geometry);
  }
  return part(parent, geometry, color, x, y, z);
}

function cone(parent: THREE.Object3D, color: string, r: number, h: number, x = 0, y = h / 2, z = 0, sides = 8) {
  let geometry = cones.get(sides);
  if (!geometry) {
    geometry = new THREE.ConeGeometry(1, 1, sides);
    cones.set(sides, geometry);
  }
  return part(parent, geometry, color, x, y, z, r, h, r);
}

function beam(parent: THREE.Object3D, color: string, a: THREE.Vector3, b: THREE.Vector3, width: number) {
  const mesh = box(parent, color, width, a.distanceTo(b), width);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return mesh;
}

// A broad ridge and flared eaves give Japanese roofs a distinct silhouette.
const roofGeometry = (() => {
  const points = [
    [-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5],
    [-0.34, 1, 0], [0.34, 1, 0],
  ];
  const faces = [0, 1, 5, 0, 5, 4, 3, 4, 5, 3, 5, 2, 0, 4, 3, 1, 2, 5, 0, 3, 2, 0, 2, 1];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(faces.flatMap(i => points[i]), 3));
  geometry.computeVertexNormals();
  return geometry;
})();

function roof(parent: THREE.Object3D, w: number, d: number, h: number, y: number, color = palette.roof, x = 0, z = 0) {
  const mesh = part(parent, roofGeometry, color, x, y, z, w, h, d);
  box(parent, color, w * 1.025, 0.045, d * 1.025, x, y, z);
  box(parent, color, w * 0.69, 0.055, 0.055, x, y + h, z);
  return mesh;
}

function windows(parent: THREE.Object3D, w: number, y: number, z: number, count = 3, color = palette.dark) {
  for (let i = 0; i < count; i++) {
    box(parent, color, 0.065, 0.12, 0.018, -w / 2 + w * (i + 1) / (count + 1), y, z);
  }
}

function tree(parent: THREE.Object3D, x: number, z: number, height = 0.65, color = palette.green, pine = false) {
  cylinder(parent, palette.wood, 0.035, 0.028, height * 0.48, x, height * 0.24, z, 5);
  if (pine) {
    cone(parent, color, height * 0.31, height * 0.7, x, height * 0.66, z, 6);
    cone(parent, color, height * 0.23, height * 0.6, x, height * 0.87, z, 6);
  } else {
    part(parent, sphere, color, x, height * 0.74, z, height * 0.32, height * 0.4, height * 0.3);
  }
}

function castle() {
  const group = new THREE.Group();
  cylinder(group, '#929f93', 0.9, 0.68, 0.38, 0, 0.19, 0, 4).rotation.y = Math.PI / 4;
  const levels = [
    { w: 1.25, d: 0.9, h: 0.46, y: 0.38 },
    { w: 0.95, d: 0.71, h: 0.4, y: 1.05 },
    { w: 0.66, d: 0.52, h: 0.34, y: 1.66 },
  ];
  for (const level of levels) {
    box(group, palette.ivory, level.w, level.h, level.d, 0, level.y + level.h / 2);
    windows(group, level.w, level.y + level.h * 0.56, level.d / 2 + 0.011, 4);
    roof(group, level.w * 1.27, level.d * 1.4, 0.3, level.y + level.h, palette.teal);
  }
  for (const x of [-0.24, 0.24]) {
    cone(group, palette.gold, 0.055, 0.17, x, 2.37, 0, 4);
  }
  tree(group, -0.86, 0.25, 0.48, '#c7d28f');
  tree(group, 0.84, 0.3, 0.55, '#e9b4a9');
  return group;
}

function temple() {
  const group = new THREE.Group();
  box(group, palette.stone, 1.65, 0.13, 1.1);
  box(group, palette.wood, 1.2, 0.56, 0.72, 0, 0.41);
  for (const x of [-0.5, -0.25, 0, 0.25, 0.5]) {
    cylinder(group, palette.red, 0.035, 0.035, 0.6, x, 0.43, 0.39, 6);
  }
  roof(group, 1.7, 1.2, 0.43, 0.73);
  const pagoda = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const s = 0.5 - i * 0.065;
    box(pagoda, palette.ivory, s * 0.7, 0.23, s * 0.7, 0, 0.15 + i * 0.31);
    roof(pagoda, s * 1.15, s * 1.15, 0.17, 0.25 + i * 0.31, palette.red);
  }
  cylinder(pagoda, palette.gold, 0.018, 0.018, 0.4, 0, 1.48, 0, 6);
  pagoda.position.set(1.02, 0, -0.2);
  group.add(pagoda);
  return group;
}

function torii() {
  const group = new THREE.Group();
  for (const x of [-0.61, 0.61]) {
    const post = cylinder(group, palette.red, 0.09, 0.07, 1.5, x, 0.75, 0);
    post.rotation.z = x * 0.055;
    cylinder(group, palette.dark, 0.095, 0.095, 0.15, x, 0.08, 0);
    cylinder(group, palette.red, 0.04, 0.04, 0.57, x, 0.28, 0.25, 6).rotation.x = Math.PI / 2;
  }
  box(group, palette.red, 1.65, 0.12, 0.16, 0, 1.18);
  box(group, palette.red, 1.94, 0.13, 0.22, 0, 1.53);
  box(group, palette.dark, 2.06, 0.09, 0.28, 0, 1.64);
  for (const x of [-0.94, 0.94]) {
    const end = box(group, palette.dark, 0.29, 0.09, 0.28, x, 1.67);
    end.rotation.z = x > 0 ? 0.13 : -0.13;
  }
  box(group, palette.gold, 0.15, 0.24, 0.025, 0, 1.39, 0.125);
  return group;
}

function tower() {
  const group = new THREE.Group();
  const tiers = [0, 0.8, 1.45, 1.95, 2.35];
  const widths = [0.55, 0.29, 0.17, 0.09, 0.025];
  for (let i = 0; i < tiers.length - 1; i++) {
    const color = i % 2 ? palette.white : palette.red;
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      beam(group, color, new THREE.Vector3(x * widths[i], tiers[i], z * widths[i]),
        new THREE.Vector3(x * widths[i + 1], tiers[i + 1], z * widths[i + 1]), 0.055 - i * 0.008);
    }
    for (const side of [-1, 1]) {
      beam(group, color, new THREE.Vector3(-widths[i], tiers[i], side * widths[i]),
        new THREE.Vector3(widths[i + 1], tiers[i + 1], side * widths[i + 1]), 0.022);
      beam(group, color, new THREE.Vector3(widths[i], tiers[i], side * widths[i]),
        new THREE.Vector3(-widths[i + 1], tiers[i + 1], side * widths[i + 1]), 0.022);
    }
  }
  box(group, palette.white, 0.7, 0.14, 0.7, 0, 0.93);
  box(group, palette.red, 0.75, 0.05, 0.75, 0, 1.03);
  box(group, palette.glass, 0.28, 0.13, 0.28, 0, 1.8);
  cylinder(group, palette.white, 0.023, 0.008, 0.55, 0, 2.57, 0, 6);
  return group;
}

function skytree() {
  const group = new THREE.Group();
  cylinder(group, '#ced9d2', 0.21, 0.085, 1.8, 0, 0.9, 0, 12);
  for (let i = 0; i < 5; i++) {
    cylinder(group, i % 2 ? palette.white : palette.blue, 0.29 - i * 0.012, 0.28 - i * 0.015, 0.065, 0, 1.75 + i * 0.06, 0, 12);
  }
  cylinder(group, palette.white, 0.08, 0.055, 0.54, 0, 2.2, 0, 10);
  cylinder(group, palette.blue, 0.17, 0.14, 0.14, 0, 2.39, 0, 12);
  cylinder(group, palette.white, 0.035, 0.008, 0.7, 0, 2.79, 0, 8);
  return group;
}

function factory() {
  const group = new THREE.Group();
  box(group, '#be7956', 1.7, 0.6, 0.9);
  for (const x of [-0.55, 0, 0.55]) roof(group, 0.57, 1.03, 0.26, 0.61, '#677f80', x);
  windows(group, 1.7, 0.32, 0.46, 6, '#b7d4cf');
  for (const x of [-0.62, -0.16]) {
    cylinder(group, '#b86e53', 0.105, 0.075, 1.38, x, 0.7, -0.6, 10);
    cylinder(group, '#e5c19c', 0.09, 0.09, 0.07, x, 1.41, -0.6, 10);
  }
  cylinder(group, '#c4d3cd', 0.28, 0.28, 0.55, 0.95, 0.28, 0.1, 12);
  return group;
}

function church() {
  const group = new THREE.Group();
  box(group, '#e7c29d', 1.15, 0.67, 1.1);
  roof(group, 1.26, 1.2, 0.5, 0.67, '#8b5e51');
  box(group, palette.ivory, 0.37, 1.32, 0.42, 0, 0.66, 0.65);
  cone(group, palette.roof, 0.31, 0.48, 0, 1.55, 0.65, 4).rotation.y = Math.PI / 4;
  box(group, palette.gold, 0.035, 0.31, 0.035, 0, 1.94, 0.65);
  box(group, palette.gold, 0.18, 0.035, 0.035, 0, 1.98, 0.65);
  box(group, palette.wood, 0.17, 0.32, 0.025, 0, 0.17, 0.875);
  for (const x of [-0.39, 0.39]) box(group, palette.blue, 0.12, 0.26, 0.02, x, 0.43, 0.56);
  return group;
}

function mountain() {
  const group = new THREE.Group();
  cone(group, '#78988d', 1.45, 2.08, 0, 1.04, 0, 14);
  cone(group, '#eff2df', 0.48, 0.69, 0, 1.74, 0, 14);
  cylinder(group, '#b2b5a2', 0.13, 0.15, 0.06, 0, 2.07, 0, 10);
  for (const x of [-0.9, -0.55, 0.6, 1]) tree(group, x, 0.6, 0.35, '#4c7961', true);
  return group;
}

function village() {
  const group = new THREE.Group();
  for (const [x, z, turn] of [[-0.55, 0.27, -0.12], [0.53, 0.2, 0.12], [0, -0.62, 0]] as const) {
    const house = new THREE.Group();
    box(house, '#d8bd88', 0.56, 0.4, 0.64);
    roof(house, 0.76, 0.79, 0.76, 0.4, '#93835a');
    box(house, palette.wood, 0.09, 0.2, 0.02, 0, 0.1, 0.33);
    windows(house, 0.55, 0.29, 0.33, 2);
    house.position.set(x, 0, z);
    house.rotation.y = turn;
    group.add(house);
  }
  tree(group, -1, -0.48, 0.9, '#4d8064', true);
  tree(group, 0.95, -0.55, 0.7, '#6c965c', true);
  return group;
}

function dome() {
  const group = new THREE.Group();
  const brick = '#b3a18b';
  box(group, '#b2b8a4', 1.6, 0.05, 1.2);
  box(group, brick, 1.2, 0.48, 0.7, 0, 0.27);
  box(group, '#c4b29b', 0.47, 0.92, 0.5, 0, 0.48);
  for (const x of [-0.4, -0.19, 0.19, 0.4]) box(group, '#565b51', 0.08, 0.17, 0.023, x, 0.33, 0.365);
  windows(group, 0.46, 0.78, 0.263, 2);
  // The exposed dome is represented as a restrained structural outline.
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 6;
    const points: THREE.Vector3[] = [];
    for (let j = 0; j <= 12; j++) {
      const theta = j * Math.PI / 12;
      points.push(new THREE.Vector3(Math.cos(theta) * Math.cos(angle) * 0.28,
        0.97 + Math.sin(theta) * 0.3, Math.cos(theta) * Math.sin(angle) * 0.28));
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    group.add(new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: '#50685f' })));
  }
  return group;
}

function museum() {
  const group = new THREE.Group();
  const body = part(group, sphere, '#c6d0c4', 0, 0.48, 0, 1.05, 0.65, 0.8);
  body.rotation.z = -0.08;
  box(group, '#7f9e9a', 1.75, 0.15, 0.55, 0, 0.12, 0.55);
  box(group, '#a6c5bf', 1.4, 0.18, 0.025, 0, 0.26, 0.84);
  // Small abstract dinosaur silhouette, part of the original museum miniature.
  const dinosaur = new THREE.Group();
  part(dinosaur, sphere, '#b59763', 0, 0.3, 0, 0.28, 0.14, 0.1);
  beam(dinosaur, '#b59763', new THREE.Vector3(0.13, 0.32, 0), new THREE.Vector3(0.29, 0.55, 0), 0.065);
  part(dinosaur, sphere, '#b59763', 0.34, 0.57, 0, 0.12, 0.065, 0.065);
  for (const x of [-0.1, 0.1]) box(dinosaur, '#b59763', 0.045, 0.26, 0.045, x, 0.13);
  beam(dinosaur, '#b59763', new THREE.Vector3(-0.15, 0.3, 0), new THREE.Vector3(-0.44, 0.37, 0), 0.045);
  dinosaur.position.set(0, 0.25, 0.95);
  group.add(dinosaur);
  return group;
}

function tomb() {
  const group = new THREE.Group();
  cylinder(group, '#599177', 0.82, 0.82, 0.06, 0, 0.03, -0.25, 20);
  box(group, '#599177', 0.85, 0.06, 1, 0, 0.03, 0.46);
  cylinder(group, '#82a966', 0.6, 0.47, 0.35, 0, 0.22, -0.25, 16);
  box(group, '#82a966', 0.66, 0.28, 0.93, 0, 0.18, 0.43);
  tree(group, -0.28, -0.3, 0.35);
  tree(group, 0.2, -0.4, 0.39);
  return group;
}

function mine() {
  const group = new THREE.Group();
  part(group, sphere, '#9a9a7c', 0, 0.47, -0.1, 0.96, 0.67, 0.65);
  box(group, palette.wood, 0.66, 0.65, 0.18, 0, 0.32, 0.49);
  box(group, '#303b33', 0.4, 0.48, 0.19, 0, 0.24, 0.51);
  for (const x of [-0.14, 0.14]) box(group, '#b9bba5', 0.035, 0.025, 0.85, x, 0.03, 0.85);
  box(group, '#725c47', 0.26, 0.17, 0.3, 0, 0.14, 0.9);
  for (const x of [-0.16, 0.16]) for (const z of [0.81, 1]) cylinder(group, '#4c5147', 0.045, 0.045, 0.03, x, 0.07, z, 6).rotation.z = Math.PI / 2;
  return group;
}

function clock() {
  const group = new THREE.Group();
  box(group, palette.ivory, 1.3, 0.7, 0.75);
  roof(group, 1.45, 0.9, 0.4, 0.71, palette.red);
  box(group, palette.ivory, 0.46, 0.83, 0.45, 0, 1.12);
  cone(group, palette.red, 0.4, 0.42, 0, 1.73, 0, 4).rotation.y = Math.PI / 4;
  const face = cylinder(group, palette.white, 0.14, 0.14, 0.018, 0, 1.27, 0.236, 16);
  face.rotation.x = Math.PI / 2;
  box(group, palette.dark, 0.018, 0.1, 0.025, 0, 1.3, 0.251);
  box(group, palette.dark, 0.09, 0.018, 0.025, 0.036, 1.27, 0.253);
  windows(group, 1.2, 0.42, 0.39, 4);
  return group;
}

function onsen() {
  const group = new THREE.Group();
  box(group, palette.wood, 1.5, 0.47, 0.87);
  roof(group, 1.8, 1.15, 0.34, 0.48);
  box(group, palette.ivory, 0.92, 0.34, 0.62, 0, 0.98);
  roof(group, 1.2, 0.88, 0.32, 1.15);
  roof(group, 0.6, 0.53, 0.24, 1.58, palette.red);
  box(group, palette.wood, 0.32, 0.28, 0.32, 0, 1.45);
  windows(group, 1.45, 0.29, 0.45, 5, '#e9c083');
  return group;
}

function forest(island = false) {
  const group = new THREE.Group();
  if (island) {
    cylinder(group, '#e5cf99', 1.13, 0.94, 0.16, 0, 0.08, 0, 10);
    part(group, sphere, '#77a86b', 0, 0.2, 0, 0.84, 0.24, 0.73);
  }
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.399;
    const r = Math.sqrt(i / 9) * 0.83;
    tree(group, Math.cos(angle) * r, Math.sin(angle) * r, 0.6 + (i % 3) * 0.18,
      ['#4f8863', '#6b9a62', '#8cac65'][i % 3], !island);
  }
  return group;
}

/** Bake each immutable miniature by material, keeping draw calls low on phones. */
function bake(group: THREE.Group) {
  group.updateMatrixWorld(true);
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const meshes: THREE.Mesh[] = [];
  group.traverse(object => {
    if (!(object instanceof THREE.Mesh) || Array.isArray(object.material)) return;
    const geometry = object.geometry.clone();
    geometry.applyMatrix4(object.matrixWorld);
    // The original roof is non-indexed; use the same layout for all primitives.
    const source = geometry.index ? geometry.toNonIndexed() : geometry;
    source.deleteAttribute('uv');
    if (source !== geometry) geometry.dispose();
    const list = buckets.get(object.material) ?? [];
    list.push(source);
    buckets.set(object.material, list);
    meshes.push(object);
  });
  for (const mesh of meshes) mesh.removeFromParent();
  for (const [surface, geometries] of buckets) {
    const combined = mergeGeometries(geometries, false);
    for (const geometry of geometries) geometry.dispose();
    if (!combined) continue;
    const mesh = new THREE.Mesh(combined, surface);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

/** Models share immutable primitive geometry and pooled standard materials. */
export function createLandmark(kind: string): THREE.Group {
  const factories: Record<string, () => THREE.Group> = {
    castle, temple, torii, tower, skytree, factory, church, mountain, village,
    dome, museum, tomb, mine, clock, onsen,
    forest: () => forest(), island: () => forest(true),
    city: () => createCityStyle('default', 0),
  };
  const group = (factories[kind] ?? temple)();
  group.name = `landmark-${kind}`;
  return bake(group);
}

function random(seed: number) {
  let value = (seed + 1) >>> 0;
  return () => {
    value = Math.imul(value ^ (value >>> 15), 1 | value);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Small district compositions vary by city; root places the separate major landmarks. */
export function createCityStyle(id: string, seed: number): THREE.Group {
  const group = new THREE.Group();
  group.name = `city-${id}`;
  const rng = random(seed);
  const historic = ['kyoto', 'kanazawa', 'nara'].includes(id);
  const port = ['kobe', 'nagasaki', 'hiroshima', 'kagoshima', 'hakodate'].includes(id);
  const north = ['sapporo', 'sendai', 'aomori', 'asahikawa'].includes(id);
  const tropical = ['naha', 'okinawa'].includes(id);
  const dense = ['tokyo', 'osaka', 'nagoya', 'fukuoka', 'yokohama'].includes(id);
  const rows = dense ? 3 : 2;
  for (let row = 0; row < rows; row++) for (let column = 0; column < 3; column++) {
    const x = (column - 1) * 0.55 + (rng() - 0.5) * 0.1;
    const z = (row - (rows - 1) / 2) * 0.6;
    const h = historic || tropical ? 0.24 + rng() * 0.18 : 0.35 + rng() * (dense ? 1.15 : 0.5);
    const color = historic ? ['#d4bc91', '#b89874', '#e1cdac'][column]
      : tropical ? ['#f1d9ae', '#f4e4b7', '#c1d9cb'][column]
        : ['#e9dfc2', '#acc3ba', '#cad5c9', '#b3bac4'][Math.floor(rng() * 4)];
    box(group, color, 0.38, h, 0.39, x, h / 2, z);
    if (historic || tropical || north) roof(group, 0.47, 0.48, 0.18, h, tropical ? '#b96749' : north ? '#526d75' : palette.roof, x, z);
    else box(group, '#8daba8', 0.3, 0.05, 0.31, x, h + 0.025, z);
    for (let floor = 0; floor < Math.min(4, Math.floor(h / 0.2)); floor++) {
      for (const dx of [-0.09, 0.09]) box(group, '#719b9e', 0.06, 0.07, 0.012, x + dx, 0.17 + floor * 0.2, z + 0.201);
    }
  }
  if (port) {
    box(group, '#bdc2ab', 2.05, 0.08, 0.32, 0, 0.04, 1.02);
    for (const x of [-0.62, 0.4]) {
      box(group, '#d6a34e', 0.04, 0.8, 0.04, x, 0.4, 1.03);
      box(group, '#d6a34e', 0.5, 0.035, 0.035, x + 0.15, 0.81, 1.03);
    }
    for (let i = 0; i < 3; i++) box(group, ['#b6684b', '#7c9fa2', '#bda76b'][i], 0.3, 0.15, 0.2, -0.45 + i * 0.4, 0.16, 0.93);
  }
  if (id === 'nagoya' || id === 'kumamoto') {
    const industry = factory();
    industry.scale.setScalar(0.33);
    industry.position.set(0.9, 0, 0.6);
    group.add(industry);
  }
  if (id === 'tokyo') {
    box(group, '#8eb1b9', 0.32, 1.86, 0.32, 0.97, 0.93, -0.35);
    cylinder(group, '#dce5da', 0.013, 0.009, 0.32, 0.97, 2.02, -0.35, 5);
  }
  if (id === 'osaka') {
    for (let i = 0; i < 3; i++) box(group, ['#edaf5b', '#dd7852', '#75a3b1'][i], 0.15, 0.45, 0.035, -0.55 + i * 0.55, 0.62, 0.53);
  }
  tree(group, -1.02, -0.3, 0.55, tropical ? '#66a87a' : '#8caf75', north);
  tree(group, 0.9, 0.25, 0.48, '#7b9e66', north);
  return bake(group);
}

export function createVehicle(mode: string): THREE.Group {
  const group = new THREE.Group();
  group.name = `vehicle-${mode}`;
  if (mode === 'air') {
    cylinder(group, palette.white, 0.1, 0.035, 0.95, 0, 0.15, 0, 8).rotation.x = Math.PI / 2;
    const wing = box(group, '#e1ebdf', 1, 0.035, 0.25, 0, 0.15, -0.05);
    wing.rotation.y = -0.12;
    box(group, palette.red, 0.37, 0.03, 0.13, 0, 0.2, -0.34);
    box(group, palette.red, 0.035, 0.24, 0.18, 0, 0.28, -0.34);
    return bake(group);
  }
  if (mode === 'ferry') {
    cylinder(group, '#36596c', 0.23, 0.29, 0.22, 0, 0.11, 0, 6).scale.set(1, 1, 2.2);
    box(group, palette.white, 0.37, 0.17, 0.6, 0, 0.28);
    box(group, '#8db4bc', 0.27, 0.12, 0.25, 0, 0.43, 0.12);
    cylinder(group, palette.red, 0.055, 0.055, 0.15, 0, 0.5, -0.16, 8);
    return bake(group);
  }
  if (mode === 'walk') {
    part(group, sphere, '#f1bc88', 0, 0.56, 0, 0.09, 0.1, 0.09);
    box(group, '#d99045', 0.16, 0.25, 0.13, 0, 0.34);
    for (const x of [-0.055, 0.055]) {
      const leg = box(group, '#425e69', 0.055, 0.23, 0.065, x, 0.13, x * 0.5);
      leg.rotation.x = x * 6;
    }
    box(group, '#698d75', 0.12, 0.21, 0.1, 0, 0.37, -0.1);
    return bake(group);
  }
  if (mode === 'ropeway') {
    box(group, palette.red, 0.37, 0.28, 0.33, 0, 0.19);
    box(group, '#b8dae0', 0.33, 0.13, 0.34, 0, 0.26);
    box(group, palette.dark, 0.035, 0.32, 0.035, 0, 0.51);
    box(group, palette.dark, 0.28, 0.035, 0.035, 0, 0.67);
    return bake(group);
  }
  const colors: Record<string, string> = { rail: '#61a888', express: '#d79545', shinkansen: '#f8f4e6', bus: '#dc7552' };
  const length = mode === 'bus' ? 0.64 : 1.05;
  box(group, colors[mode] ?? colors.rail, 0.34, 0.27, length, 0, 0.23);
  box(group, '#8fb7bf', 0.35, 0.11, length * 0.79, 0, 0.28);
  box(group, colors[mode] ?? colors.rail, 0.36, 0.045, length * 0.96, 0, 0.39);
  if (mode === 'shinkansen') {
    cone(group, palette.white, 0.17, 0.36, 0, 0.23, length / 2 + 0.1, 6).rotation.x = Math.PI / 2;
    box(group, '#618faa', 0.35, 0.04, length, 0, 0.18);
  }
  for (const x of [-0.17, 0.17]) for (const z of [-length * 0.31, length * 0.31]) {
    cylinder(group, palette.dark, 0.065, 0.065, 0.03, x, 0.095, z, 8).rotation.z = Math.PI / 2;
  }
  return bake(group);
}
