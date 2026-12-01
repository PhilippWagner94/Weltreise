// Bereitet die Ländergrenzen für die App auf.
// Quelle: Natural Earth 1:10m Admin-0 und Populated Places (gemeinfrei), https://www.naturalearthdata.com
// Ergebnis: public/geo/laender.geojson (vereinfachte Flächen), src/data/laender.json (Liste)
//           und public/geo/orte.json (rund 7.300 Orte mit deutschen Namen für die Offline-Suche)
// Seewege: Eurostat-Seewegenetz „marnet“ (EUPL 1.2, über das npm-Paket searoute-js, MIT)
//           → public/geo/seewege.json als kompakter Graph für Schiffsrouten
// Regionen: Natural Earth 1:10m Admin-1 (Bundesländer, Staaten, Provinzen) → public/geo/regionen.geojson
//
// Aufruf: npm run geodaten  (lädt die Rohdaten einmal nach scripts/.cache)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mapshaper from 'mapshaper';

const hier = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(hier, '..');
const cache = path.join(hier, '.cache');
const NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/';

fs.mkdirSync(cache, { recursive: true });
async function lade(datei) {
  const ziel = path.join(cache, datei);
  if (!fs.existsSync(ziel)) {
    console.log(`Lade ${datei} …`);
    const r = await fetch(NE + datei);
    if (!r.ok) throw new Error(`Download fehlgeschlagen: ${r.status}`);
    fs.writeFileSync(ziel, Buffer.from(await r.arrayBuffer()));
  }
  return ziel;
}
const roh = await lade('ne_10m_admin_0_countries.geojson');
const rohOrte = await lade('ne_10m_populated_places.geojson');
const rohRegionen = await lade('ne_10m_admin_1_states_provinces.geojson');
const rohSee = path.join(cache, 'marnet_densified.json');
if (!fs.existsSync(rohSee)) {
  console.log('Lade Seewege (searoute-js) …');
  const r = await fetch('https://unpkg.com/searoute-js@0.1.0/data/marnet_densified.json');
  if (!r.ok) throw new Error(`Download fehlgeschlagen: ${r.status}`);
  fs.writeFileSync(rohSee, Buffer.from(await r.arrayBuffer()));
}

/** Eindeutiger Ländercode: ISO 3166-1 alpha-3, sonst der Natural-Earth-Code (z. B. Kosovo = KOS). */
function code(p) {
  for (const k of ['ISO_A3', 'ISO_A3_EH']) if (p[k] && p[k] !== '-99') return p[k];
  return p.ADM0_A3;
}

const KONTINENT = {
  Africa: 'Afrika',
  Asia: 'Asien',
  Europe: 'Europa',
  'North America': 'Nordamerika',
  'South America': 'Südamerika',
  Oceania: 'Ozeanien',
  Antarctica: 'Antarktis',
  'Seven seas (open ocean)': 'Ozeanien',
};

// Natural Earth hat bei wenigen Gebieten keinen deutschen Namen. Der Originalname bleibt als Alias
// erhalten, damit der Import der alten Liste (Länder.xlsx, Spalte name_de) trotzdem passt.
const NAMEN = {
  CYM: 'Kaimaninseln',
  UMI: 'Kleinere Amerikanische Überseeinseln',
};

// Staaten, die Natural Earth wegen ihrer Überseegebiete als „Country“ oder „Disputed“ führt
const STAATEN_EXTRA = ['AUS', 'CHN', 'DNK', 'FIN', 'FRA', 'GBR', 'NLD', 'NZL', 'USA', 'ISR', 'KOS'];

// Gebiete ohne eigenen Reisebezug, die nur Lücken auf der Karte füllen
const WEGLASSEN = new Set(['Indeterminate', 'Lease']);

const geo = JSON.parse(fs.readFileSync(roh, 'utf8'));
const liste = new Map();
/** Natural-Earth-Gebietscode → unser Ländercode (z. B. Clipperton-Insel → FRA) */
const gebiet = new Map();
for (const f of geo.features) gebiet.set(f.properties.ADM0_A3, code(f.properties));
const features = [];
for (const f of geo.features) {
  const p = f.properties;
  const id = code(p);
  const neName = p.NAME_DE || p.NAME;
  const name = NAMEN[id] ?? neName;
  features.push({ ...f, properties: { id, flaeche: p.ADM0_A3 } });
  // Umstrittene Gebiete und Pachtgebiete bleiben als Fläche, bekommen aber keinen eigenen Listeneintrag
  if (WEGLASSEN.has(p.TYPE) && id !== 'ATA') continue;
  // Hauptgebiet bestimmt Name und Beschriftung (z. B. Frankreich statt Clipperton)
  const istHaupt = code(p) === p.ADM0_A3 || p.HOMEPART === 1;
  const vorhanden = liste.get(id);
  if (!vorhanden || (istHaupt && !vorhanden.haupt)) {
    liste.set(id, {
      id,
      name,
      // Inselstaaten im offenen Meer (Malediven, Mauritius …) nach UN-Region zuordnen
      kontinent: KONTINENT[p.CONTINENT === 'Seven seas (open ocean)' ? p.REGION_UN : p.CONTINENT] ?? 'Ozeanien',
      lng: Math.round(p.LABEL_X * 100) / 100,
      lat: Math.round(p.LABEL_Y * 100) / 100,
      einwohner: p.POP_EST,
      iso2: [p.ISO_A2, p.ISO_A2_EH].find((c) => c && c !== '-99'),
      // „Staat“ für Prozentangaben: souveräne Staaten (ohne Überseegebiete), dazu Israel, Kosovo, Taiwan
      staat: p.TYPE === 'Sovereign country' || STAATEN_EXTRA.includes(p.ADM0_A3),
      klein: false,
      haupt: istHaupt,
      ...(name !== neName ? { alias: [neName] } : {}),
    });
  }
}

// Vereinfachen: genug Detail zum Reinzoomen, klein genug fürs Handy
const ein = { 'roh.geojson': JSON.stringify({ type: 'FeatureCollection', features }) };
const aus = await mapshaper.applyCommands(
  '-i roh.geojson -simplify 8% keep-shapes -filter-slivers -o laender.geojson precision=0.001 format=geojson',
  ein,
);
const geojson = aus['laender.geojson'].toString();
const ergebnis = JSON.parse(geojson);

// Kleine Länder (Fläche unter ~2.500 km²) bekommen auf der Karte zusätzlich einen Punkt
function flaecheKm2(geom) {
  const R = 6371;
  const ring = (r) => {
    let s = 0;
    for (let i = 0; i < r.length - 1; i++) {
      const [x1, y1] = r[i];
      const [x2, y2] = r[i + 1];
      s += ((x2 - x1) * Math.PI) / 180 * (2 + Math.sin((y1 * Math.PI) / 180) + Math.sin((y2 * Math.PI) / 180));
    }
    return Math.abs((s * R * R) / 2);
  };
  const poly = (p) => ring(p[0]) - p.slice(1).reduce((a, r) => a + ring(r), 0);
  if (geom.type === 'Polygon') return poly(geom.coordinates);
  if (geom.type === 'MultiPolygon') return geom.coordinates.reduce((a, p) => a + poly(p), 0);
  return 0;
}
const flaechen = new Map();
for (const f of geo.features) {
  const id = code(f.properties);
  flaechen.set(id, (flaechen.get(id) ?? 0) + flaecheKm2(f.geometry));
}
for (const e of liste.values()) e.klein = (flaechen.get(e.id) ?? 0) < 2500;

// Prüfungen
const fehler = [];
const ids = new Set();
for (const e of liste.values()) {
  if (!e.name) fehler.push(`ohne Namen: ${e.id}`);
  if (ids.has(e.id)) fehler.push(`doppelt: ${e.id}`);
  ids.add(e.id);
}
if (ergebnis.features.length < 200) fehler.push(`zu wenige Flächen: ${ergebnis.features.length}`);
if (fehler.length) {
  console.error(fehler.join('\n'));
  process.exit(1);
}

// Orte: [Name, Breite, Länge, Land, Region, Einwohner, Alternativname?]
const orteRoh = JSON.parse(fs.readFileSync(rohOrte, 'utf8'));
const orte = [];
for (const f of orteRoh.features) {
  const p = f.properties;
  const land = gebiet.get(p.ADM0_A3) ?? gebiet.get(p.SOV_A3);
  if (!land || !liste.has(land)) continue;
  const name = (p.NAME_DE || p.NAME).trim();
  const eintrag = [name, Math.round(p.LATITUDE * 1e4) / 1e4, Math.round(p.LONGITUDE * 1e4) / 1e4, land, p.ADM1NAME || '', p.POP_MAX || 0];
  if (p.NAME && p.NAME !== name) eintrag.push(p.NAME);
  orte.push(eintrag);
}
orte.sort((a, b) => b[5] - a[5]);
if (orte.length < 7000) fehler.push(`zu wenige Orte: ${orte.length}`);
if (fehler.length) {
  console.error(fehler.join('\n'));
  process.exit(1);
}

// Seewege-Graph: Knoten (lng, lat) und Kanten (Knotenpaare). Punkte auf ±180° werden zu einem Knoten,
// damit Routen über die Datumsgrenze möglich sind.
const see = JSON.parse(fs.readFileSync(rohSee, 'utf8'));
const knoten = new Map();
const kn = [];
const kanten = new Set();
const knotenId = ([lng, lat]) => {
  const x = Math.abs(Math.abs(lng) - 180) < 1e-6 ? 180 : Math.round(lng * 1e3) / 1e3;
  const y = Math.round(lat * 1e3) / 1e3;
  const k = `${x},${y}`;
  if (!knoten.has(k)) {
    knoten.set(k, kn.length / 2);
    kn.push(x, y);
  }
  return knoten.get(k);
};
for (const f of see.features) {
  const linien = f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [f.geometry.coordinates];
  for (const l of linien) {
    for (let i = 1; i < l.length; i++) {
      const a = knotenId(l[i - 1]);
      const b = knotenId(l[i]);
      if (a !== b) kanten.add(a < b ? `${a},${b}` : `${b},${a}`);
    }
  }
}
const seewege = { n: kn, e: [...kanten].flatMap((k) => k.split(',').map(Number)) };
if (kn.length / 2 < 5000) {
  console.error(`zu wenige Seewege-Knoten: ${kn.length / 2}`);
  process.exit(1);
}

// Regionen: id = ISO 3166-2 (sonst Natural-Earth-Code), Name deutsch, Land = unser Ländercode
const regRoh = JSON.parse(fs.readFileSync(rohRegionen, 'utf8'));
const regFeatures = [];
const regIds = new Set();
for (const f of regRoh.features) {
  const p = f.properties;
  const land = gebiet.get(p.adm0_a3);
  if (!land || !f.geometry) continue;
  let id = p.iso_3166_2 && !p.iso_3166_2.endsWith('~') && !p.iso_3166_2.includes('-X') ? p.iso_3166_2 : p.adm1_code;
  if (regIds.has(id)) id = `${id}#${p.adm1_code}`;
  regIds.add(id);
  regFeatures.push({ type: 'Feature', properties: { id, name: (p.name_de || p.name || p.gn_name || id).trim(), land }, geometry: f.geometry });
}
const regAus = await mapshaper.applyCommands(
  '-i regionen.geojson -simplify 5% keep-shapes -o regionen.geojson precision=0.001 format=geojson',
  { 'regionen.geojson': JSON.stringify({ type: 'FeatureCollection', features: regFeatures }) },
);
const regionenJson = regAus['regionen.geojson'].toString();
if (regFeatures.length < 4000) {
  console.error(`zu wenige Regionen: ${regFeatures.length}`);
  process.exit(1);
}

const sortiert = [...liste.values()]
  .map(({ haupt, ...rest }) => rest)
  .sort((a, b) => a.name.localeCompare(b.name, 'de'));

fs.mkdirSync(path.join(appDir, 'public/geo'), { recursive: true });
fs.mkdirSync(path.join(appDir, 'src/data'), { recursive: true });
fs.writeFileSync(path.join(appDir, 'public/geo/laender.geojson'), geojson);
fs.writeFileSync(path.join(appDir, 'src/data/laender.json'), JSON.stringify(sortiert, null, 0));
const orteJson = JSON.stringify(orte);
fs.writeFileSync(path.join(appDir, 'public/geo/orte.json'), orteJson);
fs.writeFileSync(path.join(appDir, 'public/geo/regionen.geojson'), regionenJson);
const seeJson = JSON.stringify(seewege);
fs.writeFileSync(path.join(appDir, 'public/geo/seewege.json'), seeJson);
console.log(
  `laender.geojson: ${(geojson.length / 1024).toFixed(0)} KB, ${ergebnis.features.length} Flächen · ` +
    `laender.json: ${sortiert.length} Länder, davon ${sortiert.filter((l) => l.klein).length} klein · ` +
    `orte.json: ${orte.length} Orte, ${(orteJson.length / 1024).toFixed(0)} KB · ` +
    `seewege.json: ${kn.length / 2} Knoten, ${seewege.e.length / 2} Kanten, ${(seeJson.length / 1024).toFixed(0)} KB · ` +
    `regionen.geojson: ${regFeatures.length} Regionen, ${(regionenJson.length / 1024).toFixed(0)} KB`,
);
