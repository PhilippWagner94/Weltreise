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

/** Die nächsten Knoten zu einem Punkt (Anbindungs-Kandidaten). */
function naechste(s: Seewege, p: [number, number], anzahl: number, maxKm: number): { k: number; km: number }[] {
  const aus: { k: number; km: number }[] = [];
  for (let i = 0; i < s.punkte.length; i++) {
    const q = s.punkte[i];
    if (Math.abs(q[1] - p[1]) > maxKm / 100) continue; // grob vorfiltern (1° ≈ 111 km)
    const km = entfernungKm(p, q);
    if (km <= maxKm) aus.push({ k: i, km });
  }
  aus.sort((x, y) => x.km - y.km);
  // nur Knoten in der Nähe des nächsten, sonst würde die Anbindung quer über Land führen
  const grenze = aus.length ? aus[0].km * 1.5 + 40 : 0;
  return aus.filter((x) => x.km <= grenze).slice(0, anzahl);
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
 * Seeroute zwischen zwei Häfen [lng, lat]. Jeder Hafen wird an mehrere nahe Knoten des Netzes angebunden
 * (kleine Inseln liegen oft neben einer Schifffahrtslinie, die woanders hinführt); gewählt wird die kürzeste
 * Gesamtstrecke. Ist sie unplausibel lang (mehr als dreimal die Luftlinie), gibt es null und die Karte zeichnet
 * eine einfache Linie.
 */
export function seeroute(s: Seewege, von: [number, number], nach: [number, number], maxAnbindungKm = 400): Seeroute | null {
  const start = naechste(s, von, 8, maxAnbindungKm);
  const ziele = naechste(s, nach, 8, maxAnbindungKm);
  if (!start.length || !ziele.length) return null;

  // Dijkstra von allen Start-Kandidaten gleichzeitig (Anbindungsstrecke als Startkosten)
  const g = new Map<number, number>();
  const vorher = new Map<number, number>();
  const offen = new Halde();
  for (const a of start) {
    if (a.km < (g.get(a.k) ?? Infinity)) {
      g.set(a.k, a.km);
      offen.rein(a.k, a.km);
    }
  }
  const zielKosten = new Map(ziele.map((z) => [z.k, z.km]));
  let best: { k: number; km: number } | null = null;
  const fertig = new Set<number>();
  while (!offen.leer) {
    const k = offen.raus();
    if (fertig.has(k)) continue;
    fertig.add(k);
    const gk = g.get(k)!;
    if (best && gk >= best.km) break; // nichts Kürzeres mehr möglich
    const zk = zielKosten.get(k);
    if (zk !== undefined && (!best || gk + zk < best.km)) best = { k, km: gk + zk };
    for (const { k: n, km } of s.nachbarn[k]) {
      const neu = gk + km;
      if (neu < (g.get(n) ?? Infinity)) {
        g.set(n, neu);
        vorher.set(n, k);
        offen.rein(n, neu);
      }
    }
  }
  if (!best) return null;
  if (best.km > 3 * entfernungKm(von, nach) + 50) return null;

  const pfad: number[] = [best.k];
  while (vorher.has(pfad[pfad.length - 1])) pfad.push(vorher.get(pfad[pfad.length - 1])!);
  pfad.reverse();
  const koordinaten: [number, number][] = [von, ...pfad.map((k) => [...s.punkte[k]] as [number, number]), nach];
  // Längengrade fortlaufend halten (Datumsgrenze)
  for (let i = 1; i < koordinaten.length; i++) {
    while (koordinaten[i][0] - koordinaten[i - 1][0] > 180) koordinaten[i][0] -= 360;
    while (koordinaten[i][0] - koordinaten[i - 1][0] < -180) koordinaten[i][0] += 360;
  }
  const sauber = koordinaten.filter((p, i) => i === 0 || p[0] !== koordinaten[i - 1][0] || p[1] !== koordinaten[i - 1][1]);
  return { koordinaten: sauber, km: best.km };
}
