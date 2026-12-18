import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/kpal-ki.js';

const ENV = { ONEMIN_API_KEY: 'test-schluessel', KPAL_SCHULCODE: 'Test-Schulcode-1' };
const SITE = 'https://schule-al.github.io';
const SYSTEM = '## Deine Rolle\nDu hilfst Lehrpersonen.';
const USER = '## Beschreibung der Lehrperson\n"""\nWir haben Fotos gemacht.\n"""';

let ipZahl = 1;
function req(path, body, opts) {
  opts = opts || {};
  const headers = { 'Content-Type': 'application/json', 'CF-Connecting-IP': opts.ip || ('10.0.0.' + (ipZahl++)) };
  if (opts.origin !== undefined) { if (opts.origin !== null) headers.Origin = opts.origin; } else headers.Origin = SITE;
  return new Request('https://kpal-ki.schule-al.workers.dev' + path, {
    method: opts.method || 'POST', headers: headers, body: body === undefined ? undefined : JSON.stringify(body)
  });
}
function frage(extra, opts) {
  return req('/frage', Object.assign({ code: 'Test-Schulcode-1', geraet: 'geraet' + Math.random().toString(36).slice(2, 12), system: SYSTEM, user: USER }, extra || {}), opts);
}

const echtesFetch = globalThis.fetch;
function kiAttrappe(antwortFn) {
  const aufrufe = [];
  globalThis.fetch = async function (url, init) {
    aufrufe.push({ url: String(url), init: init, body: JSON.parse(init.body) });
    return antwortFn(url, init);
  };
  return aufrufe;
}
const KI_OK = () => new Response(JSON.stringify({
  aiRecord: { teamUser: { creditLimit: 500000, usedCredit: 120000 }, aiRecordDetail: { resultObject: ['KPAL-ANTWORT\nZ2.1-1.1-3 | Passt.\nKPAL-ENDE'] } }
}), { status: 200, headers: { 'Content-Type': 'application/json' } });

test.afterEach(() => { globalThis.fetch = echtesFetch; });

test('Statusseite verrät keine Geheimnisse', async () => {
  const r = await worker.fetch(new Request('https://x.workers.dev/'), ENV);
  const t = await r.text();
  assert.equal(r.status, 200);
  assert.match(t, /Schulcode: gesetzt/);
  assert.match(t, /1min\.ai-Schlüssel: gesetzt/);
  assert.ok(!t.includes('Test-Schulcode-1') && !t.includes('test-schluessel'));
  assert.match(t, /Code-Version: \d{4}-\d{2}-\d{2}/);
  const leer = await (await worker.fetch(new Request('https://x.workers.dev/'), {})).text();
  assert.match(leer, /Schulcode: FEHLT/);
});

test('Vorabfrage (CORS) nur für die Schul-Webseite und die heruntergeladene Datei', async () => {
  const gut = await worker.fetch(req('/frage', undefined, { method: 'OPTIONS' }), ENV);
  assert.equal(gut.status, 204);
  assert.equal(gut.headers.get('Access-Control-Allow-Origin'), SITE);
  const datei = await worker.fetch(req('/frage', undefined, { method: 'OPTIONS', origin: 'null' }), ENV);
  assert.equal(datei.status, 204);
  assert.equal(datei.headers.get('Access-Control-Allow-Origin'), 'null');
  const fremd = await worker.fetch(req('/frage', undefined, { method: 'OPTIONS', origin: 'https://boese.example' }), ENV);
  assert.equal(fremd.status, 403);
  assert.equal(fremd.headers.get('Access-Control-Allow-Origin'), null);
});

test('Fremde Webseiten und Anfragen ohne Herkunft werden abgewiesen', async () => {
  const aufrufe = kiAttrappe(KI_OK);
  assert.equal((await worker.fetch(frage({}, { origin: 'https://boese.example' }), ENV)).status, 403);
  assert.equal((await worker.fetch(frage({}, { origin: null }), ENV)).status, 403);
  assert.equal(aufrufe.length, 0);
});

test('Schulcode prüfen: richtig, falsch, leer; Leerzeichen am Rand zählen nicht', async () => {
  assert.equal((await worker.fetch(req('/pruefen', { code: 'Test-Schulcode-1' }), ENV)).status, 200);
  assert.equal((await worker.fetch(req('/pruefen', { code: '  Test-Schulcode-1 ' }), ENV)).status, 200);
  const falsch = await worker.fetch(req('/pruefen', { code: 'test-schulcode-1' }), ENV);
  assert.equal(falsch.status, 401);
  assert.deepEqual(await falsch.json(), { fehler: 'schulcode' });
  assert.equal((await worker.fetch(req('/pruefen', { code: '' }), ENV)).status, 401);
  assert.equal((await worker.fetch(req('/pruefen', {}), ENV)).status, 401);
});

test('Mehrere Schulcodes (zum Wechseln) mit Komma getrennt', async () => {
  const env = Object.assign({}, ENV, { KPAL_SCHULCODE: 'Alt-Code-1, Neu-Code-2' });
  assert.equal((await worker.fetch(req('/pruefen', { code: 'Alt-Code-1' }), env)).status, 200);
  assert.equal((await worker.fetch(req('/pruefen', { code: 'Neu-Code-2' }), env)).status, 200);
  assert.equal((await worker.fetch(req('/pruefen', { code: 'Alt-Code-1, Neu-Code-2' }), env)).status, 401);
});

test('Ohne Geheimnisse in Cloudflare: klare Meldung statt Absturz', async () => {
  const r = await worker.fetch(req('/pruefen', { code: 'x' }), { KPAL_SCHULCODE: 'x' });
  assert.equal(r.status, 503);
  assert.deepEqual(await r.json(), { fehler: 'einrichtung' });
});

test('Zu viele falsche Schulcodes von einem Anschluss: Sperre', async () => {
  const ip = '192.168.77.1';
  let letzte;
  for (let i = 0; i < 21; i++) letzte = await worker.fetch(req('/pruefen', { code: 'falsch' + i }, { ip: ip }), ENV);
  assert.equal(letzte.status, 429);
  const body = await letzte.json();
  assert.equal(body.fehler, 'zu-viele-versuche');
  assert.ok(body.warten > 0);
  /* auch der richtige Code geht dann vorübergehend nicht */
  assert.equal((await worker.fetch(req('/pruefen', { code: 'Test-Schulcode-1' }, { ip: ip }), ENV)).status, 429);
});

test('Frage: geht mit richtigem Code an 1min.ai, Schlüssel nur im Kopf, Antwort und Credits zurück', async () => {
  const aufrufe = kiAttrappe(KI_OK);
  const r = await worker.fetch(frage(), ENV);
  assert.equal(r.status, 200);
  const body = await r.json();
  assert.match(body.text, /KPAL-ANTWORT/);
  assert.deepEqual(body.credits, { limit: 500000, used: 120000 });
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), SITE);
  assert.equal(aufrufe.length, 1);
  const a = aufrufe[0];
  assert.equal(a.url, 'https://api.1min.ai/api/chat-with-ai');
  assert.equal(a.init.headers['API-KEY'], 'test-schluessel');
  assert.equal(a.body.type, 'UNIFY_CHAT_WITH_AI');
  assert.equal(a.body.model, 'claude-sonnet-5-5');
  /* genau wie das Beispiel in der Doku von 1min.ai: promptObject nur mit prompt */
  assert.deepEqual(a.body.promptObject, { prompt: SYSTEM + '\n\n' + USER });
  assert.equal(body.modell, 'claude-sonnet-5-5');
  /* der Schulcode geht nicht an 1min.ai */
  assert.ok(!JSON.stringify(a.body).includes('Test-Schulcode-1'));
});

test('Frage mit falschem Code erreicht 1min.ai nie', async () => {
  const aufrufe = kiAttrappe(KI_OK);
  const r = await worker.fetch(frage({ code: 'Falsch' }), ENV);
  assert.equal(r.status, 401);
  assert.equal(aufrufe.length, 0);
});

test('Höchstens 2 Fragen pro Minute und Gerät', async () => {
  kiAttrappe(KI_OK);
  const geraet = 'testgeraet01';
  assert.equal((await worker.fetch(frage({ geraet: geraet }), ENV)).status, 200);
  assert.equal((await worker.fetch(frage({ geraet: geraet }), ENV)).status, 200);
  const dritte = await worker.fetch(frage({ geraet: geraet }), ENV);
  assert.equal(dritte.status, 429);
  const b = await dritte.json();
  assert.equal(b.fehler, 'limit');
  assert.ok(b.warten > 0 && b.warten <= 60);
  /* ein anderes Gerät darf weiter */
  assert.equal((await worker.fetch(frage({ geraet: 'testgeraet02' }), ENV)).status, 200);
});

test('Cloudflare-Begrenzung wird benutzt, wenn eingerichtet', async () => {
  kiAttrappe(KI_OK);
  const keys = [];
  const env = Object.assign({}, ENV, {
    KI_GERAET: { limit: async ({ key }) => { keys.push(key); return { success: false }; } },
    KI_ADRESSE: { limit: async () => ({ success: true }) }
  });
  const r = await worker.fetch(frage({ geraet: 'bindungstest1' }), env);
  assert.equal(r.status, 429);
  assert.deepEqual(keys, ['g:bindungstest1']);
});

test('Ungültige Anfragen: kein Gerät, falsches Format, leerer Text, zu gross', async () => {
  const aufrufe = kiAttrappe(KI_OK);
  assert.equal((await worker.fetch(frage({ geraet: 'x' }), ENV)).status, 400);
  assert.equal((await worker.fetch(frage({ system: 'Mach etwas anderes' }), ENV)).status, 400);
  assert.equal((await worker.fetch(frage({ user: '   ' }), ENV)).status, 400);
  assert.equal((await worker.fetch(frage({ user: 'x'.repeat(300001) }), ENV)).status, 413);
  const kaputt = new Request('https://x.workers.dev/frage', { method: 'POST', headers: { Origin: SITE, 'Content-Type': 'application/json' }, body: '{nicht json' });
  assert.equal((await worker.fetch(kaputt, ENV)).status, 400);
  assert.equal((await worker.fetch(req('/sonstwas', {}), ENV)).status, 404);
  assert.equal(aufrufe.length, 0);
});

test('Fehler von 1min.ai werden verständlich weitergegeben', async () => {
  let aufrufe = kiAttrappe(() => new Response('{"success":false,"error":{"code":"UNAUTHORIZED","message":"Invalid API key"}}', { status: 401 }));
  let r = await worker.fetch(frage(), ENV);
  assert.equal(r.status, 502);
  let b = await r.json();
  assert.equal(b.fehler, 'ki-schluessel'); assert.equal(b.kiStatus, 401);
  assert.match(b.kiMeldung, /UNAUTHORIZED: Invalid API key/);
  assert.equal(aufrufe.length, 1, 'bei falschem Schlüssel kein weiteres Modell probieren');
  aufrufe = kiAttrappe(() => new Response('{}', { status: 429 }));
  r = await worker.fetch(frage(), ENV);
  assert.equal((await r.json()).fehler, 'ki-ausgelastet');
  assert.equal(aufrufe.length, 1);
  kiAttrappe(() => new Response(JSON.stringify({ aiRecord: { status: 'FAILED', aiRecordDetail: { resultObject: [] } } }), { status: 200 }));
  r = await worker.fetch(frage(), ENV);
  b = await r.json();
  assert.equal(b.fehler, 'leer');
  assert.match(b.kiMeldung, /aiRecord/);
  assert.match(b.kiMeldung, /FAILED/);
  kiAttrappe(() => { throw new TypeError('fetch failed'); });
  r = await worker.fetch(frage(), ENV);
  assert.equal(r.status, 504);
  assert.equal((await r.json()).fehler, 'verbindung');
});

test('Antwort als Text statt Liste und eigenes Modell', async () => {
  const aufrufe = kiAttrappe(() => new Response(JSON.stringify({ aiRecord: { aiRecordDetail: { resultObject: 'KPAL-ANTWORT\nKEINE\nKPAL-ENDE' } } }), { status: 200 }));
  const r = await worker.fetch(frage(), Object.assign({}, ENV, { MODELL: 'claude-opus-5-5' }));
  const b = await r.json();
  assert.equal(b.text, 'KPAL-ANTWORT\nKEINE\nKPAL-ENDE');
  assert.equal(b.credits, null);
  assert.equal(aufrufe[0].body.model, 'claude-opus-5-5');
});

test('Unbekanntes Modell: nächstes Modell der Liste probieren und melden, welches geantwortet hat', async () => {
  const aufrufe = kiAttrappe((url, init) => {
    const m = JSON.parse(init.body).model;
    if (m === 'claude-sonnet-5-5') return new Response(JSON.stringify({ success: false, error: { code: 'INVALID_REQUEST', message: 'Model not supported' } }), { status: 400 });
    return KI_OK();
  });
  const r = await worker.fetch(frage(), ENV);
  assert.equal(r.status, 200);
  const b = await r.json();
  assert.equal(b.modell, 'us.anthropic.claude-sonnet-5-5');
  assert.deepEqual(aufrufe.map(a => a.body.model), ['claude-sonnet-5-5', 'us.anthropic.claude-sonnet-5-5']);
});

test('Alle Modelle abgelehnt: Fehlermeldung von 1min.ai mit Feldern zurückgeben', async () => {
  const aufrufe = kiAttrappe(() => new Response(JSON.stringify({ success: false, error: { code: 'PROMPT_OBJECT_VALIDATION_FAILED', message: 'Invalid prompt object', details: [{ field: 'model', message: 'is not allowed' }] } }), { status: 422 }));
  const r = await worker.fetch(frage(), ENV);
  assert.equal(r.status, 502);
  const b = await r.json();
  assert.equal(b.fehler, 'ki'); assert.equal(b.kiStatus, 422);
  assert.match(b.kiMeldung, /PROMPT_OBJECT_VALIDATION_FAILED: Invalid prompt object \(model: is not allowed\)/);
  /* Reihenfolge kann sich ändern: das zuletzt angenommene Modell kommt zuerst */
  assert.deepEqual([...b.versucht].sort(), ['claude-sonnet-4-6', 'claude-sonnet-5-5', 'us.anthropic.claude-sonnet-5-5']);
  assert.equal(aufrufe.length, 3);
  assert.ok(b.kiMeldung.length <= 300);
});

test('Mit eigenem MODELL nur dieses probieren', async () => {
  const aufrufe = kiAttrappe(() => new Response('{"error":{"code":"INVALID_REQUEST","message":"bad model"}}', { status: 400 }));
  const r = await worker.fetch(frage(), Object.assign({}, ENV, { MODELL: 'mein-modell' }));
  const b = await r.json();
  assert.deepEqual(b.versucht, ['mein-modell']);
  assert.equal(aufrufe.length, 1);
});

/* ---------- Recherche zu genannten Programmen ---------- */
function rechercheAttrappe(opts) {
  opts = opts || {};
  return kiAttrappe((url, init) => {
    const b = JSON.parse(init.body);
    const p = b.promptObject.prompt;
    const ok = (t) => new Response(JSON.stringify({ aiRecord: { teamUser: { creditLimit: 500000, usedCredit: 1 }, aiRecordDetail: { resultObject: [t] } } }), { status: 200 });
    if (p.startsWith('Lies die Nachricht einer Lehrperson')) return ok(opts.namen === undefined ? 'Book Creator' : opts.namen);
    if (p.startsWith('Recherchiere kurz')) {
      if (opts.sucheFehler) return new Response('{}', { status: 500 });
      return ok(opts.suche || 'Book Creator ist eine App, mit der Kinder eigene E-Books mit Text, Bild und Ton gestalten.');
    }
    return ok('KPAL-ANTWORT\nZ2.1-3.1-1 | Text gestaltet.\nKPAL-ENDE');
  });
}
const NACHRICHT = 'Wir haben mit Book Creator ein E-Book gestaltet.';

test('Recherche: genanntes Programm erkennen, mit Websuche nachschlagen, Ergebnis vor dem Dialog einfügen', async () => {
  const aufrufe = rechercheAttrappe();
  const r = await worker.fetch(frage({ nachricht: NACHRICHT }), ENV);
  assert.equal(r.status, 200);
  const b = await r.json();
  assert.equal(aufrufe.length, 3);
  assert.ok(aufrufe[0].body.promptObject.prompt.includes(NACHRICHT));
  assert.equal(aufrufe[0].body.promptObject.settings, undefined, 'Namen erkennen ohne Websuche');
  assert.ok(aufrufe[1].body.promptObject.prompt.includes('«Book Creator»'));
  assert.equal(aufrufe[1].body.promptObject.settings.webSearchSettings.webSearch, true);
  const haupt = aufrufe[2].body.promptObject.prompt;
  const iR = haupt.indexOf('## Recherche zu genannten Programmen'), iU = haupt.indexOf(USER);
  assert.ok(haupt.startsWith(SYSTEM) && iR > 0 && iU > iR);
  assert.ok(haupt.includes('- Book Creator: Book Creator ist eine App'));
  assert.deepEqual(b.recherche, [{ name: 'Book Creator', text: 'Book Creator ist eine App, mit der Kinder eigene E-Books mit Text, Bild und Ton gestalten.' }]);
  assert.match(b.text, /KPAL-ANTWORT/);
});

test('Recherche: kein Programm genannt, dann keine Websuche und kein Abschnitt', async () => {
  const aufrufe = rechercheAttrappe({ namen: 'KEINE' });
  const r = await worker.fetch(frage({ nachricht: 'Wir haben Fotos sortiert.' }), ENV);
  const b = await r.json();
  assert.equal(aufrufe.length, 2);
  assert.ok(!aufrufe[1].body.promptObject.prompt.includes('## Recherche'));
  assert.deepEqual(b.recherche, []);
});

test('Recherche: schon Bekanntes wird mitgegeben, nicht nochmals gesucht und eingefügt', async () => {
  const aufrufe = rechercheAttrappe({ namen: 'Book Creator\nScratch' });
  const bekannt = [{ name: 'Book Creator', text: 'App für E-Books.' }];
  const r = await worker.fetch(frage({ nachricht: 'Und dann noch Scratch.', recherche: bekannt }), ENV);
  const b = await r.json();
  assert.ok(aufrufe[0].body.promptObject.prompt.includes('Book Creator'), 'Bekanntes wird beim Erkennen genannt');
  const suchen = aufrufe.filter(a => a.body.promptObject.prompt.startsWith('Recherchiere kurz'));
  assert.equal(suchen.length, 1);
  assert.ok(suchen[0].body.promptObject.prompt.includes('«Scratch»'));
  const haupt = aufrufe[aufrufe.length - 1].body.promptObject.prompt;
  assert.ok(haupt.includes('- Book Creator: App für E-Books.') && haupt.includes('- Scratch: '));
  assert.deepEqual(b.recherche.map(x => x.name), ['Scratch']);
});

test('Recherche: höchstens 3 Programme, keine doppelten, keine Aufzählungszeichen', async () => {
  const aufrufe = rechercheAttrappe({ namen: '- «Scratch»\n* Book Creator\nscratch\nAntolin\nLernwerkstatt\nBee-Bot' });
  await worker.fetch(frage({ nachricht: 'viel' }), ENV);
  const namen = aufrufe.filter(a => a.body.promptObject.prompt.startsWith('Recherchiere kurz')).map(a => a.body.promptObject.prompt.match(/«([^»]+)»/)[1]);
  assert.deepEqual(namen, ['Scratch', 'Book Creator', 'Antolin']);
});

test('Recherche: Websuche scheitert, dann NICHTS GEFUNDEN und die Hauptfrage läuft trotzdem', async () => {
  const aufrufe = rechercheAttrappe({ sucheFehler: true });
  const r = await worker.fetch(frage({ nachricht: NACHRICHT }), ENV);
  assert.equal(r.status, 200);
  const b = await r.json();
  assert.deepEqual(b.recherche, [{ name: 'Book Creator', text: 'NICHTS GEFUNDEN' }]);
  assert.ok(aufrufe[aufrufe.length - 1].body.promptObject.prompt.includes('- Book Creator: NICHTS GEFUNDEN'));
});

test('Recherche ausgeschaltet (RECHERCHE=aus): nur die Hauptfrage', async () => {
  const aufrufe = rechercheAttrappe();
  const r = await worker.fetch(frage({ nachricht: NACHRICHT }), Object.assign({}, ENV, { RECHERCHE: 'aus' }));
  assert.equal(r.status, 200);
  assert.equal(aufrufe.length, 1);
});

test('Recherche: fremde Felder in der mitgeschickten Recherche werden bereinigt und gekürzt', async () => {
  const aufrufe = rechercheAttrappe({ namen: 'KEINE' });
  const viel = [];
  for (let i = 0; i < 15; i++) viel.push({ name: 'P' + i, text: 'x'.repeat(900) });
  viel.push({ name: 5, text: null }, 'kaputt');
  await worker.fetch(frage({ nachricht: 'x', recherche: viel }), ENV);
  const haupt = aufrufe[aufrufe.length - 1].body.promptObject.prompt;
  const zeilen = haupt.split('\n').filter(z => /^- P\d+: /.test(z));
  assert.equal(zeilen.length, 10);
  assert.ok(zeilen.every(z => z.length < 620));
});

test('Das zuletzt angenommene Modell wird bei der nächsten Frage zuerst probiert', async () => {
  let aufrufe = kiAttrappe((url, init) => JSON.parse(init.body).model === 'claude-sonnet-4-6' ? KI_OK() : new Response('{"error":{"code":"INVALID_REQUEST"}}', { status: 400 }));
  let r = await worker.fetch(frage(), ENV);
  assert.equal((await r.json()).modell, 'claude-sonnet-4-6');
  aufrufe = kiAttrappe((url, init) => JSON.parse(init.body).model === 'claude-sonnet-4-6' ? KI_OK() : new Response('{}', { status: 400 }));
  r = await worker.fetch(frage(), ENV);
  assert.equal(r.status, 200);
  assert.deepEqual(aufrufe.map(a => a.body.model), ['claude-sonnet-4-6']);
});
