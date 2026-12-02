import type { Basis, Person, Zustand } from '../core/typen';
import { NAME } from '../core/typen';
import { alsDatei, leseDatei } from './datei';
import { grabsteineAufraeumen, zusammenfuehren } from './merge';

// Abgleich über eine JSON-Datei im privaten Repo (siehe docs/KONZEPT.md Abschnitt 4).

// Gemeinsames privates Repo für die Daten aller Apps. Jede App hat dort ihren eigenen Ordner bzw. eindeutigen Dateinamen.
export const REPO = {
  owner: 'PhilippWagner94',
  name: 'Apps_privat',
  pfad: 'weltreise/reisen.json',
  /** frühere Ablageorte: werden einmalig gelesen, wenn es die neue Datei noch nicht gibt */
  altePfade: ['reisen.json'],
};
const API = 'https://api.github.com';

export class SyncFehler extends Error {
  constructor(
    message: string,
    public art: 'token' | 'rechte' | 'repo' | 'netz' | 'konflikt' | 'datei' | 'sonst' = 'sonst',
  ) {
    super(message);
  }
}

type Fetch = typeof fetch;

function kopf(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token.trim()}`,
    // bewusst nur Standard-Header: die müssen bei Anfragen aus dem Browser (CORS) sicher erlaubt sein
    Accept: 'application/vnd.github+json',
  };
}

// UTF-8-sicheres Base64 (Umlaute, Emojis)
export function zuBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
export function ausBase64(b64: string): string {
  const bin = atob(b64.replace(/\s/g, ''));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

async function anfrage(f: Fetch, url: string, init: RequestInit): Promise<Response> {
  try {
    return await f(url, { ...init, cache: 'no-store' });
  } catch {
    throw new SyncFehler('Keine Verbindung zu GitHub. Später erneut versuchen.', 'netz');
  }
}

function fehlerAus(r: Response, wo: string): SyncFehler {
  if (r.status === 401) return new SyncFehler('Der Token ist ungültig oder abgelaufen.', 'token');
  if (r.status === 403) return new SyncFehler('Der Token darf das nicht. Rechte prüfen: Contents „Read and write“.', 'rechte');
  if (r.status === 404) return new SyncFehler(`Repo ${REPO.name} nicht gefunden. Ist der Token für dieses Repo freigegeben?`, 'repo');
  if (r.status === 409 || r.status === 422) return new SyncFehler('Gleichzeitige Änderung.', 'konflikt');
  return new SyncFehler(`GitHub-Fehler ${r.status} beim ${wo}.`);
}

export interface FernStand {
  zustand: Zustand;
  /** sha der Datei, fehlt wenn es sie noch nicht gibt */
  sha?: string;
}

/** Liest eine Datei; null, wenn es sie nicht gibt. */
async function lesePfad(token: string, pfad: string, f: Fetch): Promise<FernStand | null> {
  const r = await anfrage(f, `${API}/repos/${REPO.owner}/${REPO.name}/contents/${pfad}`, { headers: kopf(token) });
  if (r.status === 404) return null;
  if (!r.ok) throw fehlerAus(r, 'Lesen');
  const j = (await r.json()) as { sha: string; content?: string; encoding?: string };
  let text: string;
  if (j.content && j.encoding === 'base64') {
    text = ausBase64(j.content);
  } else {
    // Dateien über 1 MB liefert die Contents-API ohne Inhalt → über die Blob-API holen
    const b = await anfrage(f, `${API}/repos/${REPO.owner}/${REPO.name}/git/blobs/${j.sha}`, { headers: kopf(token) });
    if (!b.ok) throw fehlerAus(b, 'Lesen');
    text = ausBase64(((await b.json()) as { content: string }).content);
  }
  try {
    return { zustand: leseDatei(text), sha: j.sha };
  } catch (e) {
    throw new SyncFehler(`${pfad} im privaten Repo ist beschädigt: ${(e as Error).message}`, 'datei');
  }
}

/**
 * Liest den gemeinsamen Stand. Fehlt die Datei, wird einmalig ein früherer Ablageort gelesen (Umzug);
 * die Datei am neuen Ort entsteht dann beim nächsten Schreiben. Fehlt beides, ist der Stand leer.
 */
export async function lesen(token: string, f: Fetch = fetch): Promise<FernStand> {
  const aktuell = await lesePfad(token, REPO.pfad, f);
  if (aktuell) return aktuell;
  // Repo prüfen, damit bei falschem Namen oder Token die Fehlermeldung stimmt
  const repo = await anfrage(f, `${API}/repos/${REPO.owner}/${REPO.name}`, { headers: kopf(token) });
  if (!repo.ok) throw fehlerAus(repo, 'Lesen');
  for (const alt of REPO.altePfade) {
    const frueher = await lesePfad(token, alt, f);
    if (frueher) return { zustand: frueher.zustand };
  }
  return { zustand: { reisen: [], wuensche: [] } };
}

/** Schreibt den Stand. Wirft SyncFehler('konflikt'), wenn der andere schneller war. */
export async function schreiben(token: string, z: Zustand, sha: string | undefined, nachricht: string, von: Person, f: Fetch = fetch) {
  const text = JSON.stringify(alsDatei(z, von), null, 1);
  const r = await anfrage(f, `${API}/repos/${REPO.owner}/${REPO.name}/contents/${REPO.pfad}`, {
    method: 'PUT',
    headers: { ...kopf(token), 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: nachricht, content: zuBase64(text), ...(sha ? { sha } : {}) }),
  });
  if (!r.ok) throw fehlerAus(r, 'Schreiben');
}

/** Wie viele Datensätze unterscheiden sich zwischen zwei Ständen? */
export function unterschiede(alt: Zustand, neu: Zustand): { neu: number; geaendert: number; geloescht: number } {
  const z = { neu: 0, geaendert: 0, geloescht: 0 };
  const zaehle = <T extends Basis>(a: T[], b: T[]) => {
    const vorher = new Map(a.map((x) => [x.id, JSON.stringify(x)]));
    const geloeschtVorher = new Set(a.filter((x) => x.geloescht).map((x) => x.id));
    for (const x of b) {
      const v = vorher.get(x.id);
      if (v === undefined) {
        if (!x.geloescht) z.neu++;
      } else if (v !== JSON.stringify(x)) {
        if (x.geloescht && !geloeschtVorher.has(x.id)) z.geloescht++;
        else z.geaendert++;
      }
    }
  };
  zaehle(alt.reisen, neu.reisen);
  zaehle(alt.wuensche, neu.wuensche);
  return z;
}

export function commitNachricht(von: Person, u: { neu: number; geaendert: number; geloescht: number }): string {
  const teile = [u.neu && `${u.neu} neu`, u.geaendert && `${u.geaendert} geändert`, u.geloescht && `${u.geloescht} gelöscht`].filter(Boolean);
  return `Sync von ${NAME[von]}: ${teile.join(', ') || 'Aufräumen'}`;
}

export interface SyncErgebnis {
  /** zusammengeführter Stand, den die App übernehmen soll */
  zustand: Zustand;
  /** Änderungen, die vom anderen Handy kamen */
  vonFern: { neu: number; geaendert: number; geloescht: number };
  hochgeladen: boolean;
}

/**
 * Ein kompletter Abgleich: lesen → zusammenführen → (falls nötig) schreiben.
 * Bei einem Konflikt (der andere hat gerade geschrieben) wird bis zu zweimal neu begonnen.
 */
export async function abgleichen(token: string, lokal: Zustand, von: Person, jetzt = new Date(), f: Fetch = fetch): Promise<SyncErgebnis> {
  for (let versuch = 0; ; versuch++) {
    const fern = await lesen(token, f);
    const e = zusammenfuehren(lokal, fern.zustand);
    const zustand = grabsteineAufraeumen(e.zustand, jetzt);
    const vonFern = { neu: e.neu, geaendert: e.geaendert, geloescht: e.geloescht };
    const hoch = unterschiede(fern.zustand, zustand);
    if (!fern.sha && !zustand.reisen.length && !zustand.wuensche.length) return { zustand, vonFern, hochgeladen: false };
    if (fern.sha && hoch.neu + hoch.geaendert + hoch.geloescht === 0 && fern.zustand.reisen.length === zustand.reisen.length) {
      return { zustand, vonFern, hochgeladen: false };
    }
    try {
      await schreiben(token, zustand, fern.sha, commitNachricht(von, hoch), von, f);
      return { zustand, vonFern, hochgeladen: true };
    } catch (err) {
      if (err instanceof SyncFehler && err.art === 'konflikt' && versuch < 2) continue;
      throw err;
    }
  }
}

export interface Verbindung {
  ok: true;
  /** Ablaufdatum des Tokens, wenn GitHub es mitteilt (ISO-Datum) */
  ablauf?: string;
}

/** Prüft Token und Rechte auf das private Repo. */
export async function testeVerbindung(token: string, f: Fetch = fetch): Promise<Verbindung> {
  if (!token.trim()) throw new SyncFehler('Bitte den Token einfügen.', 'token');
  const r = await anfrage(f, `${API}/repos/${REPO.owner}/${REPO.name}`, { headers: kopf(token) });
  if (!r.ok) throw fehlerAus(r, 'Verbindungstest');
  const j = (await r.json()) as { private?: boolean; permissions?: { push?: boolean } };
  if (j.permissions && !j.permissions.push) {
    throw new SyncFehler('Der Token darf nur lesen. Bitte Contents auf „Read and write“ stellen.', 'rechte');
  }
  if (j.private === false) {
    throw new SyncFehler(`Achtung: ${REPO.name} ist öffentlich! Bitte in GitHub auf „Private“ stellen.`, 'repo');
  }
  // z. B. „2027-12-01 00:00:00 UTC“ (nur lesbar, wenn GitHub den Header freigibt)
  const kopfAblauf = r.headers.get('github-authentication-token-expiration');
  const ablauf = kopfAblauf ? kopfAblauf.slice(0, 10) : undefined;
  return { ok: true, ablauf };
}
