// Datenmodell, siehe docs/KONZEPT.md Abschnitt 3 und 7.

export type Person = 'franzi' | 'philipp';
export const PERSONEN: Person[] = ['franzi', 'philipp'];
export const NAME: Record<Person, string> = { franzi: 'Franzi', philipp: 'Philipp' };

/** Gemeinsame Felder jedes synchronisierten Datensatzes. */
export interface Basis {
  id: string;
  /** ISO-Zeitpunkt der letzten Änderung */
  geaendert: string;
  geaendertVon: Person;
  /** Grabstein: gelöscht, bleibt aber für den Abgleich erhalten */
  geloescht?: true;
}

export type ReiseStatus = 'war' | 'geplant';

export interface Reise extends Basis {
  titel: string;
  status: ReiseStatus;
  personen: Person[];
  mitreisende?: string[];
  /** ISO-Datum */
  von?: string;
  bis?: string;
  /** für alte Reisen ohne genaues Datum */
  jahr?: number;
  stationen: Station[];
  notiz?: string;
  packliste: CheckItem[];
  budget?: { geplant?: number; ausgaben: Ausgabe[] };
  tagebuch: TagebuchEintrag[];
  plan?: Reiseplan;
}

export type Verkehrsmittel = 'flug' | 'zug' | 'auto' | 'bus' | 'faehre' | 'schiff' | 'fuss' | 'sonst';

export interface Station {
  id: string;
  ort: Ort;
  von?: string;
  bis?: string;
  anreise?: Verkehrsmittel;
  notiz?: string;
  lieblingsorte: Lieblingsort[];
}

export interface Ort {
  name: string;
  /** Ländercode, ISO 3166-1 alpha-3 (siehe src/data/laender.json) */
  land: string;
  /** ISO 3166-2 */
  region?: string;
  lat?: number;
  lng?: number;
  geonamesId?: number;
}

export type LieblingsortKategorie =
  | 'essen'
  | 'cafe'
  | 'bar'
  | 'unterkunft'
  | 'strand'
  | 'natur'
  | 'aussicht'
  | 'kultur'
  | 'sonstiges';

export interface Lieblingsort {
  id: string;
  name: string;
  kategorie: LieblingsortKategorie;
  lat?: number;
  lng?: number;
  notiz?: string;
}

export interface Ausgabe {
  id: string;
  text: string;
  betrag: Betrag;
  kategorie?: string;
}

export interface TagebuchEintrag {
  id: string;
  datum: string;
  von: Person;
  text: string;
}

/** 0 = eher nicht, 1 = vielleicht, 2 = gerne, 3 = unbedingt */
export type Interesse = 0 | 1 | 2 | 3;

export interface Wunsch extends Basis {
  /** Land (ohne Koordinaten) oder konkreter Ort */
  ziel: Ort;
  /** Bewertung je Person; fehlt = noch nicht bewertet */
  interesse: Partial<Record<Person, Interesse>>;
  /** Zeitpunkt der letzten Bewertung je Person (für den feldgenauen Abgleich) */
  bewertet?: Partial<Record<Person, string>>;
  /** wer den Wunsch angelegt hat */
  von?: Person;
  notiz?: string;
}

// ---------- Reiseplan (Abschnitt 7) ----------

export interface Reiseplan {
  quelle?: { titel: string; url?: string; importiert: string };
  hinweis?: string;
  tage: PlanTag[];
  /** Umrechnung in Euro: 1 Einheit = x EUR, z. B. { USD: 0.9 } */
  waehrung?: { basis: 'EUR'; kurse: Record<string, number> };
  /** wie viele Personen insgesamt reisen (für Kosten „zu viert“) */
  personenAnzahl?: number;
  /** Hinweis zur Kostenschätzung */
  kostenHinweis?: string;
  /** allgemeine Reiseinformationen, z. B. { titel: 'Geld', text: '…' } */
  infos?: { titel?: string; text: string }[];
  /** Aufgaben vor der Reise (z. B. eSIMs besorgen), abhakbar */
  vorbereitung?: CheckItem[];
}

export type PlanTagArt = 'anreise' | 'landtag' | 'seetag' | 'reisetag' | 'abreise' | 'frei';
export type BuchungStatus = 'gebucht' | 'angefragt' | 'offen' | 'keine';

export interface PlanTag {
  id: string;
  datum: string;
  art: PlanTagArt;
  stationId?: string;
  ort?: Ort;
  zeitfenster?: { von?: string; bis?: string; text?: string };
  titel?: string;
  kurz?: string;
  beschreibung?: string;
  buchung?: {
    status: BuchungStatus;
    anbieter?: string;
    preis?: Betrag;
    proPerson?: boolean;
    hinweis?: string;
  };
  ablauf: Programmpunkt[];
  checkliste: CheckItem[];
  /** geschätzte Kosten pro Person */
  kosten?: { von: Betrag; bis?: Betrag; text?: string };
  /** Ausweichplan, falls der Ausflug ausfällt */
  backup?: { titel: string; text?: string; kosten?: string };
}

export interface Programmpunkt {
  id: string;
  von?: string;
  bis?: string;
  ca?: boolean;
  text: string;
  ort?: Ort;
  nurZuZweit?: boolean;
}

export interface CheckItem {
  id: string;
  text: string;
  erledigt?: boolean;
  erledigtVon?: Person;
  /** ISO-Zeitpunkt der letzten Änderung dieses Punkts (Punkte werden einzeln abgeglichen) */
  geaendert?: string;
  /** in der App ergänzt: bleibt erhalten, wenn eine neue Fassung des Plans eingelesen wird */
  eigen?: boolean;
  /** gelöscht (bleibt als Grabstein, damit der Abgleich ihn nicht zurückholt) */
  geloescht?: true;
}

export interface Betrag {
  wert: number;
  waehrung: string;
}

// ---------- Gesamtzustand ----------

export interface Zustand {
  reisen: Reise[];
  wuensche: Wunsch[];
}

export const LEER: Zustand = { reisen: [], wuensche: [] };
