/* KPAL-KI: Vermittler zwischen der KPAL-App und 1min.ai (Cloudflare Worker).

   Was er tut:
   - prüft den Schulcode (nur wer ihn kennt, kann die KI benutzen),
   - lässt nur Anfragen von der Schul-Webseite (und von der heruntergeladenen Datei) zu,
   - begrenzt: höchstens 2 Fragen pro Minute und Gerät, 20 pro Minute und Schulhaus-Anschluss,
   - schickt den Auftrag an 1min.ai (Claude Sonnet) und gibt die Antwort zurück.

   Geheimnisse (nur in Cloudflare unter «Variables and Secrets», nie auf GitHub):
   - ONEMIN_API_KEY  der API-Schlüssel von 1min.ai
   - KPAL_SCHULCODE  der Schulcode; mehrere Codes mit Komma trennen (zum Wechseln)
   Freiwillig: MODELL (sonst werden die Modelle in MODELLE der Reihe nach probiert), ERLAUBTE_URSPRUENGE (mit Komma getrennt).

   Der Worker speichert nichts und schreibt keine Texte ins Protokoll. */

const STANDARD_URSPRUENGE = ['https://schule-al.github.io', 'null'];
const CODE_VERSION = '2026-12-18b';
/* Modellnamen bei 1min.ai: nacheinander probieren, bis einer angenommen wird (ohne MODELL-Einstellung) */
const MODELLE = ['claude-sonnet-5-5', 'us.anthropic.claude-sonnet-5-5', 'claude-sonnet-4-6'];
const API = 'https://api.1min.ai/api/chat-with-ai';
const MAX_ZEICHEN = 300000;
const PRO_GERAET = 2;        /* Fragen pro Minute und Gerät */
const PRO_ADRESSE = 20;      /* Fragen pro Minute und Internet-Anschluss (ein ganzes Schulhaus teilt sich meist einen) */
const FEHL_MAX = 20;         /* falsche Schulcodes pro 10 Minuten und Anschluss */
const FEHL_FENSTER = 10 * 60 * 1000;
const KI_WARTEZEIT = 100000; /* ms, so lange wartet der Worker auf 1min.ai */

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

async function frageModell(env, modell, prompt, signal) {
  const res = await fetch(API, {
    method: 'POST',
    headers: { 'API-KEY': env.ONEMIN_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'UNIFY_CHAT_WITH_AI', model: modell, promptObject: { prompt: prompt } }),
    signal: signal
  });
  if (!res.ok) return { ok: false, status: res.status, meldung: meldungAus(await res.text()) };
  let daten = null;
  try { daten = await res.json(); } catch (e) { daten = null; }
  return { ok: true, daten: daten };
}

async function frageKI(env, system, user) {
  const ctrl = new AbortController();
  const timer = setTimeout(function () { ctrl.abort(); }, KI_WARTEZEIT);
  const modelle = env.MODELL ? [String(env.MODELL).trim()] : MODELLE;
  const versucht = [];
  try {
    let letzter = null;
    for (const modell of modelle) {
      versucht.push(modell);
      const r = await frageModell(env, modell, system + '\n\n' + user, ctrl.signal);
      if (r.ok) {
        const text = textAus(r.daten);
        if (!text) return { status: 502, body: { fehler: 'leer', kiMeldung: aufbauAus(r.daten), modell: modell } };
        return { status: 200, body: { text: text, credits: creditsAus(r.daten), modell: modell } };
      }
      letzter = r;
      /* nur bei abgelehnter Anfrage (zum Beispiel unbekanntes Modell) das nächste Modell probieren */
      if (r.status !== 400 && r.status !== 404 && r.status !== 422) break;
    }
    const fehler = letzter.status === 401 || letzter.status === 403 ? 'ki-schluessel' : letzter.status === 429 ? 'ki-ausgelastet' : 'ki';
    return { status: 502, body: { fehler: fehler, kiStatus: letzter.status, kiMeldung: letzter.meldung, versucht: versucht } };
  } catch (e) {
    return { status: 504, body: { fehler: e && e.name === 'AbortError' ? 'zeit' : 'verbindung', versucht: versucht } };
  } finally {
    clearTimeout(timer);
  }
}

async function bearbeite(request, env) {
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  const ok = origin !== null && erlaubt(env).indexOf(origin) >= 0;
  const cors = ok ? corsKoepfe(origin) : {};

  if (request.method === 'GET' && url.pathname === '/') {
    const zeilen = [
      'KPAL-KI läuft.',
      '1min.ai-Schlüssel: ' + (env.ONEMIN_API_KEY ? 'gesetzt' : 'FEHLT'),
      'Schulcode: ' + (env.KPAL_SCHULCODE ? 'gesetzt' : 'FEHLT'),
      'Modell: ' + (env.MODELL || MODELLE.join(', dann ')),
      'Begrenzung: ' + (env.KI_GERAET ? 'Cloudflare' : 'einfach (im Speicher)'),
      'Code-Version: ' + CODE_VERSION
    ];
    return new Response(zeilen.join('\n') + '\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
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
  const sperre = stand('fehl:' + adresse, FEHL_MAX, jetzt);
  if (!sperre.ok) return antwort({ fehler: 'zu-viele-versuche', warten: sperre.warten }, 429, Object.assign({ 'Retry-After': String(sperre.warten) }, cors));
  if (!(await codeStimmt(body.code, env.KPAL_SCHULCODE))) {
    zaehle('fehl:' + adresse, FEHL_MAX, FEHL_FENSTER, jetzt);
    return antwort({ fehler: 'schulcode' }, 401, cors);
  }
  if (url.pathname === '/pruefen') return antwort({ ok: true }, 200, cors);

  const geraet = typeof body.geraet === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(body.geraet) ? body.geraet : null;
  if (!geraet) return antwort({ fehler: 'format' }, 400, cors);
  const system = typeof body.system === 'string' ? body.system : '';
  const user = typeof body.user === 'string' ? body.user : '';
  if (!system.startsWith('## Deine Rolle') || !user.trim()) return antwort({ fehler: 'format' }, 400, cors);
  if (system.length + user.length > MAX_ZEICHEN) return antwort({ fehler: 'zu-gross' }, 413, cors);

  const g = await begrenze(env.KI_GERAET, 'g:' + geraet, PRO_GERAET, jetzt);
  if (!g.ok) return antwort({ fehler: 'limit', warten: g.warten }, 429, Object.assign({ 'Retry-After': String(g.warten) }, cors));
  const a = await begrenze(env.KI_ADRESSE, 'a:' + adresse, PRO_ADRESSE, jetzt);
  if (!a.ok) return antwort({ fehler: 'limit', warten: a.warten }, 429, Object.assign({ 'Retry-After': String(a.warten) }, cors));

  const r = await frageKI(env, system, user);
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
