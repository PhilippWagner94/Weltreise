import type { Betrag, CheckItem, Person, PlanTag, Programmpunkt, Reise, Reiseplan } from '../core/typen';

const WOCHENTAG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

/** „Mo 08.02.“ */
export function tagLabel(datum: string): string {
  const d = new Date(datum + 'T12:00:00');
  return `${WOCHENTAG[d.getDay()]} ${datum.slice(8, 10)}.${datum.slice(5, 7)}.`;
}

/** Lokales Datum als ISO-Tag (nicht UTC, sonst springt der Tag um Mitternacht falsch). */
export function isoTag(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function uhrzeit(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Liegezeit als Text: Uhrzeiten plus Zusatz („08:00–16:00 · Tender“). Enthält der Zusatz die Zeiten schon, nur der Zusatz. */
export function zeitfensterText(t: PlanTag): string {
  const z = t.zeitfenster;
  if (!z) return '';
  const zeiten = z.von && z.bis ? `${z.von}–${z.bis}` : (z.von ?? z.bis ?? '');
  if (!z.text) return zeiten;
  if ((z.von && z.text.includes(z.von)) || (z.bis && z.text.includes(z.bis)) || !zeiten) return z.text;
  return `${zeiten} · ${z.text}`;
}

/** Zusatz ohne die vorangestellten Uhrzeiten (für das Bearbeiten-Formular). */
export function zeitfensterZusatz(t: PlanTag): string {
  const z = t.zeitfenster;
  if (!z?.text) return '';
  const zeiten = z.von && z.bis ? `${z.von}–${z.bis}` : '';
  return zeiten && z.text.startsWith(zeiten) ? z.text.slice(zeiten.length).replace(/^\s*·\s*/, '') : z.text;
}

export function punktZeit(p: Programmpunkt): string {
  const t = p.von && p.bis ? `${p.von}–${p.bis}` : (p.von ?? '');
  return p.ca && t ? `ca. ${t}` : t;
}

// ---------- Offene Punkte ----------

/** Punkte ohne Grabsteine. */
export function sichtbar(items: CheckItem[] = []): CheckItem[] {
  return items.filter((c) => !c.geloescht);
}

export type Bereich = { art: 'tag'; tagId: string } | { art: 'vorbereitung' } | { art: 'packliste' };

export interface OffenerPunkt {
  bereich: Bereich;
  item: CheckItem;
  /** z. B. „Mo 08.02. Ocho Rios“ oder „Vorbereitung“ */
  wo: string;
}

export function offenePunkte(r: Reise): OffenerPunkt[] {
  const aus: OffenerPunkt[] = [];
  for (const item of sichtbar(r.plan?.vorbereitung)) if (!item.erledigt) aus.push({ bereich: { art: 'vorbereitung' }, item, wo: 'Vorbereitung' });
  for (const t of r.plan?.tage ?? []) {
    for (const item of sichtbar(t.checkliste)) {
      if (!item.erledigt) aus.push({ bereich: { art: 'tag', tagId: t.id }, item, wo: `${tagLabel(t.datum)} ${t.ort?.name ?? t.titel ?? ''}`.trim() });
    }
  }
  for (const item of sichtbar(r.packliste)) if (!item.erledigt) aus.push({ bereich: { art: 'packliste' }, item, wo: 'Packliste' });
  return aus;
}

/** Tage mit noch nicht fester Buchung. */
export function offeneBuchungen(r: Reise): PlanTag[] {
  return (r.plan?.tage ?? []).filter((t) => t.buchung && (t.buchung.status === 'angefragt' || t.buchung.status === 'offen'));
}

/** Ändert die Liste eines Bereichs (Tag, Vorbereitung oder Packliste). */
export function aendereListe(r: Reise, bereich: Bereich, f: (liste: CheckItem[]) => CheckItem[]): Reise {
  if (bereich.art === 'packliste') return { ...r, packliste: f(r.packliste) };
  const plan = r.plan ?? { tage: [] };
  if (bereich.art === 'vorbereitung') return { ...r, plan: { ...plan, vorbereitung: f(plan.vorbereitung ?? []) } };
  return { ...r, plan: { ...plan, tage: plan.tage.map((t) => (t.id === bereich.tagId ? { ...t, checkliste: f(t.checkliste) } : t)) } };
}

/** Setzt einen Checklisten-Punkt (mit Zeitstempel, damit der Abgleich ihn einzeln zusammenführt). */
export function setzeHaken(r: Reise, bereich: Bereich, itemId: string, erledigt: boolean, wer: Person, jetzt = new Date()): Reise {
  return aendereListe(r, bereich, (liste) =>
    liste.map((c) => (c.id === itemId ? { ...c, erledigt, erledigtVon: erledigt ? wer : undefined, geaendert: jetzt.toISOString() } : c)),
  );
}

/** Neuer Punkt, in der App ergänzt. */
export function punktHinzufuegen(r: Reise, bereich: Bereich, id: string, text: string, jetzt = new Date()): Reise {
  return aendereListe(r, bereich, (liste) => [...liste, { id, text, eigen: true, geaendert: jetzt.toISOString() }]);
}

/** Text ändern oder löschen (Löschen als Grabstein). */
export function punktAendern(r: Reise, bereich: Bereich, itemId: string, text: string | null, jetzt = new Date()): Reise {
  return aendereListe(r, bereich, (liste) =>
    liste.map((c) =>
      c.id !== itemId ? c : text === null ? { ...c, geloescht: true as const, geaendert: jetzt.toISOString() } : { ...c, text, geaendert: jetzt.toISOString() },
    ),
  );
}

// ---------- Kosten ----------

export function inEuro(b: Betrag, plan?: Reiseplan): number | undefined {
  if (b.waehrung === 'EUR') return b.wert;
  const kurs = plan?.waehrung?.kurse[b.waehrung];
  return kurs ? b.wert * kurs : undefined;
}

export interface KostenZeile {
  tag: PlanTag;
  /** pro Person in Euro */
  von: number;
  bis: number;
  fest: boolean;
}

/** Kosten pro Person in Euro: gebuchte Preise sind fest, sonst die Schätzung. */
export function kosten(plan: Reiseplan): { zeilen: KostenZeile[]; von: number; bis: number; personen: number } {
  const zeilen: KostenZeile[] = [];
  for (const t of plan.tage) {
    const schaetzungVon = t.kosten ? inEuro(t.kosten.von, plan) : undefined;
    const schaetzungBis = t.kosten?.bis ? inEuro(t.kosten.bis, plan) : schaetzungVon;
    if (schaetzungVon !== undefined) {
      zeilen.push({ tag: t, von: schaetzungVon, bis: schaetzungBis ?? schaetzungVon, fest: t.buchung?.status === 'gebucht' && schaetzungVon === schaetzungBis });
      continue;
    }
    const preis = t.buchung?.preis ? inEuro(t.buchung.preis, plan) : undefined;
    if (preis !== undefined) {
      const pp = t.buchung?.proPerson ? preis : preis / (plan.personenAnzahl ?? 2);
      zeilen.push({ tag: t, von: pp, bis: pp, fest: t.buchung?.status === 'gebucht' });
    }
  }
  return {
    zeilen,
    von: zeilen.reduce((s, z) => s + z.von, 0),
    bis: zeilen.reduce((s, z) => s + z.bis, 0),
    personen: plan.personenAnzahl ?? 2,
  };
}

// ---------- Heute ----------

export interface HeuteInfo {
  reise: Reise;
  tag: PlanTag;
  /** nächster Programmpunkt ab der aktuellen Uhrzeit */
  naechster?: Programmpunkt;
  morgen?: PlanTag;
  offen: number;
}

/** Findet den heutigen Plantag einer geplanten oder laufenden Reise. */
export function heute(reisen: Reise[], jetzt = new Date()): HeuteInfo | undefined {
  const tag = isoTag(jetzt);
  const zeit = uhrzeit(jetzt);
  for (const r of reisen) {
    if (r.geloescht || !r.plan) continue;
    const i = r.plan.tage.findIndex((t) => t.datum === tag);
    if (i < 0) continue;
    const t = r.plan.tage[i];
    const naechster = t.ablauf.find((p) => (p.bis ?? p.von ?? '99:99') >= zeit);
    return { reise: r, tag: t, naechster, morgen: r.plan.tage[i + 1], offen: sichtbar(t.checkliste).filter((c) => !c.erledigt).length };
  }
  return undefined;
}

/** Nächste Reise mit Plan in der Zukunft und Tage bis dahin. */
export function naechsteMitPlan(reisen: Reise[], jetzt = new Date()): { reise: Reise; tage: number } | undefined {
  const heuteIso = isoTag(jetzt);
  const kandidaten = reisen
    .filter((r) => !r.geloescht && r.plan?.tage.length)
    .map((r) => ({ reise: r, start: r.von ?? r.plan!.tage[0].datum }))
    .filter((x) => x.start > heuteIso)
    .sort((a, b) => a.start.localeCompare(b.start));
  const n = kandidaten[0];
  if (!n) return undefined;
  const tage = Math.round((new Date(n.start + 'T12:00:00').getTime() - new Date(heuteIso + 'T12:00:00').getTime()) / 86400000);
  return { reise: n.reise, tage };
}

// ---------- Vorschau beim Einlesen ----------

export interface PlanAenderung {
  neu: number;
  geaendert: number;
  entfernt: number;
}

/** Was ändert sich an den Tagen eines Plans? (Häkchen zählen nicht.) */
export function planAenderung(alt: Reiseplan | undefined, neu: Reiseplan | undefined): PlanAenderung {
  const ohneHaken = (t: PlanTag) => JSON.stringify({ ...t, checkliste: t.checkliste.map((c) => c.text) });
  const a = new Map((alt?.tage ?? []).map((t) => [t.id, ohneHaken(t)]));
  const n = new Map((neu?.tage ?? []).map((t) => [t.id, ohneHaken(t)]));
  let neuZ = 0;
  let geaendert = 0;
  for (const [id, x] of n) {
    if (!a.has(id)) neuZ++;
    else if (a.get(id) !== x) geaendert++;
  }
  const entfernt = [...a.keys()].filter((id) => !n.has(id)).length;
  return { neu: neuZ, geaendert, entfernt };
}
