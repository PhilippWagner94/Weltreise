import { useSyncExternalStore } from 'react';
import { LEER, type Interesse, type Ort, type Person, type Reise, type Wunsch, type Zustand } from '../core/typen';
import { bewerte } from '../lib/wuensche';
import { grabsteineAufraeumen, zusammenfuehren, type MergeErgebnis } from '../lib/merge';
import { planAenderung, setzeHaken, type Bereich, type PlanAenderung } from '../lib/reiseplan';

// Speicher: ein JSON-Objekt in localStorage (Muster aus der Japanisch-App).
// Die Einstellungen liegen getrennt, weil sie nie synchronisiert werden (z. B. später der Token).

const KEY_DATEN = 'weltreise:daten:v1';
const KEY_EINST = 'weltreise:einstellungen:v1';

export interface Einstellungen {
  ich?: Person;
  /** GitHub-Token für das private Daten-Repo (Apps_privat); bleibt nur auf diesem Gerät */
  token?: string;
  /** Ablaufdatum des Tokens (ISO-Datum), von GitHub gemeldet oder selbst eingetragen */
  tokenAblauf?: string;
  /** Zeitpunkt des letzten erfolgreichen Abgleichs */
  letzterAbgleich?: string;
}

function lies<T>(key: string, fallback: T): T {
  try {
    const t = localStorage.getItem(key);
    return t ? (JSON.parse(t) as T) : fallback;
  } catch {
    return fallback;
  }
}

let daten: Zustand = lies(KEY_DATEN, LEER);
let einstellungen: Einstellungen = lies(KEY_EINST, {});
const hoerer = new Set<() => void>();
const aenderungsHoerer = new Set<() => void>();

/** Wird bei jeder Änderung durch die Bedienung aufgerufen (nicht beim Übernehmen fremder Stände). */
export function beiLokalerAenderung(h: () => void) {
  aenderungsHoerer.add(h);
  return () => aenderungsHoerer.delete(h);
}
function lokalGeaendert() {
  for (const h of aenderungsHoerer) h();
}

function melde() {
  for (const h of hoerer) h();
}

function speichereDaten(neu: Zustand) {
  daten = neu;
  try {
    localStorage.setItem(KEY_DATEN, JSON.stringify(neu));
  } catch (e) {
    console.error('Speichern fehlgeschlagen', e);
  }
  melde();
}

function abonniere(h: () => void) {
  hoerer.add(h);
  return () => hoerer.delete(h);
}

// Änderungen aus einem anderen Tab übernehmen
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY_DATEN) daten = lies(KEY_DATEN, LEER);
    if (e.key === KEY_EINST) einstellungen = lies(KEY_EINST, {});
    melde();
  });
}

export function useDaten(): Zustand {
  return useSyncExternalStore(abonniere, () => daten);
}

export function useEinstellungen(): Einstellungen {
  return useSyncExternalStore(abonniere, () => einstellungen);
}

export function holeEinstellungen(): Einstellungen {
  return einstellungen;
}

export function holeDaten(): Zustand {
  return daten;
}

export function setzeEinstellungen(teil: Partial<Einstellungen>) {
  einstellungen = { ...einstellungen, ...teil };
  localStorage.setItem(KEY_EINST, JSON.stringify(einstellungen));
  melde();
}

/** Nicht gelöschte Reisen, neueste zuerst. */
export function sichtbareReisen(z: Zustand): Reise[] {
  return z.reisen
    .filter((r) => !r.geloescht)
    .sort((a, b) => (b.von ?? String(b.jahr ?? '')).localeCompare(a.von ?? String(a.jahr ?? '')) || a.titel.localeCompare(b.titel, 'de'));
}

function stempel(): { geaendert: string; geaendertVon: Person } {
  return { geaendert: new Date().toISOString(), geaendertVon: einstellungen.ich ?? 'philipp' };
}

/** Legt eine Reise an oder ersetzt sie (gleiche id). */
export function reiseSpeichern(r: Reise) {
  const neu = { ...r, ...stempel() };
  const andere = daten.reisen.filter((x) => x.id !== r.id);
  speichereDaten({ ...daten, reisen: [...andere, neu] });
  lokalGeaendert();
}

/** Löschen als Grabstein, damit es sich auf das andere Handy überträgt. */
export function reiseLoeschen(id: string) {
  speichereDaten({
    ...daten,
    reisen: daten.reisen.map((r) => (r.id === id ? { ...r, geloescht: true as const, ...stempel() } : r)),
  });
  lokalGeaendert();
}

/** Führt einen fremden Stand (Datei oder GitHub) mit dem lokalen zusammen. */
export function uebernehmen(fremd: Zustand, quelle: 'datei' | 'github' = 'datei'): MergeErgebnis {
  const e = zusammenfuehren(daten, fremd);
  speichereDaten(grabsteineAufraeumen(e.zustand, new Date()));
  // Eine eingelesene Datei soll auch beim anderen Handy ankommen
  if (quelle === 'datei' && e.neu + e.geaendert + e.geloescht > 0) lokalGeaendert();
  return e;
}

/** Fordert dauerhaften Speicher an (Safari/Chrome löschen sonst evtl. bei Platzmangel). */
export async function persistenterSpeicher(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

export function neueId(): string {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Hakt einen Checklisten-Punkt ab (Tag, Vorbereitung oder Packliste). */
export function hakenSetzen(reiseId: string, bereich: Bereich, itemId: string, erledigt: boolean) {
  const r = daten.reisen.find((x) => x.id === reiseId);
  if (!r) return;
  reiseSpeichern(setzeHaken(r, bereich, itemId, erledigt, einstellungen.ich ?? 'philipp'));
}

export interface VorschauZeile {
  titel: string;
  art: 'neu' | 'geaendert' | 'geloescht';
  plan?: PlanAenderung;
}

const inhalt = ({ geaendert: _g, geaendertVon: _v, ...rest }: Reise) => JSON.stringify(rest);

/** Was würde das Einlesen eines fremden Stands ändern? (ohne zu speichern) */
export function vorschau(fremd: Zustand): { ergebnis: MergeErgebnis; zeilen: VorschauZeile[] } {
  const ergebnis = zusammenfuehren(daten, fremd);
  const vorher = new Map(daten.reisen.map((r) => [r.id, r]));
  const zeilen: VorschauZeile[] = [];
  for (const r of ergebnis.zustand.reisen) {
    const alt = vorher.get(r.id);
    if (!alt) {
      if (!r.geloescht) zeilen.push({ titel: r.titel, art: 'neu', plan: r.plan ? planAenderung(undefined, r.plan) : undefined });
    } else if (inhalt(alt) !== inhalt(r)) {
      zeilen.push({
        titel: r.titel,
        art: r.geloescht && !alt.geloescht ? 'geloescht' : 'geaendert',
        plan: r.plan || alt.plan ? planAenderung(alt.plan, r.plan) : undefined,
      });
    }
  }
  return { ergebnis, zeilen };
}

/** Ändert eine Reise über eine Funktion (z. B. Plan bearbeiten) und speichert sie. */
export function reiseAendern(reiseId: string, f: (r: Reise) => Reise) {
  const r = daten.reisen.find((x) => x.id === reiseId);
  if (r) reiseSpeichern(f(r));
}

// ---------- Wünsche ----------

function wunschSpeichern(w: Wunsch) {
  const neu = { ...w, ...stempel() };
  speichereDaten({ ...daten, wuensche: [...daten.wuensche.filter((x) => x.id !== w.id), neu] });
  lokalGeaendert();
}

/** Neuer Wunsch mit der eigenen Bewertung. */
export function wunschAnlegen(ziel: Ort, wert: Interesse): Wunsch {
  const ich = einstellungen.ich ?? 'philipp';
  const w = bewerte({ id: neueId(), geaendert: '', geaendertVon: ich, ziel, interesse: {}, von: ich }, ich, wert);
  wunschSpeichern(w);
  return w;
}

export function wunschBewerten(id: string, wert: Interesse) {
  const w = daten.wuensche.find((x) => x.id === id);
  if (w) wunschSpeichern(bewerte(w, einstellungen.ich ?? 'philipp', wert));
}

export function wunschAendern(id: string, teil: Partial<Pick<Wunsch, 'notiz'>>) {
  const w = daten.wuensche.find((x) => x.id === id);
  if (w) wunschSpeichern({ ...w, ...teil });
}

export function wunschLoeschen(id: string) {
  const w = daten.wuensche.find((x) => x.id === id);
  if (w) wunschSpeichern({ ...w, geloescht: true });
}
