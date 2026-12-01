import type { Reise } from '../core/typen';
import { LAENDER, land as findeLand, landName } from '../data/laender';
import { laenderInfos, reiseJahr, reiseLaender, type LandInfo } from './kategorien';
import { abschnitte } from './route';

export type Wer = 'gesamt' | 'zusammen' | 'franzi' | 'philipp';
export type Person3 = 'zusammen' | 'franzi' | 'philipp';
const WER: Wer[] = ['gesamt', 'zusammen', 'franzi', 'philipp'];

export const KONTINENTE = ['Europa', 'Asien', 'Afrika', 'Nordamerika', 'Südamerika', 'Ozeanien', 'Antarktis'];

/** War diese Person (allein oder zusammen) in dem Land? */
function warDort(i: LandInfo, w: Wer): boolean {
  if (w === 'gesamt') return i.besucht.zusammen || i.besucht.franzi || i.besucht.philipp;
  if (w === 'zusammen') return i.besucht.zusammen;
  return i.besucht[w] || i.besucht.zusammen;
}

/** Jahr des ersten Besuchs für diese Person, falls bekannt. */
function erstesJahr(i: LandInfo, w: Wer): number | undefined {
  const j =
    w === 'gesamt'
      ? [...i.jahre.zusammen, ...i.jahre.franzi, ...i.jahre.philipp]
      : w === 'zusammen'
        ? i.jahre.zusammen
        : [...i.jahre[w], ...i.jahre.zusammen];
  return j.length ? Math.min(...j) : undefined;
}

const nullen = (): Record<Wer, number> => ({ gesamt: 0, zusammen: 0, franzi: 0, philipp: 0 });

export interface Punkt {
  name: string;
  land: string;
  wert: number;
}

export interface Statistik {
  laender: Record<Wer, number>;
  staaten: Record<Wer, number>;
  staatenGesamt: number;
  /** besucht = besuchte Staaten; irgendwo = auch Gebiete wie Grönland zählen */
  kontinente: { name: string; staaten: number; besucht: Record<Wer, number>; irgendwo: boolean }[];
  /** neue Länder pro Jahr (erster Besuch) und kumuliert */
  jahre: { jahr: number; neu: Record<Wer, number>; summe: Record<Wer, number> }[];
  ohneJahr: Record<Wer, number>;
  reisen: { war: number; zusammen: number; franzi: number; philipp: number; geplant: number };
  bestesJahr?: { jahr: number; anzahl: number };
  meisteLaender?: { titel: string; id: string; anzahl: number };
  weitesteRoute?: { titel: string; id: string; km: number };
  kmGesamt: number;
  extreme?: { nord: Punkt; sued: Punkt; ost: Punkt; west: Punkt };
  /** Anteil der Weltbevölkerung, die in besuchten Ländern lebt (0–1) */
  bevoelkerung: Record<Wer, number>;
  /** wie viele der Länder des einen kennt der andere auch */
  ueberschneidung: { franzi: number; franziAuchPhilipp: number; philipp: number; philippAuchFranzi: number };
  erstesGemeinsames?: { land: string; jahr: number };
  naechsteReise?: { titel: string; id: string; datum?: string; jahr?: number; tage?: number };
  fehlendeKontinente: string[];
}

export function berechneStatistik(alle: Reise[], jetzt = new Date()): Statistik {
  const reisen = alle.filter((r) => !r.geloescht);
  const gewesen = reisen.filter((r) => r.status === 'war');
  const infos = laenderInfos(reisen);
  const weltEinwohner = LAENDER.reduce((s, l) => s + (l.einwohner > 0 ? l.einwohner : 0), 0);
  const staatenGesamt = LAENDER.filter((l) => l.staat).length;

  const laender = nullen();
  const staaten = nullen();
  const einwohner = nullen();
  const ohneJahr = nullen();
  const neuProJahr = new Map<number, Record<Wer, number>>();
  const kontinente = KONTINENTE.map((name) => ({
    name,
    staaten: name === 'Antarktis' ? 1 : LAENDER.filter((l) => l.staat && l.kontinent === name).length,
    besucht: nullen(),
    irgendwo: false,
  }));

  let erstesGemeinsames: Statistik['erstesGemeinsames'];
  for (const [id, i] of infos) {
    const l = findeLand(id);
    for (const w of WER) {
      if (!warDort(i, w)) continue;
      laender[w]++;
      if (l?.staat) staaten[w]++;
      if (l && l.einwohner > 0) einwohner[w] += l.einwohner;
      const k = kontinente.find((x) => x.name === l?.kontinent);
      if (k && (l?.staat || l?.kontinent === 'Antarktis')) k.besucht[w]++;
      if (k) k.irgendwo = true;
      const j = erstesJahr(i, w);
      if (j === undefined) ohneJahr[w]++;
      else {
        if (!neuProJahr.has(j)) neuProJahr.set(j, nullen());
        neuProJahr.get(j)![w]++;
      }
    }
    const jz = erstesJahr(i, 'zusammen');
    if (jz !== undefined && (!erstesGemeinsames || jz < erstesGemeinsames.jahr)) erstesGemeinsames = { land: landName(id), jahr: jz };
  }

  // Jahre lückenlos vom ersten bis zum letzten Jahr
  const jahreListe = [...neuProJahr.keys()].sort((a, b) => a - b);
  const jahre: Statistik['jahre'] = [];
  if (jahreListe.length) {
    const summe = nullen();
    for (let j = jahreListe[0]; j <= jahreListe[jahreListe.length - 1]; j++) {
      const neu = neuProJahr.get(j) ?? nullen();
      for (const w of WER) summe[w] += neu[w];
      jahre.push({ jahr: j, neu, summe: { ...summe } });
    }
  }
  const bestes = jahre.reduce<Statistik['jahre'][number] | undefined>((b, j) => (!b || j.neu.gesamt > b.neu.gesamt ? j : b), undefined);

  // Reisen
  const beide = (r: Reise) => r.personen.includes('franzi') && r.personen.includes('philipp');
  const anzahlReisen = {
    war: gewesen.length,
    zusammen: gewesen.filter(beide).length,
    franzi: gewesen.filter((r) => !beide(r) && r.personen.includes('franzi')).length,
    philipp: gewesen.filter((r) => !beide(r) && r.personen.includes('philipp')).length,
    geplant: reisen.filter((r) => r.status === 'geplant').length,
  };

  let meisteLaender: Statistik['meisteLaender'];
  let weitesteRoute: Statistik['weitesteRoute'];
  let kmGesamt = 0;
  for (const r of gewesen) {
    const n = reiseLaender(r).length;
    if (n > 1 && (!meisteLaender || n > meisteLaender.anzahl)) meisteLaender = { titel: r.titel, id: r.id, anzahl: n };
    const km = abschnitte(r.stationen).reduce((s, a) => s + a.km, 0);
    kmGesamt += km;
    if (km > 0 && (!weitesteRoute || km > weitesteRoute.km)) weitesteRoute = { titel: r.titel, id: r.id, km };
  }

  // Extrempunkte: Orte mit Koordinaten, sonst die Landesmitte
  const punkte: { name: string; land: string; lat: number; lng: number }[] = [];
  for (const r of gewesen) {
    for (const s of r.stationen) {
      if (s.ort.lat !== undefined && s.ort.lng !== undefined) punkte.push({ name: s.ort.name, land: s.ort.land, lat: s.ort.lat, lng: s.ort.lng });
      else {
        const l = findeLand(s.ort.land);
        if (l && !reisen.some((x) => x.stationen.some((y) => y.ort.land === l.id && y.ort.lat !== undefined))) {
          punkte.push({ name: l.name, land: l.id, lat: l.lat, lng: l.lng });
        }
      }
    }
  }
  const extrem = (f: (p: (typeof punkte)[number]) => number, max: boolean): Punkt => {
    const p = punkte.reduce((a, b) => ((max ? f(b) > f(a) : f(b) < f(a)) ? b : a));
    return { name: p.name, land: p.land, wert: f(p) };
  };
  const extreme = punkte.length
    ? { nord: extrem((p) => p.lat, true), sued: extrem((p) => p.lat, false), ost: extrem((p) => p.lng, true), west: extrem((p) => p.lng, false) }
    : undefined;

  // Überschneidung
  let franzi = 0;
  let philipp = 0;
  let beideDa = 0;
  for (const i of infos.values()) {
    const f = warDort(i, 'franzi');
    const p = warDort(i, 'philipp');
    if (f) franzi++;
    if (p) philipp++;
    if (f && p) beideDa++;
  }

  // Nächste geplante Reise
  const heute = jetzt.toISOString().slice(0, 10);
  const geplant = reisen
    .filter((r) => r.status === 'geplant' && (r.von ? r.von >= heute : (r.jahr ?? 9999) >= jetzt.getFullYear()))
    .sort((a, b) => (a.von ?? `${a.jahr ?? 9999}-12-31`).localeCompare(b.von ?? `${b.jahr ?? 9999}-12-31`));
  const n = geplant[0];
  const naechsteReise = n
    ? {
        titel: n.titel,
        id: n.id,
        datum: n.von,
        jahr: reiseJahr(n),
        tage: n.von ? Math.ceil((new Date(n.von + 'T00:00:00').getTime() - new Date(heute + 'T00:00:00').getTime()) / 86400000) : undefined,
      }
    : undefined;

  return {
    laender,
    staaten,
    staatenGesamt,
    kontinente,
    jahre,
    ohneJahr,
    reisen: anzahlReisen,
    bestesJahr: bestes && bestes.neu.gesamt > 0 ? { jahr: bestes.jahr, anzahl: bestes.neu.gesamt } : undefined,
    meisteLaender,
    weitesteRoute,
    kmGesamt,
    extreme,
    bevoelkerung: Object.fromEntries(WER.map((w) => [w, weltEinwohner ? einwohner[w] / weltEinwohner : 0])) as Record<Wer, number>,
    ueberschneidung: { franzi, franziAuchPhilipp: beideDa, philipp, philippAuchFranzi: beideDa },
    erstesGemeinsames,
    naechsteReise,
    fehlendeKontinente: kontinente.filter((k) => !k.irgendwo).map((k) => k.name),
  };
}
