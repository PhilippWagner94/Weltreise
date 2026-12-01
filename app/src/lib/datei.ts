import type { Person, Reise, Wunsch, Zustand } from '../core/typen';

/** Format der Sync- bzw. Plan-Datei (*.weltreise.json). Beschreibung: docs/PLAN-FORMAT.md */
export interface WeltreiseDatei {
  format: 'weltreise';
  version: 1;
  exportiert: string;
  von?: Person | 'claude';
  reisen: Reise[];
  wuensche: Wunsch[];
}

export function alsDatei(z: Zustand, von: Person | undefined, jetzt = new Date()): WeltreiseDatei {
  return { format: 'weltreise', version: 1, exportiert: jetzt.toISOString(), von, reisen: z.reisen, wuensche: z.wuensche };
}

export function dateiname(jetzt = new Date()): string {
  return `weltreise-${jetzt.toISOString().slice(0, 10)}.weltreise.json`;
}

export class DateiFehler extends Error {}

/** Fehlende Listen ergänzen, damit ältere oder von Claude erzeugte Dateien vollständig sind. */
function normalisiereReise(r: Reise): Reise {
  return {
    ...r,
    personen: r.personen ?? [],
    stationen: (r.stationen ?? []).map((s) => ({ ...s, lieblingsorte: s.lieblingsorte ?? [] })),
    packliste: r.packliste ?? [],
    tagebuch: r.tagebuch ?? [],
    plan: r.plan
      ? {
          ...r.plan,
          tage: (r.plan.tage ?? []).map((t) => ({ ...t, ablauf: t.ablauf ?? [], checkliste: t.checkliste ?? [] })),
          vorbereitung: r.plan.vorbereitung ?? [],
        }
      : undefined,
  };
}

/**
 * Liest den Text einer Datei und prüft das Format.
 * Eine von Claude erzeugte Plan-Datei (`von: "claude"`) gilt beim Einlesen als neueste Fassung, auch wenn
 * inzwischen in der App etwas geändert wurde. Eigene Checklisten-Punkte und Häkchen bleiben trotzdem erhalten,
 * weil sie einzeln abgeglichen werden.
 */
export function leseDatei(text: string, jetzt = new Date()): Zustand {
  let d: Partial<WeltreiseDatei>;
  try {
    d = JSON.parse(text);
  } catch {
    throw new DateiFehler('Die Datei ist kein gültiges JSON.');
  }
  if (d?.format !== 'weltreise') throw new DateiFehler('Das ist keine Weltreise-Datei.');
  if (d.version !== 1) throw new DateiFehler(`Unbekannte Version ${d.version}. Bitte die App aktualisieren.`);
  const reisen = Array.isArray(d.reisen) ? d.reisen : [];
  const wuensche = Array.isArray(d.wuensche) ? d.wuensche : [];
  for (const r of reisen) {
    if (!r?.id || !r.geaendert || !r.titel) throw new DateiFehler('Eine Reise in der Datei ist unvollständig (id, geaendert, titel).');
  }
  const ausClaude = d.von === 'claude';
  return {
    reisen: reisen.map((r) => normalisiereReise(ausClaude ? { ...r, geaendert: jetzt.toISOString() } : r)),
    wuensche,
  };
}
