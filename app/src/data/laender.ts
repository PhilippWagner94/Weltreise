import roh from './laender.json';

export interface Land {
  /** ISO 3166-1 alpha-3 (bei umstrittenen Gebieten der Natural-Earth-Code, z. B. KOS) */
  id: string;
  name: string;
  kontinent: string;
  lng: number;
  lat: number;
  einwohner: number;
  /** sehr kleine Fläche → auf der Karte zusätzlich als Punkt */
  klein: boolean;
  alias?: string[];
  iso2?: string;
  /** souveräner Staat (Basis für Prozentangaben) */
  staat: boolean;
}

export const LAENDER: Land[] = roh as Land[];

const nachId = new Map(LAENDER.map((l) => [l.id, l]));

export function land(id: string): Land | undefined {
  return nachId.get(id);
}

export function landName(id: string): string {
  return nachId.get(id)?.name ?? id;
}

/** Für Suche und Zuordnung: Kleinschreibung, ohne Akzente, ohne Satzzeichen. */
export function normalisiere(t: string): string {
  return t
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const nachName = new Map<string, Land>();
for (const l of LAENDER) {
  for (const n of [l.name, ...(l.alias ?? [])]) nachName.set(normalisiere(n), l);
}

/** Findet ein Land über den deutschen Namen (oder einen Alias). */
export function landNachName(name: string): Land | undefined {
  return nachName.get(normalisiere(name));
}

/** Suche für Auswahllisten: Anfang des Namens zuerst, dann irgendwo im Namen. */
export function sucheLaender(text: string, max = 12): Land[] {
  const q = normalisiere(text);
  if (!q) return [];
  const anfang: Land[] = [];
  const drin: Land[] = [];
  for (const l of LAENDER) {
    const namen = [l.name, ...(l.alias ?? [])].map(normalisiere);
    if (namen.some((n) => n.startsWith(q) || n.split(' ').some((w) => w.startsWith(q)))) anfang.push(l);
    else if (namen.some((n) => n.includes(q))) drin.push(l);
  }
  return [...anfang, ...drin].slice(0, max);
}

/** Anzahl der Länder, die für „Prozent der Welt“ zählen (UN-Mitglieder + Beobachter = 195). */
export const LAENDER_WELT = 195;
