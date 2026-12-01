import type { Person, Reise } from '../core/typen';

/** Einfärbung eines Landes auf der Karte. Reihenfolge = Vorrang. */
export type Kategorie = 'zusammen' | 'beide' | 'franzi' | 'philipp' | 'geplant';

export const KATEGORIEN: { id: Kategorie; label: string; farbe: string }[] = [
  { id: 'zusammen', label: 'Zusammen', farbe: '#d6336c' },
  { id: 'beide', label: 'Beide, getrennt', farbe: '#7048e8' },
  { id: 'franzi', label: 'Nur Franzi', farbe: '#1c7ed6' },
  { id: 'philipp', label: 'Nur Philipp', farbe: '#2f9e44' },
  { id: 'geplant', label: 'Geplant', farbe: '#f59f00' },
];

export const FARBE: Record<Kategorie, string> = Object.fromEntries(
  KATEGORIEN.map((k) => [k.id, k.farbe]),
) as Record<Kategorie, string>;

export interface LandInfo {
  kategorie: Kategorie;
  /** Jahre der Besuche (ohne Jahr: nicht enthalten) */
  jahre: { zusammen: number[]; franzi: number[]; philipp: number[] };
  besucht: { zusammen: boolean; franzi: boolean; philipp: boolean };
  geplant: boolean;
  /** IDs der Reisen in dieses Land */
  reisen: string[];
}

/** Jahr einer Reise: aus `von`, sonst `jahr`. */
export function reiseJahr(r: Pick<Reise, 'von' | 'jahr'>): number | undefined {
  if (r.von) return Number(r.von.slice(0, 4));
  return r.jahr;
}

/** Alle Länder einer Reise (aus den Stationen, ohne Doppelte). */
export function reiseLaender(r: Pick<Reise, 'stationen'>): string[] {
  return [...new Set(r.stationen.map((s) => s.ort.land).filter(Boolean))];
}

export interface Filter {
  /** nur Reisen bis einschließlich dieses Jahres (Zeitregler) */
  bisJahr?: number;
}

/**
 * Berechnet für jedes Land, wer dort war, und daraus die Kategorie:
 * zusammen > beide getrennt > nur Franzi > nur Philipp > geplant.
 */
export function laenderInfos(reisen: Reise[], filter: Filter = {}): Map<string, LandInfo> {
  const infos = new Map<string, LandInfo>();
  const hole = (id: string): LandInfo => {
    let i = infos.get(id);
    if (!i) {
      i = {
        kategorie: 'geplant',
        jahre: { zusammen: [], franzi: [], philipp: [] },
        besucht: { zusammen: false, franzi: false, philipp: false },
        geplant: false,
        reisen: [],
      };
      infos.set(id, i);
    }
    return i;
  };

  for (const r of reisen) {
    if (r.geloescht) continue;
    const jahr = reiseJahr(r);
    if (filter.bisJahr !== undefined && r.status === 'war' && jahr !== undefined && jahr > filter.bisJahr) continue;
    for (const land of reiseLaender(r)) {
      const i = hole(land);
      i.reisen.push(r.id);
      if (r.status === 'geplant') {
        i.geplant = true;
        continue;
      }
      const wer: (Person | 'zusammen')[] =
        r.personen.includes('franzi') && r.personen.includes('philipp') ? ['zusammen'] : r.personen;
      for (const w of wer) {
        i.besucht[w] = true;
        if (jahr !== undefined && !i.jahre[w].includes(jahr)) i.jahre[w].push(jahr);
      }
    }
  }

  for (const i of infos.values()) {
    for (const k of Object.values(i.jahre)) k.sort((a, b) => a - b);
    i.kategorie = i.besucht.zusammen
      ? 'zusammen'
      : i.besucht.franzi && i.besucht.philipp
        ? 'beide'
        : i.besucht.franzi
          ? 'franzi'
          : i.besucht.philipp
            ? 'philipp'
            : 'geplant';
  }
  return infos;
}

/** Zähler für die Kopfzeile der Karte. */
export function zaehle(infos: Map<string, LandInfo>) {
  let zusammen = 0;
  let franzi = 0;
  let philipp = 0;
  let geplant = 0;
  for (const i of infos.values()) {
    if (i.besucht.zusammen) zusammen++;
    if (i.besucht.zusammen || i.besucht.franzi) franzi++;
    if (i.besucht.zusammen || i.besucht.philipp) philipp++;
    if (i.kategorie === 'geplant') geplant++;
  }
  return { zusammen, franzi, philipp, geplant };
}
