import { Vector3 } from 'three';
/** Local equirectangular projection, north remains up; longitude/latitude are never rearranged. */
export function project(lon: number, lat: number): Vector3 { return new Vector3((lon - 137) * 8 * Math.cos(36 * Math.PI / 180), 0, -(lat - 36) * 8); }
