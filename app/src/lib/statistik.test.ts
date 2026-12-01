import { describe, expect, it } from 'vitest';
import { berechneStatistik } from './statistik';
import { reise } from './test-hilfe';

const JETZT = new Date('2026-12-01T12:00:00Z');

describe('berechneStatistik', () => {
  const s = berechneStatistik(
    [
      reise({ laender: ['DEU'], personen: ['franzi'], jahr: 1996 }),
      reise({ laender: ['DEU'], personen: ['philipp'], jahr: 1994 }),
      reise({ laender: ['ITA', 'VAT'], personen: ['franzi', 'philipp'], jahr: 2019 }),
      reise({ laender: ['EGY'], personen: ['franzi'], jahr: 2007 }),
      reise({ laender: ['EGY'], personen: ['philipp'] }), // ohne Jahr
      reise({ laender: ['GRL'], personen: ['philipp'], jahr: 2019 }), // Grönland: Land, aber kein Staat
      reise({ laender: ['JPN'], status: 'geplant', von: '2027-04-01' }),
      reise({ laender: ['JAM'], status: 'geplant', von: '2027-02-05', titel: 'Karibik' }),
      reise({ laender: ['FRA'], geloescht: true, jahr: 2001 }),
    ],
    JETZT,
  );

  it('zählt Länder und Staaten je Person, zusammen zählt für beide', () => {
    expect(s.laender).toEqual({ gesamt: 5, zusammen: 2, franzi: 4, philipp: 5 });
    expect(s.staaten).toEqual({ gesamt: 4, zusammen: 2, franzi: 4, philipp: 4 });
    expect(s.staatenGesamt).toBeGreaterThan(190);
  });

  it('Kontinente', () => {
    const europa = s.kontinente.find((k) => k.name === 'Europa')!;
    expect(europa.besucht).toEqual({ gesamt: 3, zusammen: 2, franzi: 3, philipp: 3 });
    expect(s.fehlendeKontinente).toEqual(['Asien', 'Südamerika', 'Ozeanien', 'Antarktis']);
  });

  it('neue Länder pro Jahr, lückenlos und kumuliert', () => {
    expect(s.jahre[0].jahr).toBe(1994);
    expect(s.jahre.at(-1)!.jahr).toBe(2019);
    expect(s.jahre).toHaveLength(26);
    const j2019 = s.jahre.find((j) => j.jahr === 2019)!;
    expect(j2019.neu).toEqual({ gesamt: 3, zusammen: 2, franzi: 2, philipp: 3 });
    expect(j2019.summe.franzi).toBe(4);
    expect(s.ohneJahr).toEqual({ gesamt: 0, zusammen: 0, franzi: 0, philipp: 1 }); // Ägypten: Philipps Besuch ohne Jahr
    expect(s.jahre.at(-1)!.summe.philipp).toBe(4);
    expect(s.bestesJahr).toEqual({ jahr: 2019, anzahl: 3 });
  });

  it('Reisen, Rekorde und nächste Reise', () => {
    expect(s.reisen).toEqual({ war: 6, zusammen: 1, franzi: 2, philipp: 3, geplant: 2 });
    expect(s.meisteLaender?.anzahl).toBe(2);
    expect(s.erstesGemeinsames).toEqual({ land: 'Italien', jahr: 2019 });
    expect(s.naechsteReise).toMatchObject({ titel: 'Karibik', tage: 66 });
    expect(s.ueberschneidung).toEqual({ franzi: 4, franziAuchPhilipp: 4, philipp: 5, philippAuchFranzi: 4 });
  });

  it('Extrempunkte über die Landesmitte, wenn keine Orte eingetragen sind', () => {
    expect(s.extreme?.nord.name).toBe('Grönland');
    expect(s.extreme?.sued.name).toBe('Ägypten');
  });

  it('leere Daten', () => {
    const leer = berechneStatistik([], JETZT);
    expect(leer.laender.gesamt).toBe(0);
    expect(leer.jahre).toEqual([]);
    expect(leer.extreme).toBeUndefined();
  });
});
