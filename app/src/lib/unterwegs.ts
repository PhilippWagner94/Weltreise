import type { Ausgabe, AusgabeKategorie, Eintrag, Lieblingsort, LieblingsortKategorie, Person, Reise, TagebuchEintrag } from '../core/typen';
import { inEuro } from './reiseplan';

// Ausgaben, Tagebuch und Lieblingsorte: alles, was unterwegs in der App entsteht.

export const AUSGABE_KATEGORIEN: { id: AusgabeKategorie; icon: string; label: string }[] = [
  { id: 'unterkunft', icon: '🛏️', label: 'Unterkunft' },
  { id: 'transport', icon: '🚕', label: 'Transport' },
  { id: 'essen', icon: '🍽️', label: 'Essen & Trinken' },
  { id: 'aktivitaet', icon: '🎟️', label: 'Ausflüge & Eintritt' },
  { id: 'einkauf', icon: '🛍️', label: 'Einkäufe' },
  { id: 'sonstiges', icon: '💶', label: 'Sonstiges' },
];

export const LIEBLINGS_KATEGORIEN: { id: LieblingsortKategorie; icon: string; label: string }[] = [
  { id: 'essen', icon: '🍽️', label: 'Essen' },
  { id: 'cafe', icon: '☕', label: 'Café' },
  { id: 'bar', icon: '🍹', label: 'Bar' },
  { id: 'unterkunft', icon: '🛏️', label: 'Unterkunft' },
  { id: 'strand', icon: '🏖️', label: 'Strand' },
  { id: 'natur', icon: '🌿', label: 'Natur' },
  { id: 'aussicht', icon: '🌄', label: 'Aussicht' },
  { id: 'kultur', icon: '🏛️', label: 'Kultur' },
  { id: 'sonstiges', icon: '⭐', label: 'Sonstiges' },
];

export const kategorieIcon = (k?: AusgabeKategorie) => AUSGABE_KATEGORIEN.find((x) => x.id === k)?.icon ?? '💶';
export const lieblingsIcon = (k: LieblingsortKategorie) => LIEBLINGS_KATEGORIEN.find((x) => x.id === k)?.icon ?? '⭐';

/** Ohne Grabsteine. */
export function aktiv<T extends Eintrag>(l: T[] = []): T[] {
  return l.filter((x) => !x.geloescht);
}

/** Eintrag anlegen oder ersetzen, mit Zeitstempel. */
function setze<T extends Eintrag>(liste: T[] = [], e: T, jetzt: Date): T[] {
  const neu = { ...e, geaendert: jetzt.toISOString() };
  return liste.some((x) => x.id === e.id) ? liste.map((x) => (x.id === e.id ? neu : x)) : [...liste, neu];
}
function loesche<T extends Eintrag>(liste: T[] = [], id: string, jetzt: Date): T[] {
  return liste.map((x) => (x.id === id ? { ...x, geloescht: true as const, geaendert: jetzt.toISOString() } : x));
}

export function ausgabeSetzen(r: Reise, a: Ausgabe, jetzt = new Date()): Reise {
  return { ...r, budget: { ...(r.budget ?? {}), ausgaben: setze(r.budget?.ausgaben, a, jetzt) } };
}
export function ausgabeLoeschen(r: Reise, id: string, jetzt = new Date()): Reise {
  return { ...r, budget: { ...(r.budget ?? {}), ausgaben: loesche(r.budget?.ausgaben, id, jetzt) } };
}
export function budgetSetzen(r: Reise, geplant: number | undefined): Reise {
  return { ...r, budget: { ausgaben: r.budget?.ausgaben ?? [], geplant } };
}

export function tagebuchSetzen(r: Reise, e: TagebuchEintrag, jetzt = new Date()): Reise {
  return { ...r, tagebuch: setze(r.tagebuch, e, jetzt) };
}
export function tagebuchLoeschen(r: Reise, id: string, jetzt = new Date()): Reise {
  return { ...r, tagebuch: loesche(r.tagebuch, id, jetzt) };
}

export function lieblingsortSetzen(r: Reise, stationId: string, l: Lieblingsort, jetzt = new Date()): Reise {
  return { ...r, stationen: r.stationen.map((s) => (s.id === stationId ? { ...s, lieblingsorte: setze(s.lieblingsorte, l, jetzt) } : s)) };
}
export function lieblingsortLoeschen(r: Reise, stationId: string, id: string, jetzt = new Date()): Reise {
  return { ...r, stationen: r.stationen.map((s) => (s.id === stationId ? { ...s, lieblingsorte: loesche(s.lieblingsorte, id, jetzt) } : s)) };
}

/** Alle Lieblingsorte einer Reise mit ihrer Station. */
export function alleLieblingsorte(r: Reise): { stationId: string; station: string; ort: Lieblingsort }[] {
  return r.stationen.flatMap((s) => aktiv(s.lieblingsorte).map((ort) => ({ stationId: s.id, station: s.ort.name, ort })));
}

export interface AusgabenUebersicht {
  ausgaben: Ausgabe[];
  /** Summe in Euro (nur umrechenbare Beträge) */
  summe: number;
  /** Beträge in Währungen ohne Kurs */
  ohneKurs: Record<string, number>;
  proKategorie: { id: AusgabeKategorie; summe: number }[];
  proPerson: Record<Person, number>;
  /** Ausgleich zwischen Franzi und Philipp (wer wem wie viel schuldet), wenn beide gezahlt haben */
  ausgleich?: { von: Person; an: Person; betrag: number };
  budget?: number;
}

export function ausgabenUebersicht(r: Reise): AusgabenUebersicht {
  const ausgaben = aktiv(r.budget?.ausgaben).sort((a, b) => (b.datum ?? '').localeCompare(a.datum ?? '') || (b.geaendert ?? '').localeCompare(a.geaendert ?? ''));
  let summe = 0;
  const ohneKurs: Record<string, number> = {};
  const kat = new Map<AusgabeKategorie, number>();
  const proPerson: Record<Person, number> = { franzi: 0, philipp: 0 };
  for (const a of ausgaben) {
    const eur = inEuro(a.betrag, r.plan);
    if (eur === undefined) {
      ohneKurs[a.betrag.waehrung] = (ohneKurs[a.betrag.waehrung] ?? 0) + a.betrag.wert;
      continue;
    }
    summe += eur;
    const k = a.kategorie ?? 'sonstiges';
    kat.set(k, (kat.get(k) ?? 0) + eur);
    if (a.von) proPerson[a.von] += eur;
  }
  // Ausgleich bei halbe-halbe: wer mehr bezahlt hat, bekommt die Hälfte der Differenz
  const differenz = proPerson.franzi - proPerson.philipp;
  const ausgleich =
    Math.abs(differenz) < 1
      ? undefined
      : differenz > 0
        ? { von: 'philipp' as Person, an: 'franzi' as Person, betrag: differenz / 2 }
        : { von: 'franzi' as Person, an: 'philipp' as Person, betrag: -differenz / 2 };
  return {
    ausgaben,
    summe,
    ohneKurs,
    proKategorie: AUSGABE_KATEGORIEN.map((k) => ({ id: k.id, summe: kat.get(k.id) ?? 0 })).filter((k) => k.summe > 0).sort((a, b) => b.summe - a.summe),
    proPerson,
    ausgleich,
    budget: r.budget?.geplant,
  };
}

/** Tagebuch, nach Datum gruppiert (neueste zuerst). */
export function tagebuchNachTag(r: Reise): { datum: string; eintraege: TagebuchEintrag[] }[] {
  const m = new Map<string, TagebuchEintrag[]>();
  for (const e of aktiv(r.tagebuch)) m.set(e.datum, [...(m.get(e.datum) ?? []), e]);
  return [...m]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([datum, eintraege]) => ({ datum, eintraege: eintraege.sort((a, b) => (a.geaendert ?? '').localeCompare(b.geaendert ?? '')) }));
}
