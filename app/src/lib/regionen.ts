import type { Reise } from '../core/typen';
import { infosNach, type Filter, type LandInfo } from './kategorien';
import { routenOrte } from './route';

// Regionen (Bundesländer, Staaten, Provinzen) aus public/geo/regionen.geojson.
// Ein Ort gehört zu der Region, in deren Fläche er liegt (Punkt-in-Polygon mit Rahmen-Vorfilter).

type Ring = [number, number][];
export interface RegionFeature {
  type: 'Feature';
  properties: { id: string; name: string; land: string };
  geometry: { type: 'Polygon'; coordinates: Ring[] } | { type: 'MultiPolygon'; coordinates: Ring[][] };
}
export interface RegionenGeo {
  type: 'FeatureCollection';
  features: RegionFeature[];
}

interface Eintrag {
  id: string;
  name: string;
  land: string;
  polygone: Ring[][];
  rahmen: [number, number, number, number];
}

export interface RegionenIndex {
  eintraege: Eintrag[];
  nachId: Map<string, Eintrag>;
}

export function baueIndex(geo: RegionenGeo): RegionenIndex {
  const eintraege: Eintrag[] = [];
  for (const f of geo.features) {
    // sehr kleine Regionen verlieren beim Vereinfachen ihre Fläche (geometry = null)
    if (!f.geometry || (f.geometry.type !== 'Polygon' && f.geometry.type !== 'MultiPolygon')) continue;
    const polygone = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    let w = Infinity, s = Infinity, o = -Infinity, n = -Infinity;
    for (const poly of polygone) for (const [x, y] of poly[0]) {
      w = Math.min(w, x);
      o = Math.max(o, x);
      s = Math.min(s, y);
      n = Math.max(n, y);
    }
    eintraege.push({ ...f.properties, polygone, rahmen: [w, s, o, n] });
  }
  return { eintraege, nachId: new Map(eintraege.map((e) => [e.id, e])) };
}

function imRing(x: number, y: number, ring: Ring): boolean {
  let drin = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) drin = !drin;
  }
  return drin;
}

function imPolygon(x: number, y: number, poly: Ring[]): boolean {
  if (!imRing(x, y, poly[0])) return false;
  for (let i = 1; i < poly.length; i++) if (imRing(x, y, poly[i])) return false; // Loch
  return true;
}

/**
 * Region zu einem Punkt. Liegt der Punkt knapp außerhalb (Küste, vereinfachte Grenzen),
 * wird die nächstgelegene Region desselben Landes genommen, sofern sie nah ist.
 */
export function findeRegion(idx: RegionenIndex, lng: number, lat: number, land?: string): string | undefined {
  for (const e of idx.eintraege) {
    if (land && e.land !== land) continue;
    const [w, s, o, n] = e.rahmen;
    if (lng < w || lng > o || lat < s || lat > n) continue;
    if (e.polygone.some((p) => imPolygon(lng, lat, p))) return e.id;
  }
  if (!land) return undefined;
  // Ersatz: kleinster Abstand zu einem Rahmen (in Grad, grob), höchstens ~0,3° (ca. 30 km)
  let best: string | undefined;
  let bestAbstand = 0.3;
  for (const e of idx.eintraege) {
    if (e.land !== land) continue;
    const [w, s, o, n] = e.rahmen;
    const dx = Math.max(w - lng, 0, lng - o);
    const dy = Math.max(s - lat, 0, lat - n);
    const d = Math.hypot(dx, dy);
    if (d < bestAbstand) {
      bestAbstand = d;
      best = e.id;
    }
  }
  return best;
}

/** Regionen einer Reise (aus Orten mit Koordinaten; gespeicherte Region hat Vorrang). */
export function reiseRegionen(r: Reise, idx: RegionenIndex, cache = new Map<string, string | undefined>()): string[] {
  const aus = new Set<string>();
  for (const s of routenOrte(r.stationen)) {
    if (s.ort.region && idx.nachId.has(s.ort.region)) {
      aus.add(s.ort.region);
      continue;
    }
    const key = `${s.ort.lng},${s.ort.lat},${s.ort.land}`;
    if (!cache.has(key)) cache.set(key, findeRegion(idx, s.ort.lng!, s.ort.lat!, s.ort.land));
    const id = cache.get(key);
    if (id) aus.add(id);
  }
  return [...aus];
}

/** Kategorien je Region (gleiche Regeln wie bei Ländern). */
export function regionenInfos(reisen: Reise[], idx: RegionenIndex, filter: Filter = {}): Map<string, LandInfo> {
  const cache = new Map<string, string | undefined>();
  return infosNach(reisen, (r) => reiseRegionen(r, idx, cache), filter);
}

let laden: Promise<{ geo: RegionenGeo; index: RegionenIndex } | null> | null = null;

/** Lädt die Regionen beim ersten Bedarf (ca. 2 MB, danach im Cache). */
export function ladeRegionen(): Promise<{ geo: RegionenGeo; index: RegionenIndex } | null> {
  laden ??= fetch(`${import.meta.env.BASE_URL}geo/regionen.geojson`)
    .then((r) => (r.ok ? (r.json() as Promise<RegionenGeo>) : null))
    .then((geo) => (geo ? { geo, index: baueIndex(geo) } : null))
    .catch(() => {
      laden = null;
      return null;
    });
  return laden;
}
