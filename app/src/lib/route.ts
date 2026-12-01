import type { Station, Verkehrsmittel } from '../core/typen';
import { seeroute, type Seewege } from './seewege';

export const VERKEHRSMITTEL: { id: Verkehrsmittel; icon: string; label: string }[] = [
  { id: 'flug', icon: '✈️', label: 'Flug' },
  { id: 'zug', icon: '🚆', label: 'Zug' },
  { id: 'auto', icon: '🚗', label: 'Auto' },
  { id: 'bus', icon: '🚌', label: 'Bus' },
  { id: 'schiff', icon: '🚢', label: 'Schiff' },
  { id: 'faehre', icon: '⛴️', label: 'Fähre' },
  { id: 'fuss', icon: '🚶', label: 'Zu Fuß' },
  { id: 'sonst', icon: '➡️', label: 'Sonstiges' },
];

export function vmIcon(v?: Verkehrsmittel): string {
  return VERKEHRSMITTEL.find((x) => x.id === v)?.icon ?? '';
}

/** Stationen mit Koordinaten = Orte der Route (in Reihenfolge). */
export function routenOrte(stationen: Station[]): Station[] {
  return stationen.filter((s) => s.ort.lat !== undefined && s.ort.lng !== undefined);
}

const rad = (d: number) => (d * Math.PI) / 180;
const grad = (r: number) => (r * 180) / Math.PI;

/** Entfernung in km (Luftlinie). */
export function entfernungKm(a: [number, number], b: [number, number]): number {
  const [lng1, lat1] = a.map(rad);
  const [lng2, lat2] = b.map(rad);
  const h = Math.sin((lat2 - lat1) / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin((lng2 - lng1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Großkreisbogen zwischen zwei Punkten [lng, lat] (kürzester Weg auf dem Globus, wie eine Flugroute).
 * Längengrade werden fortlaufend gehalten, damit Linien über die Datumsgrenze nicht quer über die Karte springen.
 */
export function bogen(a: [number, number], b: [number, number], schritte = 48): [number, number][] {
  const [lng1, lat1] = a.map(rad);
  const [lng2, lat2] = b.map(rad);
  const d = 2 * Math.asin(Math.sqrt(Math.sin((lat2 - lat1) / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin((lng2 - lng1) / 2) ** 2));
  if (d < 1e-6) return [a, b];
  const punkte: [number, number][] = [];
  for (let i = 0; i <= schritte; i++) {
    const f = i / schritte;
    const A = Math.sin((1 - f) * d) / Math.sin(d);
    const B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(lat1) * Math.cos(lng1) + B * Math.cos(lat2) * Math.cos(lng2);
    const y = A * Math.cos(lat1) * Math.sin(lng1) + B * Math.cos(lat2) * Math.sin(lng2);
    const z = A * Math.sin(lat1) + B * Math.sin(lat2);
    punkte.push([grad(Math.atan2(y, x)), grad(Math.atan2(z, Math.sqrt(x * x + y * y)))]);
  }
  for (let i = 1; i < punkte.length; i++) {
    while (punkte[i][0] - punkte[i - 1][0] > 180) punkte[i][0] -= 360;
    while (punkte[i][0] - punkte[i - 1][0] < -180) punkte[i][0] += 360;
  }
  return punkte;
}

export interface Abschnitt {
  von: Station;
  nach: Station;
  mittel?: Verkehrsmittel;
  koordinaten: [number, number][];
  km: number;
}

export const PER_SCHIFF: Verkehrsmittel[] = ['schiff', 'faehre'];

/** Braucht die Route das Seewegenetz? */
export function brauchtSeewege(stationen: Station[]): boolean {
  return routenOrte(stationen).some((s, i) => i > 0 && PER_SCHIFF.includes(s.anreise!));
}

/**
 * Abschnitte der Route: Schiff/Fähre über das Seewegenetz (wenn geladen), Flug und lange Strecken als Bogen,
 * sonst gerade Linie.
 */
export function abschnitte(stationen: Station[], seewege?: Seewege | null): Abschnitt[] {
  const orte = routenOrte(stationen);
  const aus: Abschnitt[] = [];
  for (let i = 1; i < orte.length; i++) {
    const von = orte[i - 1];
    const nach = orte[i];
    const a: [number, number] = [von.ort.lng!, von.ort.lat!];
    const b: [number, number] = [nach.ort.lng!, nach.ort.lat!];
    const km = entfernungKm(a, b);
    if (seewege && PER_SCHIFF.includes(nach.anreise!) && km > 15) {
      const see = seeroute(seewege, a, b);
      if (see) {
        aus.push({ von, nach, mittel: nach.anreise, koordinaten: see.koordinaten, km: see.km });
        continue;
      }
    }
    const gebogen = nach.anreise === 'flug' || km > 300;
    aus.push({ von, nach, mittel: nach.anreise, koordinaten: gebogen ? bogen(a, b) : [a, b], km });
  }
  return aus;
}

/** Rahmen [[west, süd], [ost, nord]] um alle Punkte, mit Datumsgrenzen-Behandlung über die Bögen. */
export function rahmen(punkte: [number, number][]): [[number, number], [number, number]] | null {
  if (!punkte.length) return null;
  let w = Infinity, s = Infinity, o = -Infinity, n = -Infinity;
  for (const [x, y] of punkte) {
    w = Math.min(w, x);
    o = Math.max(o, x);
    s = Math.min(s, y);
    n = Math.max(n, y);
  }
  return [[w, s], [o, n]];
}
