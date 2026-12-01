import type { Ort } from '../core/typen';
import { LAENDER, landName, normalisiere } from '../data/laender';

/** Eintrag der Offline-Ortsliste: [Name, Breite, Länge, Land, Region, Einwohner, Alternativname?] */
export type OrtRoh = [string, number, number, string, string, number, string?];

export interface OrtTreffer {
  ort: Ort;
  /** zweite Zeile in der Trefferliste, z. B. „Jamaika · Saint James“ */
  zusatz: string;
  quelle: 'offline' | 'online';
}

let cache: Promise<OrtRoh[]> | null = null;

/** Lädt die Offline-Ortsliste beim ersten Bedarf (ca. 400 KB, danach im Service-Worker-Cache). */
export function ladeOrte(): Promise<OrtRoh[]> {
  cache ??= fetch(`${import.meta.env.BASE_URL}geo/orte.json`)
    .then((r) => (r.ok ? r.json() : []))
    .catch(() => {
      cache = null;
      return [];
    });
  return cache;
}

function zuTreffer(o: OrtRoh): OrtTreffer {
  return {
    ort: { name: o[0], land: o[3], lat: o[1], lng: o[2] },
    zusatz: [landName(o[3]), o[4]].filter(Boolean).join(' · '),
    quelle: 'offline',
  };
}

/** Suche in der Offline-Liste: Wortanfang vor „irgendwo enthalten“, innerhalb nach Einwohnerzahl. */
export function sucheOffline(orte: OrtRoh[], text: string, max = 8): OrtTreffer[] {
  const q = normalisiere(text);
  if (q.length < 2) return [];
  const anfang: OrtRoh[] = [];
  const drin: OrtRoh[] = [];
  for (const o of orte) {
    const namen = o[6] ? [o[0], o[6]] : [o[0]];
    let treffer: 0 | 1 | 2 = 0;
    for (const n of namen) {
      const nn = normalisiere(n);
      if (nn.startsWith(q) || nn.split(' ').some((w) => w.startsWith(q))) treffer = 2;
      else if (!treffer && nn.includes(q)) treffer = 1;
    }
    if (treffer === 2) anfang.push(o);
    else if (treffer === 1) drin.push(o);
    if (anfang.length >= max) break; // Liste ist nach Einwohnern sortiert
  }
  return [...anfang, ...drin].slice(0, max).map(zuTreffer);
}

// ---------- Online-Suche (Photon, OpenStreetMap-Daten) ----------

const PHOTON = 'https://photon.komoot.io';
const nachIso2 = new Map(LAENDER.filter((l) => l.iso2).map((l) => [l.iso2!, l.id]));

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string;
    countrycode?: string;
    country?: string;
    state?: string;
    city?: string;
    county?: string;
    osm_value?: string;
    type?: string;
    street?: string;
    housenumber?: string;
  };
}

const ART: Record<string, string> = {
  city: 'Stadt',
  town: 'Stadt',
  village: 'Dorf',
  hamlet: 'Weiler',
  island: 'Insel',
  beach: 'Strand',
  peak: 'Berg',
  harbour: 'Hafen',
  ferry_terminal: 'Fähranleger',
  aerodrome: 'Flughafen',
  attraction: 'Sehenswürdigkeit',
  hotel: 'Hotel',
  national_park: 'Nationalpark',
  water: 'Gewässer',
  bay: 'Bucht',
};

/** Wandelt Photon-Ergebnisse in Treffer um (nur Orte mit bekanntem Land). */
export function photonZuTreffern(features: PhotonFeature[]): OrtTreffer[] {
  const aus: OrtTreffer[] = [];
  const gesehen = new Set<string>();
  for (const f of features) {
    const p = f.properties;
    const land = p.countrycode ? nachIso2.get(p.countrycode.toUpperCase()) : undefined;
    const name = p.name ?? [p.street, p.housenumber].filter(Boolean).join(' ');
    if (!land || !name) continue;
    const [lng, lat] = f.geometry.coordinates;
    const schluessel = `${name}|${land}|${lat.toFixed(2)}|${lng.toFixed(2)}`;
    if (gesehen.has(schluessel)) continue;
    gesehen.add(schluessel);
    aus.push({
      ort: { name, land, lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5 },
      zusatz: [ART[p.osm_value ?? ''], p.city && p.city !== name ? p.city : '', p.state, landName(land)].filter(Boolean).join(' · '),
      quelle: 'online',
    });
  }
  return aus;
}

/** Online-Suche; bei Fehler oder ohne Internet leere Liste. */
export async function sucheOnline(text: string, signal?: AbortSignal, max = 8): Promise<OrtTreffer[]> {
  if (text.trim().length < 3 || !navigator.onLine) return [];
  try {
    const r = await fetch(`${PHOTON}/api/?q=${encodeURIComponent(text)}&lang=de&limit=${max}`, { signal });
    if (!r.ok) return [];
    return photonZuTreffern((await r.json()).features ?? []);
  } catch {
    return [];
  }
}

/** Name zu einem Punkt auf der Karte (wenn online). */
export async function ortName(lat: number, lng: number): Promise<string | undefined> {
  if (!navigator.onLine) return undefined;
  try {
    const r = await fetch(`${PHOTON}/reverse?lat=${lat}&lon=${lng}&lang=de&limit=1`);
    if (!r.ok) return undefined;
    const f: PhotonFeature | undefined = (await r.json()).features?.[0];
    const p = f?.properties;
    return p?.name ?? p?.city ?? p?.county ?? undefined;
  } catch {
    return undefined;
  }
}
