import { describe, expect, it } from 'vitest';
import type { PlanTag, Reise, Station, Wunsch } from '../core/typen';
import {
  istKreuzfahrt,
  leseNotizen,
  notizenListeLink,
  notizenMatchLink,
  notizenReiseLink,
  notizenTagLink,
  offenInNotizen,
  tagesTitel,
} from './notizen';
import { reise } from './test-hilfe';

const st = (id: string, anreise?: Station['anreise']): Station => ({ id, ort: { name: id, land: 'JAM', lat: 18, lng: -77 }, anreise, lieblingsorte: [] });
const tag = (id: string, datum: string, teil: Partial<PlanTag> = {}): PlanTag => ({ id, datum, art: 'landtag', ablauf: [], checkliste: [], ...teil });

const karibik: Reise = reise({
  id: 'karibik27',
  titel: 'Karibik-Kreuzfahrt AIDAdiva',
  stationen: [st('La Romana'), st('Ocho Rios', 'schiff'), st('Cozumel', 'schiff')],
});
const ocho = tag('karibik27-0208', '2027-02-08', { ort: { name: 'Ocho Rios', land: 'JAM' }, titel: 'Blue Hole' });

describe('Links nach Notizen', () => {
  it('Tag: Pfad, Reisetitel, Tagestitel und Kreuzfahrt, alles kodiert', () => {
    expect(notizenTagLink(karibik, ocho)).toBe(
      '/Notes/#/weltreise/karibik27/karibik27-0208?reise=Karibik-Kreuzfahrt%20AIDAdiva&kreuzfahrt=1&titel=Mo%2008.02.%20Ocho%20Rios',
    );
  });

  it('Reise, Vorbereitung und Packliste', () => {
    expect(notizenReiseLink(karibik)).toBe('/Notes/#/weltreise/karibik27?reise=Karibik-Kreuzfahrt%20AIDAdiva&kreuzfahrt=1');
    expect(notizenListeLink(karibik, 'packliste')).toBe('/Notes/#/weltreise/karibik27/packliste?reise=Karibik-Kreuzfahrt%20AIDAdiva&kreuzfahrt=1');
    const rom = reise({ id: 'rom 2027', titel: 'Rom & Neapel', stationen: [st('Rom'), st('Neapel', 'zug')] });
    expect(notizenListeLink(rom, 'vorbereitung')).toBe('/Notes/#/weltreise/rom%202027/vorbereitung?reise=Rom%20%26%20Neapel');
  });

  it('Tagestitel: Ort, sonst Seetag bzw. Ausflugstitel', () => {
    expect(tagesTitel(ocho)).toBe('Mo 08.02. Ocho Rios');
    expect(tagesTitel(tag('x', '2027-02-07', { art: 'seetag' }))).toBe('So 07.02. Seetag');
    expect(tagesTitel(tag('y', '2027-02-05', { titel: 'Anreise' }))).toBe('Fr 05.02. Anreise');
  });

  it('Kreuzfahrt erkannt über Schiffsabschnitte oder Seetage', () => {
    expect(istKreuzfahrt(karibik)).toBe(true);
    expect(istKreuzfahrt(reise({ stationen: [st('a'), st('b', 'flug'), st('c', 'schiff')] }))).toBe(false);
    expect(istKreuzfahrt(reise({ plan: { tage: [tag('s', '2027-02-07', { art: 'seetag' })] } }))).toBe(true);
  });

  it('Match', () => {
    const w: Wunsch = { id: 'w1', geaendert: '', geaendertVon: 'franzi', ziel: { name: 'Island', land: 'ISL' }, interesse: {} };
    expect(notizenMatchLink(w)).toBe('/Notes/#/neu?vorlage=reise&titel=Island&wunsch=w1');
  });
});

describe('Offene Punkte aus dem Notizen-Speicher', () => {
  const speicher = (wert: unknown) => ({ getItem: () => (wert === undefined ? null : JSON.stringify(wert)) });
  const stand = {
    kategorien: [],
    pins: [],
    listen: [
      { verknuepfung: { app: 'weltreise', reiseId: 'karibik27', tagId: 'karibik27-0208' }, punkte: [{}, { erledigt: true }, { geloescht: true }, {}] },
      { verknuepfung: { app: 'weltreise', reiseId: 'karibik27', tagId: 'packliste' }, punkte: [{}, {}, {}] },
      { verknuepfung: { app: 'weltreise', reiseId: 'karibik27', tagId: 'karibik27-0210' }, punkte: [{}], geloescht: true },
      { verknuepfung: { app: 'weltreise', reiseId: 'andere' }, punkte: [{}] },
      { punkte: [{}] },
    ],
  };

  it('zählt pro Tag, pro fester Liste und für die ganze Reise', () => {
    const z = leseNotizen(speicher(stand));
    expect(offenInNotizen(z, 'karibik27', 'karibik27-0208')).toBe(2);
    expect(offenInNotizen(z, 'karibik27', 'packliste')).toBe(3);
    expect(offenInNotizen(z, 'karibik27')).toBe(5);
  });

  it('ohne Speicher (iPhone) oder ohne verbundene Liste: keine Zahl', () => {
    expect(offenInNotizen(leseNotizen(speicher(undefined)), 'karibik27')).toBeUndefined();
    expect(offenInNotizen(leseNotizen({ getItem: () => 'kaputt{' }), 'karibik27')).toBeUndefined();
    expect(offenInNotizen(leseNotizen(speicher(stand)), 'karibik27', 'karibik27-0210')).toBeUndefined();
    expect(offenInNotizen(leseNotizen(speicher(stand)), 'karibik27', 'vorbereitung')).toBeUndefined();
  });
});
