import { describe, expect, it } from 'vitest';
import type { Reise } from '../core/typen';
import { zusammenfuehren } from './merge';
import { reise } from './test-hilfe';
import {
  alleLieblingsorte,
  ausgabeLoeschen,
  ausgabeSetzen,
  ausgabenUebersicht,
  lieblingsortSetzen,
  tagebuchLoeschen,
  tagebuchNachTag,
  tagebuchSetzen,
} from './unterwegs';

const T = (h: number) => new Date(`2026-12-01T${String(h).padStart(2, '0')}:00:00Z`);
const mit = (r: Reise, h: number): Reise => ({ ...r, geaendert: T(h).toISOString() });

describe('Ausgaben', () => {
  const basis = reise({ id: 'r', plan: { tage: [], waehrung: { basis: 'EUR', kurse: { USD: 0.9 } } } });
  it('Summen in Euro, je Kategorie und Person, Ausgleich halbe-halbe', () => {
    let r = ausgabeSetzen(basis, { id: 'a1', text: 'Taxi', betrag: { wert: 100, waehrung: 'USD' }, kategorie: 'transport', von: 'philipp' });
    r = ausgabeSetzen(r, { id: 'a2', text: 'Abendessen', betrag: { wert: 60, waehrung: 'EUR' }, kategorie: 'essen', von: 'franzi' });
    r = ausgabeSetzen(r, { id: 'a3', text: 'Markt', betrag: { wert: 500, waehrung: 'JMD' }, von: 'franzi' });
    r = ausgabeSetzen(r, { id: 'a4', text: 'Falsch', betrag: { wert: 999, waehrung: 'EUR' } });
    r = ausgabeLoeschen(r, 'a4');
    const u = ausgabenUebersicht(r);
    expect(u.ausgaben).toHaveLength(3);
    expect(u.summe).toBeCloseTo(150);
    expect(u.ohneKurs).toEqual({ JMD: 500 });
    expect(u.proKategorie.map((k) => k.id)).toEqual(['transport', 'essen']);
    expect(u.proPerson).toEqual({ franzi: 60, philipp: 90 });
    expect(u.ausgleich).toEqual({ von: 'franzi', an: 'philipp', betrag: 15 });
  });

  it('gleichzeitig auf beiden Handys erfasst: beide Ausgaben bleiben', () => {
    const franzi = mit(ausgabeSetzen(basis, { id: 'f', text: 'Eis', betrag: { wert: 5, waehrung: 'EUR' } }, T(2)), 2);
    const philipp = mit(ausgabeSetzen(basis, { id: 'p', text: 'Bus', betrag: { wert: 3, waehrung: 'EUR' } }, T(3)), 3);
    const r = zusammenfuehren({ reisen: [franzi], wuensche: [] }, { reisen: [philipp], wuensche: [] }).zustand.reisen[0];
    expect(r.budget!.ausgaben.map((a) => a.id).sort()).toEqual(['f', 'p']);
  });
});

describe('Tagebuch', () => {
  it('gruppiert nach Tag, neueste zuerst; Löschen und gleichzeitiges Schreiben', () => {
    const basis = reise({ id: 't' });
    const a = mit(tagebuchSetzen(basis, { id: 'e1', datum: '2027-02-08', von: 'franzi', text: 'Wasserfall!' }, T(2)), 2);
    const b = mit(tagebuchSetzen(basis, { id: 'e2', datum: '2027-02-10', von: 'philipp', text: 'Pyramide' }, T(3)), 3);
    let r = zusammenfuehren({ reisen: [a], wuensche: [] }, { reisen: [b], wuensche: [] }).zustand.reisen[0];
    expect(tagebuchNachTag(r).map((g) => g.datum)).toEqual(['2027-02-10', '2027-02-08']);
    r = tagebuchLoeschen(r, 'e1', T(4));
    expect(tagebuchNachTag(r).map((g) => g.datum)).toEqual(['2027-02-10']);
  });
});

describe('Lieblingsorte', () => {
  it('pro Station, gleichzeitig ergänzt bleiben beide', () => {
    const basis = reise({ id: 'l', laender: ['JAM'] });
    const sid = basis.stationen[0].id;
    const a = mit(lieblingsortSetzen(basis, sid, { id: 'o1', name: 'Scotchies', kategorie: 'essen' }, T(2)), 2);
    const b = mit(lieblingsortSetzen(basis, sid, { id: 'o2', name: 'Doctor’s Cave Beach', kategorie: 'strand' }, T(3)), 3);
    const r = zusammenfuehren({ reisen: [a], wuensche: [] }, { reisen: [b], wuensche: [] }).zustand.reisen[0];
    expect(alleLieblingsorte(r).map((x) => x.ort.name).sort()).toEqual(['Doctor’s Cave Beach', 'Scotchies']);
  });
});
