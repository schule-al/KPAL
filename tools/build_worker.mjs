/* Baut worker/kpal-ki.js (die Datei für Cloudflare) aus worker/quelle.js,
   den Regeln für den Auftrag (app/ki.js) und den Kompetenzen (data/passes.json).
   Aufruf im Hauptordner: node tools/build_worker.mjs  (macht auch tools/build.py) */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const KI = require(join(root, 'app', 'ki.js'));
const kiText = readFileSync(join(root, 'app', 'ki.js'), 'utf8');
const daten = JSON.parse(readFileSync(join(root, 'data', 'passes.json'), 'utf8'));
const passes = daten.passes || daten;

const katalog = {};
for (const p of passes) katalog[p.id] = { name: KI.passName(p), liste: KI.competenceList([p]) };

let quelle = readFileSync(join(root, 'worker', 'quelle.js'), 'utf8');
for (const marke of ['/*__KI__*/', '/*__KATALOG__*/null']) {
  if (quelle.split(marke).length !== 2) throw new Error('Marke fehlt oder doppelt: ' + marke);
}
const kopf = '/* GEBAUTE DATEI: nicht von Hand ändern. Quelle: worker/quelle.js, app/ki.js, data/passes.json.\n' +
  '   Bauen: node tools/build_worker.mjs. Diese ganze Datei kommt in Cloudflare (siehe worker/README.md). */\n\n';
quelle = kopf + quelle
  .replace('/*__KI__*/', () => kiText.trim())
  .replace('/*__KATALOG__*/null', () => JSON.stringify(katalog, null, 1));
writeFileSync(join(root, 'worker', 'kpal-ki.js'), quelle);
console.log('worker/kpal-ki.js', Math.round(Buffer.byteLength(quelle) / 1024), 'KB |', Object.keys(katalog).join(', '));
