// Wandelt die alte Länderliste (als JSON-Zeilen) in eine Weltreise-Datei zum Einlesen um.
// Aufruf: npx vite-node scripts/alte-liste.ts <zeilen.json> <ausgabe.weltreise.json>
// Die Ausgabe enthält private Daten und gehört NICHT ins Repo.
import fs from 'node:fs';
import { alteListeUmwandeln, type AlteZeile } from '../src/lib/alteListe';
import { alsDatei } from '../src/lib/datei';

const [ein, aus] = process.argv.slice(2);
const zeilen = JSON.parse(fs.readFileSync(ein, 'utf8')) as AlteZeile[];
const { reisen, unbekannt } = alteListeUmwandeln(zeilen);
fs.writeFileSync(aus, JSON.stringify(alsDatei({ reisen, wuensche: [] }, 'philipp'), null, 1));
console.log(`${reisen.length} Reisen geschrieben.`);
if (unbekannt.length) console.log('Nicht gefunden:', unbekannt.join(', '));
