import { describe, expect, it } from 'vitest';
import type { PlanTag, Reise } from '../core/typen';
import { zusammenfuehren } from './merge';
import { heute, kosten, naechsteMitPlan, offeneBuchungen, offenePunkte, planAenderung, punktAendern, punktHinzufuegen, setzeHaken, tagLabel } from './reiseplan';
import { reise } from './test-hilfe';

const tag = (id: string, datum: string, teil: Partial<PlanTag> = {}): PlanTag => ({ id, datum, art: 'landtag', ablauf: [], checkliste: [], ...teil });

function karibik(): Reise {
  return reise({
    id: 'k',
    status: 'geplant',
    von: '2027-02-05',
    geaendert: '2026-12-01T10:00:00.000Z',
    packliste: [{ id: 'p1', text: 'Wasserschuhe' }],
    plan: {
      personenAnzahl: 4,
      waehrung: { basis: 'EUR', kurse: { USD: 0.9 } },
      vorbereitung: [{ id: 'v1', text: '2 eSIMs besorgen' }],
      tage: [
        tag('t0', '2027-02-07', { art: 'seetag' }),
        tag('t1', '2027-02-08', {
          zeitfenster: { von: '08:00', bis: '16:00' },
          buchung: { status: 'gebucht', preis: { wert: 115, waehrung: 'USD' }, proPerson: true },
          kosten: { von: { wert: 125, waehrung: 'EUR' }, bis: { wert: 135, waehrung: 'EUR' } },
          ablauf: [
            { id: 'a1', von: '08:30', text: 'Abholung' },
            { id: 'a2', von: '09:00', bis: '11:30', text: 'Blue Hole' },
            { id: 'a3', von: '15:00', text: 'zurück am Schiff' },
          ],
          checkliste: [
            { id: 'c1', text: 'Anbieter angefragt', erledigt: true },
            { id: 'c2', text: 'Wasserschuhe' },
          ],
        }),
        tag('t2', '2027-02-10', { buchung: { status: 'gebucht', preis: { wert: 169.15, waehrung: 'EUR' }, proPerson: true } }),
        tag('t3', '2027-02-16', { buchung: { status: 'offen', preis: { wert: 275.6, waehrung: 'USD' } } }),
        tag('t4', '2027-02-11', { buchung: { status: 'angefragt' } }),
      ],
    },
  });
}

describe('Reiseplan', () => {
  it('tagLabel', () => {
    expect(tagLabel('2027-02-08')).toBe('Mo 08.02.');
    expect(tagLabel('2027-02-14')).toBe('So 14.02.');
  });

  it('offene Punkte und Buchungen', () => {
    const r = karibik();
    expect(offenePunkte(r).map((o) => `${o.wo}: ${o.item.text}`)).toEqual([
      'Vorbereitung: 2 eSIMs besorgen',
      'Mo 08.02.: Wasserschuhe',
      'Packliste: Wasserschuhe',
    ]);
    expect(offeneBuchungen(r).map((t) => t.id)).toEqual(['t3', 't4']);
  });

  it('Abhaken setzt Zeitstempel und Person, und übersteht den Abgleich', () => {
    const r = karibik();
    const jetzt = new Date('2026-12-02T08:00:00Z');
    const franzi = { ...setzeHaken(r, { art: 'tag', tagId: 't1' }, 'c2', true, 'franzi', jetzt), geaendert: '2026-12-02T08:00:00.000Z' };
    const c2 = franzi.plan!.tage[1].checkliste[1];
    expect(c2).toMatchObject({ erledigt: true, erledigtVon: 'franzi', geaendert: '2026-12-02T08:00:00.000Z' });
    // Philipp liest danach eine neue Fassung des Plans ein (neuere Reise, ohne Häkchen)
    const neuerPlan: Reise = { ...karibik(), titel: 'Karibik v2', geaendert: '2026-12-03T08:00:00.000Z' };
    const e = zusammenfuehren({ reisen: [franzi], wuensche: [] }, { reisen: [neuerPlan], wuensche: [] });
    const r2 = e.zustand.reisen[0];
    expect(r2.titel).toBe('Karibik v2');
    expect(r2.plan!.tage[1].checkliste[1].erledigt).toBe(true);
    // Vorbereitung und Packliste ebenso
    const v = setzeHaken(setzeHaken(r, { art: 'vorbereitung' }, 'v1', true, 'philipp'), { art: 'packliste' }, 'p1', true, 'philipp');
    expect(v.plan!.vorbereitung![0].erledigt).toBe(true);
    expect(v.packliste[0].erledigt).toBe(true);
  });

  it('Kosten pro Person in Euro: Schätzung vor Buchungspreis, Gesamtpreise durch Personenzahl', () => {
    const k = kosten(karibik().plan!);
    expect(k.zeilen.map((z) => [z.tag.id, Math.round(z.von), Math.round(z.bis), z.fest])).toEqual([
      ['t1', 125, 135, false],
      ['t2', 169, 169, true],
      ['t3', 62, 62, false],
    ]);
    expect(Math.round(k.von)).toBe(356);
    expect(k.personen).toBe(4);
  });

  it('Heute: Tag und nächster Programmpunkt', () => {
    const h = heute([karibik()], new Date(2027, 1, 8, 10, 15));
    expect(h?.tag.id).toBe('t1');
    expect(h?.naechster?.id).toBe('a2'); // läuft noch bis 11:30
    expect(h?.morgen?.id).toBe('t2');
    expect(h?.offen).toBe(1);
    expect(heute([karibik()], new Date(2027, 1, 8, 16, 0))?.naechster).toBeUndefined();
    expect(heute([karibik()], new Date(2027, 2, 1))).toBeUndefined();
  });

  it('Countdown bis zur nächsten Reise mit Plan', () => {
    expect(naechsteMitPlan([karibik()], new Date(2026, 11, 1, 9))).toMatchObject({ tage: 66 });
    expect(naechsteMitPlan([karibik()], new Date(2027, 1, 6))).toBeUndefined();
  });

  it('planAenderung ignoriert Häkchen', () => {
    const alt = karibik().plan!;
    const abgehakt = setzeHaken(karibik(), { art: 'tag', tagId: 't1' }, 'c2', true, 'franzi').plan!;
    expect(planAenderung(alt, abgehakt)).toEqual({ neu: 0, geaendert: 0, entfernt: 0 });
    const neu = { ...alt, tage: [...alt.tage.slice(1).map((t) => (t.id === 't2' ? { ...t, titel: 'Chichén Itzá' } : t)), tag('t9', '2027-02-20')] };
    expect(planAenderung(alt, neu)).toEqual({ neu: 1, geaendert: 1, entfernt: 1 });
    expect(planAenderung(undefined, alt)).toEqual({ neu: 5, geaendert: 0, entfernt: 0 });
  });
});

describe('Punkte in der App ergänzen, ändern, löschen', () => {
  const T = (h: number) => new Date(`2026-12-0${h}T10:00:00Z`);
  it('eigene Punkte überleben das Einlesen einer neuen Plan-Fassung', () => {
    const lokal = { ...punktHinzufuegen(karibik(), { art: 'tag', tagId: 't1' }, 'neu1', 'Bargeld für Trinkgeld', T(2)), geaendert: T(2).toISOString() };
    const import2: Reise = { ...karibik(), titel: 'v2', geaendert: T(3).toISOString() };
    const r = zusammenfuehren({ reisen: [lokal], wuensche: [] }, { reisen: [import2], wuensche: [] }).zustand.reisen[0];
    expect(r.titel).toBe('v2');
    expect(r.plan!.tage[1].checkliste.map((c) => c.id)).toEqual(['c1', 'c2', 'neu1']);
  });

  it('Löschen und Umbenennen setzen sich durch, auch gegen eine ältere Fassung', () => {
    let lokal = punktAendern(karibik(), { art: 'tag', tagId: 't1' }, 'c2', null, T(4));
    lokal = punktAendern(lokal, { art: 'vorbereitung' }, 'v1', '1 eSIM reicht', T(4));
    lokal = { ...lokal, geaendert: T(1).toISOString() }; // ältere Reise …
    const fremd: Reise = { ...karibik(), geaendert: T(3).toISOString() }; // … gegen neueren Import
    const r = zusammenfuehren({ reisen: [lokal], wuensche: [] }, { reisen: [fremd], wuensche: [] }).zustand.reisen[0];
    expect(r.plan!.tage[1].checkliste.find((c) => c.id === 'c2')?.geloescht).toBe(true);
    expect(r.plan!.vorbereitung![0].text).toBe('1 eSIM reicht');
    expect(offenePunkte(r).map((o) => o.item.text)).toEqual(['1 eSIM reicht', 'Wasserschuhe']);
  });

  it('gelöschte eigene Punkte kommen nicht zurück', () => {
    const mit = punktHinzufuegen(karibik(), { art: 'packliste' }, 'e1', 'Ladekabel', T(2));
    const geloescht = { ...punktAendern(mit, { art: 'packliste' }, 'e1', null, T(3)), geaendert: T(3).toISOString() };
    const r = zusammenfuehren({ reisen: [geloescht], wuensche: [] }, { reisen: [{ ...mit, geaendert: T(2).toISOString() }], wuensche: [] }).zustand.reisen[0];
    expect(r.packliste.find((c) => c.id === 'e1')?.geloescht).toBe(true);
    expect(r.packliste.filter((c) => c.id === 'e1')).toHaveLength(1);
  });
});

describe('zeitfensterText', () => {
  const t = (z: PlanTag['zeitfenster']) => tag('x', '2027-02-11', { zeitfenster: z });
  it('kombiniert Zeiten und Zusatz, ohne doppelt', async () => {
    const { zeitfensterText, zeitfensterZusatz } = await import('./reiseplan');
    expect(zeitfensterText(t({ von: '10:30', bis: '19:30', text: '10:30–19:30 · Tender' }))).toBe('10:30–19:30 · Tender');
    expect(zeitfensterZusatz(t({ von: '10:30', bis: '19:30', text: '10:30–19:30 · Tender' }))).toBe('Tender');
    // nach dem Bearbeiten: neue Zeiten, Zusatz bleibt
    expect(zeitfensterText(t({ von: '11:00', bis: '19:30', text: 'Tender' }))).toBe('11:00–19:30 · Tender');
    expect(zeitfensterText(t({ bis: '22:00', text: 'Ablegen 22:00' }))).toBe('Ablegen 22:00');
    expect(zeitfensterText(t({ von: '08:00', bis: '16:00' }))).toBe('08:00–16:00');
  });
});
