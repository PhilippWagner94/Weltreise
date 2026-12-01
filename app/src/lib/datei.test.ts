import { describe, expect, it } from 'vitest';
import { alsDatei, DateiFehler, leseDatei } from './datei';
import { alteListeUmwandeln } from './alteListe';
import { landNachName, sucheLaender } from '../data/laender';
import { reise } from './test-hilfe';

describe('Sync-Datei', () => {
  it('schreibt und liest denselben Zustand', () => {
    const z = { reisen: [reise({ id: 'a' })], wuensche: [] };
    const text = JSON.stringify(alsDatei(z, 'franzi', new Date('2026-12-01T12:00:00Z')));
    expect(leseDatei(text)).toEqual(z);
  });

  it('ergänzt fehlende Listen (z. B. in von Claude erzeugten Plan-Dateien)', () => {
    const text = JSON.stringify({
      format: 'weltreise',
      version: 1,
      reisen: [{ id: 'k', geaendert: '2026-12-01T00:00:00Z', titel: 'Karibik', status: 'geplant', personen: ['franzi', 'philipp'], stationen: [{ id: 's', ort: { name: 'Ocho Rios', land: 'JAM' } }], plan: { tage: [{ id: 't', datum: '2027-02-08', art: 'landtag' }] } }],
    });
    const z = leseDatei(text);
    expect(z.wuensche).toEqual([]);
    expect(z.reisen[0].packliste).toEqual([]);
    expect(z.reisen[0].stationen[0].lieblingsorte).toEqual([]);
    expect(z.reisen[0].plan!.tage[0]).toMatchObject({ ablauf: [], checkliste: [] });
  });

  it('lehnt fremde oder kaputte Dateien verständlich ab', () => {
    expect(() => leseDatei('kein json')).toThrow(DateiFehler);
    expect(() => leseDatei('{"format":"anders"}')).toThrow('keine Weltreise-Datei');
    expect(() => leseDatei('{"format":"weltreise","version":2}')).toThrow('Version 2');
    expect(() => leseDatei('{"format":"weltreise","version":1,"reisen":[{"id":"x"}]}')).toThrow('unvollständig');
  });
});

describe('Länder', () => {
  it('findet Länder über den deutschen Namen, auch ohne Umlaute oder mit Alias', () => {
    expect(landNachName('Österreich')?.id).toBe('AUT');
    expect(landNachName('oesterreich')).toBeUndefined(); // Umschreibung wird bewusst nicht erraten
    expect(landNachName('Osterreich')?.id).toBe('AUT');
    expect(landNachName('Cayman Islands')?.id).toBe('CYM');
    expect(landNachName('Kaimaninseln')?.id).toBe('CYM');
  });

  it('Suche: Wortanfang zuerst', () => {
    expect(sucheLaender('jam')[0].name).toBe('Jamaika');
    expect(sucheLaender('domin').map((l) => l.id)).toEqual(expect.arrayContaining(['DOM', 'DMA']));
    expect(sucheLaender('')).toEqual([]);
  });
});

describe('alte Länderliste', () => {
  it('eine Reise pro Land und Spalte, Jahre werden übernommen', () => {
    const { reisen, unbekannt } = alteListeUmwandeln([
      { Land: 'Italien', Franzi: 2010, Philipp: 'x', Gemeinsam: '2019' },
      { Land: 'Jamaika', Geplant: 'x' },
      { Land: 'Atlantis', Franzi: 2000 },
      { Land: '' },
    ]);
    expect(unbekannt).toEqual(['Atlantis']);
    expect(reisen.map((r) => r.id)).toEqual(['alt-ITA-zusammen', 'alt-ITA-franzi', 'alt-ITA-philipp', 'alt-JAM-geplant']);
    expect(reisen[0]).toMatchObject({ personen: ['franzi', 'philipp'], jahr: 2019, status: 'war' });
    expect(reisen[2].jahr).toBeUndefined();
    expect(reisen[3].status).toBe('geplant');
  });

  it('überspringt Einzeleinträge mit demselben Jahr wie „Gemeinsam“', () => {
    const { reisen } = alteListeUmwandeln([{ Land: 'Oman', Franzi: 2026, Philipp: 2026, Gemeinsam: 2026 }, { Land: 'Japan', Geplant: 2027 }]);
    expect(reisen.map((r) => r.id)).toEqual(['alt-OMN-zusammen', 'alt-JPN-geplant']);
    expect(reisen[1].jahr).toBe(2027);
  });
});

describe('Plan-Datei von Claude', () => {
  it('gilt beim Einlesen als neueste Fassung', () => {
    const text = JSON.stringify({ format: 'weltreise', version: 1, von: 'claude', reisen: [{ id: 'k', geaendert: '2026-01-01T00:00:00.000Z', titel: 'Karibik', status: 'geplant', personen: [], stationen: [] }] });
    expect(leseDatei(text, new Date('2026-12-05T10:00:00Z')).reisen[0].geaendert).toBe('2026-12-05T10:00:00.000Z');
    const vomHandy = text.replace('"claude"', '"franzi"');
    expect(leseDatei(vomHandy).reisen[0].geaendert).toBe('2026-01-01T00:00:00.000Z');
  });
});
