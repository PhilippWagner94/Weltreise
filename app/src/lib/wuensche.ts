import type { Interesse, Person, Wunsch } from '../core/typen';
import { PERSONEN } from '../core/typen';

export const INTERESSE: { wert: Interesse; label: string; icon: string }[] = [
  { wert: 0, label: 'Eher nicht', icon: '🙅' },
  { wert: 1, label: 'Vielleicht', icon: '🤔' },
  { wert: 2, label: 'Gerne', icon: '😊' },
  { wert: 3, label: 'Unbedingt', icon: '😍' },
];

export const anderePerson = (p: Person): Person => (p === 'franzi' ? 'philipp' : 'franzi');

/** Match: beide wollen mindestens „gerne“. */
export function istMatch(w: Wunsch): boolean {
  return PERSONEN.every((p) => (w.interesse[p] ?? -1) >= 2);
}

/** Bewertung setzen (mit Zeitstempel je Person). */
export function bewerte(w: Wunsch, p: Person, wert: Interesse, jetzt = new Date()): Wunsch {
  return {
    ...w,
    interesse: { ...w.interesse, [p]: wert },
    bewertet: { ...(w.bewertet ?? {}), [p]: jetzt.toISOString() },
  };
}

export interface WunschGruppen {
  /** beide ≥ gerne, stärkste zuerst */
  matches: Wunsch[];
  /** der andere hat bewertet, ich noch nicht */
  zuBewerten: Wunsch[];
  /** ich habe bewertet, der andere noch nicht */
  warten: Wunsch[];
  /** beide bewertet, aber kein Match */
  keinMatch: Wunsch[];
}

const summe = (w: Wunsch) => (w.interesse.franzi ?? 0) + (w.interesse.philipp ?? 0);

export function gruppiere(wuensche: Wunsch[], ich: Person): WunschGruppen {
  const du = anderePerson(ich);
  const g: WunschGruppen = { matches: [], zuBewerten: [], warten: [], keinMatch: [] };
  for (const w of wuensche) {
    if (w.geloescht) continue;
    const meins = w.interesse[ich];
    const deins = w.interesse[du];
    if (meins === undefined) g.zuBewerten.push(w);
    else if (deins === undefined) g.warten.push(w);
    else if (istMatch(w)) g.matches.push(w);
    else g.keinMatch.push(w);
  }
  const nachName = (a: Wunsch, b: Wunsch) => a.ziel.name.localeCompare(b.ziel.name, 'de');
  g.matches.sort((a, b) => summe(b) - summe(a) || nachName(a, b));
  for (const l of [g.zuBewerten, g.warten, g.keinMatch]) l.sort(nachName);
  return g;
}

/** Gibt es diesen Wunsch schon? (gleiches Land ohne Ort, oder gleicher Ort) */
export function gibtEsSchon(wuensche: Wunsch[], ziel: { name: string; land: string; lat?: number }): Wunsch | undefined {
  return wuensche.find(
    (w) =>
      !w.geloescht &&
      w.ziel.land === ziel.land &&
      (ziel.lat === undefined ? w.ziel.lat === undefined : w.ziel.name.toLowerCase() === ziel.name.toLowerCase()),
  );
}
