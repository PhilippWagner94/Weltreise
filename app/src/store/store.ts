import { useSyncExternalStore } from 'react';
import { LEER, type Person, type Reise, type Zustand } from '../core/typen';
import { grabsteineAufraeumen, zusammenfuehren, type MergeErgebnis } from '../lib/merge';

// Speicher: ein JSON-Objekt in localStorage (Muster aus der Japanisch-App).
// Die Einstellungen liegen getrennt, weil sie nie synchronisiert werden (z. B. später der Token).

const KEY_DATEN = 'weltreise:daten:v1';
const KEY_EINST = 'weltreise:einstellungen:v1';

export interface Einstellungen {
  ich?: Person;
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
}

/** Löschen als Grabstein, damit es sich auf das andere Handy überträgt. */
export function reiseLoeschen(id: string) {
  speichereDaten({
    ...daten,
    reisen: daten.reisen.map((r) => (r.id === id ? { ...r, geloescht: true as const, ...stempel() } : r)),
  });
}

/** Führt einen fremden Stand (Datei, später GitHub) mit dem lokalen zusammen. */
export function uebernehmen(fremd: Zustand): MergeErgebnis {
  const e = zusammenfuehren(daten, fremd);
  speichereDaten(grabsteineAufraeumen(e.zustand, new Date()));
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
