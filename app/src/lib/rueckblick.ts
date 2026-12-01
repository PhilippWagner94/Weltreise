import type { Reise } from '../core/typen';
import { laenderInfos, reiseJahr, reiseLaender } from './kategorien';
import { abschnitte } from './route';
import { isoTag } from './reiseplan';

/** Jahre mit (vergangenen) Reisen, neueste zuerst. */
export function jahreMitReisen(reisen: Reise[]): number[] {
  const j = new Set<number>();
  for (const r of reisen) {
    const jahr = reiseJahr(r);
    if (!r.geloescht && r.status === 'war' && jahr !== undefined) j.add(jahr);
  }
  return [...j].sort((a, b) => b - a);
}

export type WerNeu = 'zusammen' | 'franzi' | 'philipp';

export interface Rueckblick {
  jahr: number;
  reisen: Reise[];
  laender: string[];
  /** Länder, die in diesem Jahr für jemanden zum ersten Mal dabei waren */
  neu: { land: string; fuer: WerNeu[] }[];
  km: number;
  /** Reisetage (nur Reisen mit genauem Zeitraum) */
  tage: number;
}

function ersteJahre(reisen: Reise[]) {
  return laenderInfos(reisen.filter((r) => !r.geloescht && r.status === 'war'));
}

export function rueckblick(alle: Reise[], jahr: number): Rueckblick {
  const reisen = alle
    .filter((r) => !r.geloescht && r.status === 'war' && reiseJahr(r) === jahr)
    .sort((a, b) => (a.von ?? '').localeCompare(b.von ?? '') || a.titel.localeCompare(b.titel, 'de'));
  const laender = [...new Set(reisen.flatMap(reiseLaender))];
  const infos = ersteJahre(alle);
  const neu: Rueckblick['neu'] = [];
  for (const land of laender) {
    const i = infos.get(land);
    if (!i) continue;
    const erstes = (j: number[]) => (j.length ? Math.min(...j) : undefined);
    const fuer: WerNeu[] = [];
    if (erstes(i.jahre.zusammen) === jahr) fuer.push('zusammen');
    // Franzi/Philipp: erstes Jahr allein oder zusammen
    for (const p of ['franzi', 'philipp'] as const) {
      if (erstes([...i.jahre[p], ...i.jahre.zusammen]) === jahr) fuer.push(p);
    }
    if (fuer.length) neu.push({ land, fuer });
  }
  const km = reisen.reduce((s, r) => s + abschnitte(r.stationen).reduce((t, a) => t + a.km, 0), 0);
  const tage = reisen.reduce((s, r) => {
    if (!r.von || !r.bis) return s;
    return s + Math.round((new Date(r.bis + 'T12:00:00').getTime() - new Date(r.von + 'T12:00:00').getTime()) / 86400000) + 1;
  }, 0);
  return { jahr, reisen, laender, neu, km, tage };
}

export interface Erinnerung {
  reise: Reise;
  /** vor wie vielen Jahren */
  jahre: number;
  /** Ort an diesem Tag, wenn bekannt */
  ort?: string;
}

/**
 * „Heute vor X Jahren“: Reisen mit genauem Zeitraum, die an diesem Kalendertag in einem früheren Jahr liefen.
 * Bevorzugt wird die Station, an der ihr an diesem Tag wart.
 */
export function heuteVor(reisen: Reise[], jetzt = new Date()): Erinnerung[] {
  const heute = isoTag(jetzt);
  const mmtt = heute.slice(5);
  const aus: Erinnerung[] = [];
  for (const r of reisen) {
    if (r.geloescht || r.status !== 'war' || !r.von) continue;
    const bis = r.bis ?? r.von;
    const startJahr = Number(r.von.slice(0, 4));
    const endJahr = Number(bis.slice(0, 4));
    for (let j = startJahr; j <= endJahr; j++) {
      const tag = `${j}-${mmtt}`;
      if (tag < r.von || tag > bis || j >= jetzt.getFullYear()) continue;
      const station = r.stationen.find((s) => s.von && tag >= s.von && tag <= (s.bis ?? s.von));
      aus.push({ reise: r, jahre: jetzt.getFullYear() - j, ort: station?.ort.name });
    }
  }
  return aus.sort((a, b) => a.jahre - b.jahre);
}
