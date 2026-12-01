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
  return infosNach(reisen, reiseLaender, filter);
}

/** Wie laenderInfos, aber mit beliebigem Schlüssel je Reise (z. B. Regionen). */
export function infosNach(reisen: Reise[], schluessel: (r: Reise) => string[], filter: Filter = {}): Map<string, LandInfo> {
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
    for (const land of schluessel(r)) {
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

/** Ansichten der Weltkarte (Filter-Chips). Eine ist aktiv, „alle“ ist der Normalzustand. */
export type Ansicht = 'alle' | 'zusammen' | 'geplant' | 'individuell' | 'franzi' | 'philipp';

export const ANSICHTEN: { id: Exclude<Ansicht, 'alle'>; label: string; farben: string[] }[] = [
  { id: 'zusammen', label: 'Zusammen', farben: [FARBE.zusammen] },
  { id: 'geplant', label: 'Geplant', farben: [FARBE.geplant] },
  { id: 'individuell', label: 'Individuell', farben: [FARBE.franzi, FARBE.beide, FARBE.philipp] },
  { id: 'franzi', label: 'Nur Franzi', farben: [FARBE.franzi] },
  { id: 'philipp', label: 'Nur Philipp', farben: [FARBE.philipp] },
];

/**
 * Farbe eines Landes in einer Ansicht, oder null (nicht eingefärbt).
 * - individuell: wo jemand ohne den anderen war (violett = beide jeweils allein), auch wenn ihr später zusammen dort wart
 * - nur Franzi / nur Philipp: der andere war nie dort, weder allein noch zusammen
 * - geplant: alle Länder geplanter Reisen, auch schon besuchte
 */
export function farbeFuer(i: LandInfo, ansicht: Ansicht): string | null {
  switch (ansicht) {
    case 'alle':
      return FARBE[i.kategorie];
    case 'zusammen':
      return i.besucht.zusammen ? FARBE.zusammen : null;
    case 'geplant':
      return i.geplant ? FARBE.geplant : null;
    case 'individuell':
      return i.besucht.franzi && i.besucht.philipp
        ? FARBE.beide
        : i.besucht.franzi
          ? FARBE.franzi
          : i.besucht.philipp
            ? FARBE.philipp
            : null;
    case 'franzi':
    case 'philipp':
      return i.kategorie === ansicht ? FARBE[ansicht] : null;
  }
}

/** Passt eine Reise zur Kartenansicht? (für die Orte-Ansicht, gleiche Logik wie bei den Ländern) */
export function reisePasst(r: Reise, ansicht: Ansicht): boolean {
  const beide = r.personen.includes('franzi') && r.personen.includes('philipp');
  switch (ansicht) {
    case 'alle':
      return true;
    case 'zusammen':
      return r.status === 'war' && beide;
    case 'geplant':
      return r.status === 'geplant';
    case 'individuell':
      return r.status === 'war' && !beide;
    case 'franzi':
    case 'philipp':
      return r.status === 'war' && !beide && r.personen.includes(ansicht);
  }
}

/** Farbe einer Reise (Punkte und Linien in der Orte-Ansicht). */
export function reiseFarbe(r: Reise): string {
  if (r.status === 'geplant') return FARBE.geplant;
  if (r.personen.includes('franzi') && r.personen.includes('philipp')) return FARBE.zusammen;
  return r.personen.includes('franzi') ? FARBE.franzi : FARBE.philipp;
}

/** Jahresspanne für den Zeitregler (erste Reise mit Jahr bis heute). */
export function jahresSpanne(reisen: Reise[], jetzt = new Date()): [number, number] | null {
  const jahre = reisen.filter((r) => !r.geloescht && r.status === 'war').map(reiseJahr).filter((j): j is number => j !== undefined);
  if (!jahre.length) return null;
  return [Math.min(...jahre), Math.max(jetzt.getFullYear(), ...jahre)];
}
