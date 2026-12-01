// Schiffsrouten über das Eurostat-Seewegenetz (marnet), siehe scripts/geodaten.mjs.
// Kürzester Weg mit A* über einen kleinen Graphen (rund 6.000 Knoten), läuft im Browser in wenigen Millisekunden.

import { entfernungKm } from './route';

export interface SeewegeRoh {
  /** Knoten flach: lng0, lat0, lng1, lat1, … */
  n: number[];
  /** Kanten flach: a0, b0, a1, b1, … (Knotenindizes) */
  e: number[];
}

export interface Seewege {
  punkte: [number, number][];
  nachbarn: { k: number; km: number }[][];
}

export function baueSeewege(roh: SeewegeRoh): Seewege {
  const punkte: [number, number][] = [];
  for (let i = 0; i < roh.n.length; i += 2) punkte.push([roh.n[i], roh.n[i + 1]]);
  const nachbarn: { k: number; km: number }[][] = punkte.map(() => []);
  for (let i = 0; i < roh.e.length; i += 2) {
    const a = roh.e[i];
    const b = roh.e[i + 1];
    const km = entfernungKm(punkte[a], punkte[b]);
    nachbarn[a].push({ k: b, km });
    nachbarn[b].push({ k: a, km });
  }
  return { punkte, nachbarn };
}

let cache: Promise<Seewege | null> | null = null;

/** Lädt das Seewegenetz beim ersten Bedarf (ca. 150 KB). */
export function ladeSeewege(): Promise<Seewege | null> {
  cache ??= fetch(`${import.meta.env.BASE_URL}geo/seewege.json`)
    .then((r) => (r.ok ? r.json() : null))
    .then((roh: SeewegeRoh | null) => (roh ? baueSeewege(roh) : null))
    .catch(() => {
      cache = null;
      return null;
    });
  return cache;
}

function naechster(s: Seewege, p: [number, number]): { k: number; km: number } {
  let best = -1;
  let bestKm = Infinity;
  // grob vorfiltern, dann genau messen
  for (let i = 0; i < s.punkte.length; i++) {
    const q = s.punkte[i];
    if (Math.abs(q[1] - p[1]) > 15) continue;
    const km = entfernungKm(p, q);
    if (km < bestKm) {
      bestKm = km;
      best = i;
    }
  }
  return { k: best, km: bestKm };
}

/** Einfache binäre Halde für A*. */
class Halde {
  private a: [number, number][] = [];
  get leer() {
    return this.a.length === 0;
  }
  rein(k: number, prio: number) {
    const a = this.a;
    a.push([prio, k]);
    let i = a.length - 1;
    while (i > 0) {
      const e = (i - 1) >> 1;
      if (a[e][0] <= a[i][0]) break;
      [a[e], a[i]] = [a[i], a[e]];
      i = e;
    }
  }
  raus(): number {
    const a = this.a;
    const top = a[0][1];
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

export interface Seeroute {
  koordinaten: [number, number][];
  km: number;
}

/**
 * Seeroute zwischen zwei Häfen [lng, lat]. Die Häfen werden an den nächsten Knoten des Netzes angebunden.
 * null, wenn ein Hafen weiter als `maxAnbindungKm` vom Netz entfernt ist oder kein Weg existiert.
 */
export function seeroute(s: Seewege, von: [number, number], nach: [number, number], maxAnbindungKm = 400): Seeroute | null {
  const a = naechster(s, von);
  const b = naechster(s, nach);
  if (a.k < 0 || b.k < 0 || a.km > maxAnbindungKm || b.km > maxAnbindungKm) return null;

  const ziel = s.punkte[b.k];
  const g = new Map<number, number>([[a.k, 0]]);
  const vorher = new Map<number, number>();
  const offen = new Halde();
  offen.rein(a.k, 0);
  const fertig = new Set<number>();
  while (!offen.leer) {
    const k = offen.raus();
    if (k === b.k) break;
    if (fertig.has(k)) continue;
    fertig.add(k);
    const gk = g.get(k)!;
    for (const { k: n, km } of s.nachbarn[k]) {
      const neu = gk + km;
      if (neu < (g.get(n) ?? Infinity)) {
        g.set(n, neu);
        vorher.set(n, k);
        offen.rein(n, neu + entfernungKm(s.punkte[n], ziel));
      }
    }
  }
  if (!g.has(b.k)) return null;

  const pfad: number[] = [b.k];
  while (pfad[pfad.length - 1] !== a.k) pfad.push(vorher.get(pfad[pfad.length - 1])!);
  pfad.reverse();
  const koordinaten: [number, number][] = [von, ...pfad.map((k) => [...s.punkte[k]] as [number, number]), nach];
  // Längengrade fortlaufend halten (Datumsgrenze)
  for (let i = 1; i < koordinaten.length; i++) {
    while (koordinaten[i][0] - koordinaten[i - 1][0] > 180) koordinaten[i][0] -= 360;
    while (koordinaten[i][0] - koordinaten[i - 1][0] < -180) koordinaten[i][0] += 360;
  }
  // doppelte Endpunkte entfernen, wenn der Hafen genau auf einem Knoten liegt
  const sauber = koordinaten.filter((p, i) => i === 0 || p[0] !== koordinaten[i - 1][0] || p[1] !== koordinaten[i - 1][1]);
  const km = g.get(b.k)! + a.km + b.km;
  return { koordinaten: sauber, km };
}
