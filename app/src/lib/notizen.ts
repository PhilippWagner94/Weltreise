import type { PlanTag, Reise, Wunsch } from '../core/typen';
import { tagLabel } from './reiseplan';
import { routenOrte } from './route';

// Verbindung zur Notizen-App (Repo PhilippWagner94/Notes, docs/VERBINDUNG-WELTREISE.md).
// Notizen hält alle Abhak-Listen; Weltreise verlinkt nur dorthin und liest offene Punkte mit, wenn es kann.
// Beide Apps liegen unter philippwagner94.github.io, Links sind deshalb einfache Pfade.

export const NOTIZEN_BASIS = '/Notes/';
export const NOTIZEN_SPEICHER = 'notizen:daten:v1';

export type FesteListe = 'vorbereitung' | 'packliste';

function abfrage(teile: Record<string, string | undefined>): string {
  const q = Object.entries(teile)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${k}=${encodeURIComponent(v!)}`)
    .join('&');
  return q ? `?${q}` : '';
}

/** Kreuzfahrt: mindestens zwei Abschnitte per Schiff oder ein Seetag im Plan. */
export function istKreuzfahrt(r: Reise): boolean {
  const perSchiff = routenOrte(r.stationen).filter((s, i) => i > 0 && s.anreise === 'schiff').length;
  return perSchiff >= 2 || !!r.plan?.tage.some((t) => t.art === 'seetag');
}

/** Gemeinsame Parameter aller Reise-Links (Titel zum Anlegen, Kreuzfahrt-Vorlage). */
function reiseParameter(r: Reise): Record<string, string | undefined> {
  return { reise: r.titel, kreuzfahrt: istKreuzfahrt(r) ? '1' : undefined };
}

const pfad = (r: Reise, ...teile: string[]) =>
  `${NOTIZEN_BASIS}#/weltreise/${[r.id, ...teile].map(encodeURIComponent).join('/')}`;

/** Alle Checklisten einer Reise in Notizen. */
export function notizenReiseLink(r: Reise): string {
  return pfad(r) + abfrage(reiseParameter(r));
}

/** Titel einer Tagesliste: „Mo 08.02. Ocho Rios“ bzw. mit Ausflugstitel, wenn es keinen Ort gibt. */
export function tagesTitel(t: PlanTag): string {
  const was = t.ort?.name ?? (t.art === 'seetag' ? 'Seetag' : t.titel) ?? '';
  return `${tagLabel(t.datum)} ${was}`.trim();
}

/** Checkliste eines Tages („Woran wir denken sollten“). */
export function notizenTagLink(r: Reise, t: PlanTag): string {
  return pfad(r, t.id) + abfrage({ ...reiseParameter(r), titel: tagesTitel(t) });
}

/** Vorbereitung bzw. Packliste. */
export function notizenListeLink(r: Reise, liste: FesteListe): string {
  return pfad(r, liste) + abfrage(reiseParameter(r));
}

/** ❤️ Match in Notizen planen (legt pro Wunsch einmal eine Kategorie an). */
export function notizenMatchLink(w: Wunsch): string {
  return `${NOTIZEN_BASIS}#/neu` + abfrage({ vorlage: 'reise', titel: w.ziel.name, wunsch: w.id });
}

// ---------- Offene Punkte aus dem Notizen-Speicher (nur lesen) ----------

interface NotizPunkt {
  geloescht?: boolean;
  erledigt?: boolean;
}
interface NotizListe {
  geloescht?: boolean;
  verknuepfung?: { app?: string; reiseId?: string; tagId?: string };
  punkte?: NotizPunkt[];
}
export interface NotizenStand {
  listen: NotizListe[];
}

/**
 * Liest den Speicher der Notizen-App. Auf dem iPhone haben Home-Bildschirm-Apps getrennten Speicher,
 * dann gibt es nichts (null) und die Zahl wird weggelassen.
 */
export function leseNotizen(speicher: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): NotizenStand | null {
  try {
    const z = JSON.parse(speicher?.getItem(NOTIZEN_SPEICHER) ?? 'null');
    return z && Array.isArray(z.listen) ? (z as NotizenStand) : null;
  } catch {
    return null;
  }
}

/**
 * Offene Punkte der Listen einer Reise (oder eines Tages bzw. „vorbereitung“/„packliste“).
 * undefined, wenn der Speicher fehlt oder es noch keine verbundene Liste gibt – dann keine Zahl anzeigen.
 */
export function offenInNotizen(z: NotizenStand | null, reiseId: string, tagId?: string): number | undefined {
  if (!z) return undefined;
  const listen = z.listen.filter(
    (l) => !l.geloescht && l.verknuepfung?.reiseId === reiseId && (!tagId || l.verknuepfung?.tagId === tagId),
  );
  if (!listen.length) return undefined;
  return listen.reduce((n, l) => n + (l.punkte ?? []).filter((p) => !p.geloescht && !p.erledigt).length, 0);
}
