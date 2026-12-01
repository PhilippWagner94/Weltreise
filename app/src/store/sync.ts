import { useSyncExternalStore } from 'react';
import { abgleichen, SyncFehler, type SyncErgebnis } from '../lib/githubSync';
import { beiLokalerAenderung, holeDaten, holeEinstellungen, setzeEinstellungen, uebernehmen } from './store';

// Automatischer Abgleich mit GitHub: beim Start, beim Zurückkehren in die App,
// kurz nach eigenen Änderungen, wenn das Internet wieder da ist und alle 5 Minuten.

export type SyncStatus = 'aus' | 'laeuft' | 'ok' | 'fehler';

interface Zustand {
  status: SyncStatus;
  meldung?: string;
}

let zustand: Zustand = { status: holeEinstellungen().token ? 'ok' : 'aus' };
const hoerer = new Set<() => void>();
function setze(z: Zustand) {
  zustand = z;
  for (const h of hoerer) h();
}

export function useSync(): Zustand {
  return useSyncExternalStore(
    (h) => {
      hoerer.add(h);
      return () => hoerer.delete(h);
    },
    () => zustand,
  );
}

let laeuft: Promise<SyncErgebnis | undefined> | null = null;
let nochmal = false;

/** Startet einen Abgleich (oder hängt sich an einen laufenden an). */
export function jetztAbgleichen(): Promise<SyncErgebnis | undefined> {
  const { token, ich } = holeEinstellungen();
  if (!token || !ich) {
    setze({ status: 'aus' });
    return Promise.resolve(undefined);
  }
  if (laeuft) {
    nochmal = true;
    return laeuft;
  }
  setze({ status: 'laeuft' });
  laeuft = (async () => {
    try {
      const e = await abgleichen(token, holeDaten(), ich);
      uebernehmen(e.zustand, 'github');
      setzeEinstellungen({ letzterAbgleich: new Date().toISOString() });
      setze({ status: 'ok' });
      return e;
    } catch (err) {
      const meldung = err instanceof SyncFehler ? err.message : 'Abgleich fehlgeschlagen.';
      setze({ status: 'fehler', meldung });
      if (!(err instanceof SyncFehler)) console.error(err);
      return undefined;
    } finally {
      laeuft = null;
      if (nochmal) {
        nochmal = false;
        void jetztAbgleichen();
      }
    }
  })();
  return laeuft;
}

let gestartet = false;
let letzterVersuch = 0;

function vielleicht(abstandMs: number) {
  if (Date.now() - letzterVersuch < abstandMs) return;
  letzterVersuch = Date.now();
  void jetztAbgleichen();
}

/** Einmal beim App-Start aufrufen. */
export function starteAutoSync() {
  if (gestartet || typeof window === 'undefined') return;
  gestartet = true;
  vielleicht(0);

  let timer: ReturnType<typeof setTimeout> | undefined;
  beiLokalerAenderung(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      letzterVersuch = Date.now();
      void jetztAbgleichen();
    }, 3000);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') vielleicht(20_000);
  });
  window.addEventListener('online', () => vielleicht(0));
  setInterval(() => {
    if (document.visibilityState === 'visible') vielleicht(60_000);
  }, 5 * 60_000);
}

/** Tage bis zum Ablauf des Tokens (negativ = abgelaufen), sonst undefined. */
export function tageBisAblauf(ablauf?: string, jetzt = new Date()): number | undefined {
  if (!ablauf) return undefined;
  return Math.floor((new Date(ablauf + 'T23:59:59').getTime() - jetzt.getTime()) / 86400000);
}
