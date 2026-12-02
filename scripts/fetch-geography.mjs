/** Refresh bundled coastline. No runtime API, token, or paid service. */
import { writeFile, mkdir } from 'node:fs/promises';
const source = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson';
const response = await fetch(source);
if (!response.ok) throw new Error(`Natural Earth request failed: ${response.status}`);
const input = await response.json();
const japan = input.features.find(f => f.properties.ADMIN === 'Japan');
if (!japan || japan.geometry.type !== 'MultiPolygon') throw new Error('Japan geometry missing');
const output = {
  type: 'FeatureCollection', name: 'Japan coastline — Natural Earth 1:10m',
  source, license: 'Public domain',
  features: [{ type: 'Feature', properties: { name: 'Japan', source: 'Natural Earth 1:10m', license: 'Public domain' }, geometry: japan.geometry }],
};
await mkdir('public/data', { recursive: true });
await writeFile('public/data/japan.geojson', JSON.stringify(output));
console.log(`Bundled ${japan.geometry.coordinates.length} Japanese island polygons.`);
