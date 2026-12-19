/* KPAL-KI: Vermittler zwischen der KPAL-App und 1min.ai (Cloudflare Worker).

   Was er tut:
   - prüft den Schulcode (nur wer ihn kennt, kann die KI benutzen),
   - lässt nur Anfragen von der Schul-Webseite (und von der heruntergeladenen Datei) zu,
   - begrenzt: höchstens 20 Anfragen pro Minute und Schulhaus-Anschluss (schon vor der Prüfung des Codes),
     höchstens 2 Fragen pro Minute und Gerät,
   - baut den Auftrag an die KI selbst (Regeln und Kompetenzen des KITS-Passes sind eingebaut);
     die App schickt nur die Nachricht, das bisherige Gespräch und welche Pässe gemeint sind,
   - schlägt genannte Programme kurz mit der Websuche von 1min.ai nach (ausschalten mit RECHERCHE=aus),
   - schickt den Auftrag an 1min.ai (Claude Sonnet) und gibt die Antwort zurück.

   Geheimnisse (nur in Cloudflare unter «Variables and Secrets», nie auf GitHub):
   - ONEMIN_API_KEY  der API-Schlüssel von 1min.ai
   - KPAL_SCHULCODE  der Schulcode; mehrere Codes mit Komma trennen (zum Wechseln)
   Freiwillig: MODELL (sonst werden die Modelle in MODELLE der Reihe nach probiert), ERLAUBTE_URSPRUENGE (mit Komma getrennt).

   Der Worker speichert nichts und schreibt keine Texte ins Protokoll. */

const STANDARD_URSPRUENGE = ['https://schule-al.github.io', 'null'];
const CODE_VERSION = '2026-12-19a';
const CODE_MIN = 20;         /* kürzere Schulcodes meldet /pruefen als zu kurz */
const NACHRICHT_MAX = 4000;  /* Zeichen der neuen Nachricht */
const VERLAUF_MAX = 40;      /* Beiträge im mitgeschickten Gespräch (der Auftrag nimmt davon höchstens 12) */

/* Regeln für den Auftrag: derselbe Baustein wie in der App (app/ki.js), beim Bauen eingefügt */
const KPALKI = (function () {
  const module = { exports: {} };
  /*__KI__*/
  return module.exports;
})();
/* Kompetenzen der fünf KITS-Pässe, beim Bauen aus data/passes.json erzeugt: { id: { name, liste } } */
const KATALOG = /*__KATALOG__*/null;
/* Modellnamen bei 1min.ai: nacheinander probieren, bis einer angenommen wird (ohne MODELL-Einstellung) */
const MODELLE = ['claude-sonnet-5-5', 'us.anthropic.claude-sonnet-5-5', 'claude-sonnet-4-6'];
const API = 'https://api.1min.ai/api/chat-with-ai';
const MAX_ZEICHEN = 300000;  /* höchstens so gross darf eine Anfrage sein (Bytes / 4) */
const PRO_GERAET = 2;        /* Fragen pro Minute und Gerät */
const PRO_ADRESSE = 20;      /* Fragen pro Minute und Internet-Anschluss (ein ganzes Schulhaus teilt sich meist einen) */
const FEHL_MAX = 20;         /* falsche Schulcodes pro 10 Minuten und Anschluss */
const FEHL_FENSTER = 10 * 60 * 1000;
const KI_WARTEZEIT = 150000; /* ms, so lange wartet der Worker auf 1min.ai (Recherche und Antwort zusammen) */

/* Einfacher Zähler im Speicher, falls keine Cloudflare-Begrenzung eingerichtet ist.
   Er gilt pro Server-Instanz und ist darum nur ein Notbehelf. */
const zaehler = new Map();
function zaehle(schluessel, grenze, fensterMs, jetzt) {
  if (zaehler.size > 5000) {
    for (const [k, v] of zaehler) if (v.bis <= jetzt) zaehler.delete(k);
  }
  let e = zaehler.get(schluessel);
  if (!e || e.bis <= jetzt) { e = { n: 0, bis: jetzt + fensterMs }; zaehler.set(schluessel, e); }
  if (e.n >= grenze) return { ok: false, warten: Math.max(1, Math.ceil((e.bis - jetzt) / 1000)) };
  e.n++;
  return { ok: true, warten: 0 };
}
function stand(schluessel, grenze, jetzt) {
  const e = zaehler.get(schluessel);
  if (!e || e.bis <= jetzt || e.n < grenze) return { ok: true, warten: 0 };
  return { ok: false, warten: Math.max(1, Math.ceil((e.bis - jetzt) / 1000)) };
}

async function begrenze(bindung, schluessel, grenze, jetzt) {
  if (bindung && typeof bindung.limit === 'function') {
    const r = await bindung.limit({ key: schluessel });
    return r && r.success ? { ok: true, warten: 0 } : { ok: false, warten: 60 };
  }
  return zaehle(schluessel, grenze, 60000, jetzt);
}

async function hash(text) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
}
/* Vergleicht in gleicher Zeit, egal wo sich die Codes unterscheiden */
async function codeStimmt(eingabe, geheim) {
  const gegeben = String(eingabe == null ? '' : eingabe).trim();
  const codes = String(geheim || '').split(/[,\n]/).map(function (c) { return c.trim(); }).filter(Boolean);
  if (!gegeben || !codes.length || gegeben.length > 200) return false;
  const a = await hash(gegeben);
  let gefunden = 0;
  for (const c of codes) {
    const b = await hash(c);
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
    gefunden |= (diff === 0 ? 1 : 0);
  }
  return gefunden === 1;
}

function erlaubt(env) {
  return env.ERLAUBTE_URSPRUENGE
    ? String(env.ERLAUBTE_URSPRUENGE).split(',').map(function (s) { return s.trim(); }).filter(Boolean)
    : STANDARD_URSPRUENGE;
}

function corsKoepfe(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}

function antwort(obj, status, koepfe) {
  return new Response(JSON.stringify(obj), {
    status: status,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }, koepfe || {})
  });
}

function zahl(x) { const n = Number(x); return Number.isFinite(n) ? n : null; }

function textAus(daten) {
  const d = daten && daten.aiRecord && daten.aiRecord.aiRecordDetail;
  const r = d ? d.resultObject : null;
  if (Array.isArray(r)) return r.map(function (x) { return typeof x === 'string' ? x : JSON.stringify(x); }).join('\n').trim();
  if (typeof r === 'string') return r.trim();
  return '';
}

function creditsAus(daten) {
  const tu = daten && daten.aiRecord && daten.aiRecord.teamUser;
  if (!tu) return null;
  const limit = zahl(tu.creditLimit), used = zahl(tu.usedCredit);
  if (limit == null && used == null) return null;
  return { limit: limit, used: used };
}

/* Fehlermeldung von 1min.ai kurz zusammenfassen (Code, Text, Felder), höchstens 300 Zeichen */
function meldungAus(text) {
  let m = '';
  try {
    const d = JSON.parse(text);
    const e = (d && (d.error || d)) || {};
    m = [e.code, e.message].filter(Boolean).join(': ');
    if (Array.isArray(e.details) && e.details.length) {
      m += ' (' + e.details.slice(0, 3).map(function (x) { return [x.field, x.message].filter(Boolean).join(': '); }).join('; ') + ')';
    }
  } catch (err) { m = ''; }
  if (!m) m = String(text || '').replace(/\s+/g, ' ').trim();
  return m.slice(0, 300);
}

/* Wenn kein Text kommt: Aufbau der Antwort zeigen (nur Feldnamen und Status, keine Inhalte) */
function aufbauAus(daten) {
  if (!daten || typeof daten !== 'object') return 'keine JSON-Antwort';
  const teile = ['Felder: ' + Object.keys(daten).slice(0, 10).join(', ')];
  const rec = daten.aiRecord;
  if (rec && typeof rec === 'object') {
    teile.push('aiRecord: ' + Object.keys(rec).slice(0, 15).join(', '));
    if (rec.status) teile.push('Status: ' + String(rec.status).slice(0, 40));
  }
  return teile.join(' | ').slice(0, 300);
}

async function frageModell(env, modell, prompt, signal, settings) {
  const promptObject = { prompt: prompt };
  if (settings) promptObject.settings = settings;
  const res = await fetch(API, {
    method: 'POST',
    headers: { 'API-KEY': env.ONEMIN_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'UNIFY_CHAT_WITH_AI', model: modell, promptObject: promptObject }),
    signal: signal
  });
  if (!res.ok) return { ok: false, status: res.status, meldung: meldungAus(await res.text()) };
  let daten = null;
  try { daten = await res.json(); } catch (e) { daten = null; }
  return { ok: true, daten: daten };
}

/* Modell, das zuletzt angenommen wurde (pro Server-Instanz): wird zuerst probiert */
let bewaehrt = null;

async function frageMitModellen(env, prompt, signal, settings) {
  let modelle = env.MODELL ? [String(env.MODELL).trim()] : MODELLE.slice();
  if (!env.MODELL && bewaehrt && modelle.indexOf(bewaehrt) > 0) {
    modelle = [bewaehrt].concat(modelle.filter(function (m) { return m !== bewaehrt; }));
  }
  const versucht = [];
  let letzter = null;
  for (const modell of modelle) {
    versucht.push(modell);
    const r = await frageModell(env, modell, prompt, signal, settings);
    if (r.ok) {
      if (!env.MODELL) bewaehrt = modell;
      return { ok: true, daten: r.daten, text: textAus(r.daten), modell: modell, versucht: versucht };
    }
    letzter = r;
    /* nur bei abgelehnter Anfrage (zum Beispiel unbekanntes Modell) das nächste Modell probieren */
    if (r.status !== 400 && r.status !== 404 && r.status !== 422) break;
  }
  return { ok: false, status: letzter.status, meldung: letzter.meldung, versucht: versucht };
}

/* ---------- Kurze Recherche zu genannten Programmen ---------- */
const RECHERCHE_MAX = 3;        /* höchstens so viele neue Programme pro Frage nachschlagen */
const RECHERCHE_BEKANNT = 10;   /* höchstens so viele schon bekannte Einträge mitnehmen */
const RECHERCHE_ZEICHEN = 600;  /* Länge eines Eintrags */
const NICHTS = 'NICHTS GEFUNDEN';

function bereinigeRecherche(liste) {
  if (!Array.isArray(liste)) return [];
  const out = [];
  for (const r of liste) {
    if (!r || typeof r.name !== 'string' || typeof r.text !== 'string') continue;
    const name = r.name.replace(/\s+/g, ' ').trim().slice(0, 60);
    const text = r.text.replace(/\s+/g, ' ').trim().slice(0, RECHERCHE_ZEICHEN);
    if (name && text) out.push({ name: name, text: text });
    if (out.length >= RECHERCHE_BEKANNT) break;
  }
  return out;
}

function rechercheBlock(liste) {
  if (!liste.length) return '';
  return '## Recherche zu genannten Programmen\n\n' + liste.map(function (r) { return '- ' + r.name + ': ' + r.text; }).join('\n');
}

/* Welche Programme, Apps, Websites oder Geräte nennt die Lehrperson? (ohne Websuche, kurzer Auftrag) */
async function namenAus(env, nachricht, bekannt, signal) {
  const prompt = 'Lies die Nachricht einer Lehrperson. Nenne jedes Programm, jede App, Website, Lernplattform, jedes Lernspiel und jedes digitale Gerät mit einem Eigennamen, das darin vorkommt ' +
    '(zum Beispiel «Book Creator», «Scratch», «Bee-Bot», «Antolin»). Keine allgemeinen Wörter wie Computer, Tablet, Laptop, Internet, Kamera oder Drucker.' +
    (bekannt.length ? ' Diese sind schon nachgeschlagen, nenne sie nicht: ' + bekannt.join(', ') + '.' : '') +
    ' Antworte nur mit den Namen, einer pro Zeile, höchstens ' + RECHERCHE_MAX + '. Gibt es keine, antworte genau: KEINE' +
    '\n\nNachricht:\n"""\n' + String(nachricht).slice(0, 2000).replace(/"""/g, '“””') + '\n"""';
  const r = await frageMitModellen(env, prompt, signal, null);
  if (!r.ok || !r.text) return [];
  const schon = bekannt.map(function (n) { return n.toLowerCase(); });
  const namen = [];
  for (const zeile of r.text.split(/\r?\n/)) {
    const n = zeile.replace(/^[\s\-*•\d.)]+/, '').replace(/[«»"“”„*`]/g, '').trim();
    if (!n || /^keine\b/i.test(n) || n.length < 2 || n.length > 60) continue;
    if (schon.indexOf(n.toLowerCase()) >= 0) continue;
    schon.push(n.toLowerCase());
    namen.push(n);
    if (namen.length >= RECHERCHE_MAX) break;
  }
  return namen;
}

/* Ein Programm mit der Websuche von 1min.ai kurz nachschlagen */
async function recherchiere(env, name, signal) {
  const prompt = 'Recherchiere kurz im Internet: Was ist «' + name + '», und wofür wird es in der Schule benutzt (Volksschule, Kinder von 4 bis 15 Jahren)? ' +
    'Antworte auf Deutsch in Schweizer Rechtschreibung, in höchstens drei Sätzen, ohne Links. Findest du nichts Verlässliches, antworte genau: ' + NICHTS;
  try {
    const r = await frageMitModellen(env, prompt, signal, { webSearchSettings: { webSearch: true, numOfSite: 3, maxWord: 800 } });
    const text = r.ok && r.text ? r.text.replace(/\s+/g, ' ').trim().slice(0, RECHERCHE_ZEICHEN) : '';
    return { name: name, text: text || NICHTS };
  } catch (e) {
    if (e && e.name === 'AbortError') throw e;
    return { name: name, text: NICHTS };
  }
}

async function frageKI(env, teile) {
  const ctrl = new AbortController();
  const timer = setTimeout(function () { ctrl.abort(); }, KI_WARTEZEIT);
  try {
    const bekannt = bereinigeRecherche(teile.recherche);
    let neu = [];
    if (env.RECHERCHE !== 'aus' && typeof teile.nachricht === 'string' && teile.nachricht.trim()) {
      let namen = [];
      try { namen = await namenAus(env, teile.nachricht, bekannt.map(function (r) { return r.name; }), ctrl.signal); }
      catch (e) { if (e && e.name === 'AbortError') throw e; namen = []; }
      neu = await Promise.all(namen.map(function (n) { return recherchiere(env, n, ctrl.signal); }));
    }
    const block = rechercheBlock(bekannt.concat(neu));
    const prompt = teile.system + (block ? '\n\n' + block : '') + '\n\n' + teile.user;
    const r = await frageMitModellen(env, prompt, ctrl.signal, null);
    if (r.ok) {
      if (!r.text) return { status: 502, body: { fehler: 'leer', kiMeldung: aufbauAus(r.daten), modell: r.modell } };
      return { status: 200, body: { text: r.text, credits: creditsAus(r.daten), modell: r.modell, recherche: neu } };
    }
    const fehler = r.status === 401 || r.status === 403 ? 'ki-schluessel' : r.status === 429 ? 'ki-ausgelastet' : 'ki';
    return { status: 502, body: { fehler: fehler, kiStatus: r.status, kiMeldung: r.meldung, versucht: r.versucht } };
  } catch (e) {
    return { status: 504, body: { fehler: e && e.name === 'AbortError' ? 'zeit' : 'verbindung' } };
  } finally {
    clearTimeout(timer);
  }
}

/* Den Auftrag an die KI baut der Worker selbst. Von der App kommen nur:
   paesse (Kennungen wie "z21"), nachricht (Text), verlauf ([{rolle: "KI" oder "Lehrperson", text}]). */
function auftragAus(body) {
  const ids = Array.isArray(body.paesse) ? body.paesse : null;
  if (!ids || !ids.length || ids.length > 10) return { fehler: 'format' };
  const gewaehlt = Object.keys(KATALOG).filter(function (id) { return ids.indexOf(id) >= 0; });
  if (gewaehlt.length !== new Set(ids).size) return { fehler: 'format' };
  if (typeof body.nachricht !== 'string' || !body.nachricht.trim()) return { fehler: 'format' };
  if (body.nachricht.length > NACHRICHT_MAX) return { fehler: 'zu-gross' };
  let verlauf = [];
  if (body.verlauf !== undefined) {
    if (!Array.isArray(body.verlauf) || body.verlauf.length > VERLAUF_MAX) return { fehler: 'format' };
    for (const m of body.verlauf) {
      if (!m || (m.rolle !== 'KI' && m.rolle !== 'Lehrperson') || typeof m.text !== 'string') return { fehler: 'format' };
      verlauf.push({ rolle: m.rolle, text: m.text });
    }
  }
  const namen = gewaehlt.map(function (id) { return KATALOG[id].name; }).join('; ');
  const liste = gewaehlt.map(function (id) { return KATALOG[id].liste; }).join('\n');
  return { system: KPALKI.systemText(namen, liste), user: KPALKI.userText(body.nachricht, verlauf), nachricht: body.nachricht };
}

/* Was die App in den Einstellungen anzeigt (nur nach richtigem Schulcode) */
function einrichtung(env) {
  const codes = String(env.KPAL_SCHULCODE || '').split(/[,\n]/).map(function (c) { return c.trim(); }).filter(Boolean);
  return {
    version: CODE_VERSION,
    begrenzung: env.KI_GERAET && env.KI_ADRESSE ? 'cloudflare' : 'einfach',
    schulcodeKurz: codes.some(function (c) { return c.length < CODE_MIN; }),
    recherche: env.RECHERCHE === 'aus' ? 'aus' : 'an'
  };
}

async function bearbeite(request, env) {
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  const ok = origin !== null && erlaubt(env).indexOf(origin) >= 0;
  const cors = ok ? corsKoepfe(origin) : {};

  /* Öffentliche Statusseite: nur dass er läuft und welche Version. Einzelheiten nur mit Schulcode (POST /pruefen). */
  if (request.method === 'GET' && url.pathname === '/') {
    return new Response('KPAL-KI läuft.\nCode-Version: ' + CODE_VERSION + '\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  }
  if (request.method === 'OPTIONS') {
    return ok ? new Response(null, { status: 204, headers: cors }) : new Response(null, { status: 403 });
  }
  if (request.method !== 'POST' || (url.pathname !== '/pruefen' && url.pathname !== '/frage')) {
    return antwort({ fehler: 'unbekannt' }, 404, cors);
  }
  if (!ok) return antwort({ fehler: 'herkunft' }, 403);
  if (!env.KPAL_SCHULCODE || !env.ONEMIN_API_KEY) return antwort({ fehler: 'einrichtung' }, 503, cors);

  const laenge = Number(request.headers.get('Content-Length') || 0);
  if (laenge > MAX_ZEICHEN * 4) return antwort({ fehler: 'zu-gross' }, 413, cors);
  let body;
  try { body = JSON.parse(await request.text()); } catch (e) { return antwort({ fehler: 'format' }, 400, cors); }
  if (!body || typeof body !== 'object') return antwort({ fehler: 'format' }, 400, cors);

  const jetzt = Date.now();
  const adresse = request.headers.get('CF-Connecting-IP') || 'unbekannt';
  /* Begrenzung pro Anschluss schon vor der Prüfung des Codes: so lässt sich der Code nicht schnell durchprobieren */
  const a = await begrenze(env.KI_ADRESSE, 'a:' + adresse, PRO_ADRESSE, jetzt);
  if (!a.ok) return antwort({ fehler: 'limit', warten: a.warten }, 429, Object.assign({ 'Retry-After': String(a.warten) }, cors));
  const sperre = stand('fehl:' + adresse, FEHL_MAX, jetzt);
  if (!sperre.ok) return antwort({ fehler: 'zu-viele-versuche', warten: sperre.warten }, 429, Object.assign({ 'Retry-After': String(sperre.warten) }, cors));
  if (!(await codeStimmt(body.code, env.KPAL_SCHULCODE))) {
    zaehle('fehl:' + adresse, FEHL_MAX, FEHL_FENSTER, jetzt);
    return antwort({ fehler: 'schulcode' }, 401, cors);
  }
  /* Einzelheiten zur Einrichtung nur für Leute mit Schulcode (für die Einstellungen in der App) */
  if (url.pathname === '/pruefen') return antwort({ ok: true, kpal: 2, einrichtung: einrichtung(env) }, 200, cors);

  const geraet = typeof body.geraet === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(body.geraet) ? body.geraet : null;
  if (!geraet) return antwort({ fehler: 'format', kpal: 2 }, 400, cors);
  const auftrag = auftragAus(body);
  if (auftrag.fehler) return antwort({ fehler: auftrag.fehler, kpal: 2 }, auftrag.fehler === 'zu-gross' ? 413 : 400, cors);

  const g = await begrenze(env.KI_GERAET, 'g:' + geraet, PRO_GERAET, jetzt);
  if (!g.ok) return antwort({ fehler: 'limit', warten: g.warten }, 429, Object.assign({ 'Retry-After': String(g.warten) }, cors));

  const r = await frageKI(env, { system: auftrag.system, user: auftrag.user, nachricht: auftrag.nachricht, recherche: body.recherche });
  return antwort(r.body, r.status, cors);
}

export default {
  async fetch(request, env) {
    try {
      return await bearbeite(request, env || {});
    } catch (e) {
      return antwort({ fehler: 'intern' }, 500);
    }
  }
};
