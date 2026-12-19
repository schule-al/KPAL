/* KPAL Oberfläche */
(function () {
  'use strict';
  const K = window.KPAL;
  const KI = window.KPALKI;
  const PDF = window.KPALPDF;
  const KI_URL = /*__KI_URL__*/null; /* Adresse des KI-Zugangs der Schule (Cloudflare Worker), kommt beim Bauen aus ki.json */
  const PASSES = KITS.passes;
  const STAND = KITS.stand;
  const LS = window.localStorage;
  const HAS_FS = 'showSaveFilePicker' in window && 'showOpenFilePicker' in window;
  const FILE_TYPES = [{ description: 'KPAL-Klassendatei', accept: { 'application/zip': ['.kpal'] } }];
  /* Stufen: -1 nicht markiert (leerer Stempel), 0 Kreuz, 1 Welle, 2 Haken */
  const WORD = { '-1': 'nicht markiert', 0: 'offen', 1: 'bearbeitet', 2: 'gefestigt' };
  const ICON = {
    '-1': '',
    0: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    1: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 13c2.2-4.5 4.4-4.5 6.6 0s4.4 4.5 6.6 0 4.4-4.5 6.6 0"/></svg>',
    2: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l5 5L19.5 7"/></svg>'
  };
  const PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="v" d="M12 5v14"/><path d="M5 12h14"/></svg>';
  const CHEV_DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  const CHEV_LEFT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';
  const GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  const PERSON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7.5" r="3.6"/><path d="M4.5 20.5c.9-4.2 3.9-6.6 7.5-6.6s6.6 2.4 7.5 6.6"/></svg>';
  const PRINTER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="8" rx="2"/><path d="M7 14h10v6.5H7z"/><path d="M17.2 11.8h.01"/></svg>';
  const CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const DISK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3.5h11.3l4.2 4.2V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5z"/><path d="M7.5 3.5v5h8v-5"/><path d="M7 20.5v-6.5h10v6.5"/></svg>';
  const PEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>';
  const GRID = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><path d="M3.5 9.2h17M3.5 14.8h17M9.2 3.5v17M14.8 3.5v17"/></svg>';
  const LIST = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 6h12M8.5 12h12M8.5 18h12"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/></svg>';
  const CHEV_RIGHT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  const WAND = '<svg class="wand" viewBox="0 0 24 24" aria-hidden="true"><path class="stick" d="M3.8 20.2 13 11"/><path class="star" d="M16.3 3.2l1 2.9 2.9 1-2.9 1-1 2.9-1-2.9-2.9-1 2.9-1z"/><path class="star" d="M20.6 12.4l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z"/><path class="star" d="M9.4 2.6l.45 1.15 1.15.45-1.15.45-.45 1.15-.45-1.15-1.15-.45 1.15-.45z"/></svg>';

  /* Index aller Kompetenzen */
  const VALID = new Set();
  const ALL_IDS = [];
  const ITEMS = {};
  const PASS_IDS = {};
  PASSES.forEach(function (p) {
    PASS_IDS[p.id] = [];
    p.sections.forEach(function (sec) {
      sec.subs.forEach(function (sub) {
        sub.items.forEach(function (it) {
          ITEMS[it.id] = { item: it, pass: p, sub: sub, sec: sec };
          VALID.add(it.id);
          ALL_IDS.push(it.id);
          PASS_IDS[p.id].push(it.id);
        });
      });
    });
  });

  const S = {
    view: 'start', passId: null, data: null,
    handle: null, file: 'none', fileName: '', fileSaved: null, fileMod: 0, fileErr: '',
    filter: 'alle', query: '', open: new Set(), allOpen: false,
    tocClosed: false, sug: new Map(), sugState: {}, chat: [], kiOpen: false,
    kind: null, grid: new Set(), headOpen: false, mode: 'liste', noteEdit: null, printing: false,
    key: null, keys: null, locked: null, lsChain: Promise.resolve(),
    undo: null, saveTimer: null, saving: Promise.resolve(),
    kiCode: null, kiBusy: false, kiStart: 0, kiUntil: 0, kiTimer: null, kiShown: -1, kiLast: null, kiRecherche: []
  };

  /* ---------- Hilfen ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(sel, el) { return (el || document).querySelector(sel); }
  function nowIso() { return new Date().toISOString(); }
  function fmtDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear();
  }
  function fmtTime(d) { return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function daysSince(iso) { return iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 864e5) : null; }
  function host(href) { try { return new URL(href).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
  function schoolYear() {
    const d = new Date(), y = d.getFullYear();
    return d.getMonth() >= 7 ? y + '/' + String(y + 1).slice(2) : (y - 1) + '/' + String(y).slice(2);
  }
  function passById(id) { return PASSES.find(function (p) { return p.id === id; }); }
  function safeName(n) { return String(n).replace(/[^\p{L}\p{N} ._-]+/gu, '-').replace(/\s+/g, ' ').trim(); }
  function fileNameFor(d) { return 'KITS-Pass ' + safeName(d.klasse.name) + '.kpal'; }
  function today() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  /* ---------- Speicher im Browser ---------- */
  function lsGet(k, fallback) {
    try { const v = LS.getItem(k); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
  }
  function lsSet(k, v) { try { LS.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function classIndex() { return lsGet('kpal.classes', []); }
  /* Verschlüsselte Klassen: Name und Schuljahr stehen nur verschlüsselt im Browser und in der Datei */
  function klasseLabel(name, schuljahr) {
    return name ? '«' + esc(name) + '»' + (schuljahr ? ' (' + esc(schuljahr) + ')' : '') : 'gesperrte Klasse';
  }
  function saveLocal() {
    const d = S.data;
    if (!d) return;
    const idx = classIndex().filter(function (c) { return c.id !== d.id; });
    const old = classIndex().find(function (c) { return c.id === d.id; }) || {};
    idx.unshift({ id: d.id, name: S.key ? '' : d.klasse.name, schuljahr: S.key ? '' : d.klasse.schuljahr, updated: d.updated,
      fileName: S.fileName || old.fileName || '', lastExport: old.lastExport || null, enc: !!S.key });
    lsSet('kpal.classes', idx);
    lsSet('kpal.current', d.id);
    if (S.key) {
      const keys = S.keys, snap = d;
      S.lsChain = S.lsChain.then(function () {
        return K.encryptClass(withKi(snap), keys).then(function (env) { lsSet('kpal.class.' + snap.id, env); });
      }).catch(function () { /* nächster Versuch beim nächsten Speichern */ });
    } else {
      lsSet('kpal.class.' + d.id, stripKi(d));
    }
  }
  async function saveLocalNow() { saveLocal(); await S.lsChain; }
  function setIndexField(id, field, value) {
    const idx = classIndex();
    const c = idx.find(function (x) { return x.id === id; });
    if (c) { c[field] = value; lsSet('kpal.classes', idx); }
  }
  function indexEntry(id) { return classIndex().find(function (c) { return c.id === id; }) || {}; }

  /* IndexedDB für Datei-Verbindungen */
  function idb() {
    return new Promise(function (res, rej) {
      const r = indexedDB.open('kpal', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('handles'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function idbDo(mode, fn) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        const tx = db.transaction('handles', mode);
        const q = fn(tx.objectStore('handles'));
        tx.oncomplete = function () { res(q && q.result); };
        tx.onerror = function () { rej(tx.error); };
      });
    }).catch(function () { return undefined; });
  }
  const idbGet = function (k) { return idbDo('readonly', function (s) { return s.get(k); }); };
  const idbSet = function (k, v) { return idbDo('readwrite', function (s) { return s.put(v, k); }); };
  const idbDel = function (k) { return idbDo('readwrite', function (s) { return s.delete(k); }); };

  /* ---------- Verschlüsselung im Ablauf ---------- */
  function eqBytes(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }
  /* Der Schulcode für die KI steht nie in S.data. Er kommt nur beim Verschlüsseln dazu,
     liegt also nur verschlüsselt im Browser und in der Klassendatei, nie im Klartext. */
  function stripKi(d) {
    if (!d || !Object.prototype.hasOwnProperty.call(d, 'ki')) return d;
    const c = Object.assign({}, d); delete c.ki; return c;
  }
  function withKi(d) { return S.kiCode ? Object.assign({}, stripKi(d), { ki: { code: S.kiCode } }) : stripKi(d); }
  /* übernimmt den Schulcode aus einer eigenen, eben geöffneten Klassendatei */
  function takeKi(d) {
    if (d && d.ki && typeof d.ki.code === 'string' && d.ki.code) S.kiCode = d.ki.code;
    return stripKi(d);
  }
  /* Schlüssel der offenen Klasse: S.keys (Klassenschlüssel, eingepackt mit Passwort und Notfallschlüssel), S.key nur als Kurzform */
  function setKeys(k) { S.keys = k || null; S.key = k ? k.key : null; }
  function keysFit(env, keys) {
    keys = keys || S.keys;
    if (!keys || !env || !K.isEncrypted(env)) return false;
    const id = K.keyIdOf(env);
    return id === keys.kid || !!(keys.alt && keys.alt.kid === id);
  }
  function sealData(data, mitKi) {
    if (!S.key) return Promise.resolve(stripKi(data));
    return K.encryptClass(mitKi === false ? stripKi(data) : withKi(data), S.keys);
  }
  async function openWithKey(obj) {
    if (!obj || !K.isEncrypted(obj)) return obj;
    if (keysFit(obj)) return K.decryptClass(obj, S.keys).then(stripKi);
    const e = new Error('Die Klassendatei hat ein anderes Passwort. Öffne sie neu: Zahnrad > Klassendatei öffnen.');
    e.needPassword = true; throw e;
  }

  /* Fragt nach einem Passwort, bis check() klappt oder abgebrochen wird.
     Mit o.env: zeigt die Merkhilfe und bietet den Notfallschlüssel an (Ergebnis dann mit viaNotfall). */
  function passwordPrompt(o) {
    return new Promise(function (resolve) {
      let done = false, mode = 'pw';
      const mh = o.env ? K.merkhilfeOf(o.env) : '';
      const nf = o.env ? K.hasNotfall(o.env) : false;
      openDlg('<h2>' + esc(o.title) + '</h2><p>' + o.text + '</p>' +
        (mh ? '<p class="merk"><b>Merkhilfe:</b> ' + esc(mh) + '</p>' : '') +
        '<label for="pp-pw" id="pp-lab">Passwort</label><input type="password" id="pp-pw" autocomplete="current-password" spellcheck="false">' +
        '<div class="err" id="pp-err" hidden></div>' +
        (nf ? '<p class="small"><button type="button" class="linkbtn" id="pp-nf">Passwort vergessen? Mit dem Notfallschlüssel öffnen</button></p>' : '') +
        '<div class="row"><button class="btn" value="cancel">Abbrechen</button><button class="btn primary" id="pp-ok">' + esc(o.ok || 'Öffnen') + '</button></div>',
        function (d) {
          const inp = $('#pp-pw', d), err = $('#pp-err', d), btn = $('#pp-ok', d);
          inp.focus();
          /* ein verspätetes «close» des vorherigen Fensters ignorieren: dann ist das Fenster schon wieder offen */
          d.addEventListener('close', function onClose() {
            if (d.open) return;
            d.removeEventListener('close', onClose);
            if (!done) { done = true; resolve(null); }
          });
          const nfb = $('#pp-nf', d);
          if (nfb) nfb.onclick = function (e) {
            e.preventDefault();
            mode = 'nf';
            $('#pp-lab', d).textContent = 'Notfallschlüssel (vom Notfallblatt)';
            inp.type = 'text'; inp.value = ''; inp.placeholder = 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX'; inp.autocomplete = 'off';
            nfb.parentNode.hidden = true; err.hidden = true; inp.focus();
          };
          btn.onclick = async function (e) {
            e.preventDefault();
            if (!inp.value) { inp.focus(); return; }
            btn.disabled = true; btn.textContent = 'Prüfe …';
            try {
              const r = mode === 'nf'
                ? Object.assign(await K.unlockWithNotfall(o.env, inp.value), { viaNotfall: true })
                : await o.check(inp.value);
              done = true; closeDlg(); resolve(r);
            } catch (ex) {
              err.textContent = mode === 'nf' ? (ex.message || 'Der Notfallschlüssel passt nicht.') : 'Das Passwort stimmt nicht.'; err.hidden = false;
              btn.disabled = false; btn.textContent = o.ok || 'Öffnen'; inp.select(); tone('warn');
            }
          };
        }, 'info');
    });
  }

  const NO_RESET = '<div class="warnbox"><b>Wichtig:</b> Vergisst du das Passwort, öffnest du die Klasse nur noch mit dem Notfallschlüssel. ' +
    'KPAL erstellt ihn gleich als PDF zum Ausdrucken. Ohne Passwort und ohne Notfallschlüssel kann niemand die Daten der Klasse öffnen, auch die Schule nicht. ' +
    'Arbeitet ihr zu zweit an der Klasse, braucht ihr beide dasselbe Passwort.</div>';

  /* Passwortstärke: Anzeige unter dem ersten Passwortfeld */
  function pwKontext(namen) {
    const d = S.data || { klasse: {}, kinder: [] };
    return [d.klasse.name, d.klasse.schuljahr].concat((d.kinder || []).map(function (k) { return k.name; }), namen || []).filter(Boolean);
  }
  const PW_TEXT = {
    leer: 'Mindestens ' + K.PW_MIN + ' Zeichen. Gut sind vier Wörter, die nichts miteinander zu tun haben, mit Zeichen dazwischen.',
    kontext: 'Zu leicht zu erraten: Es enthält den Klassennamen, das Schuljahr oder einen Namen aus der Klasse.',
    einfach: 'Zu leicht zu erraten: häufige Wörter, Wiederholungen oder Folgen wie 123 oder abc. Nimm mehr eigene Wörter.'
  };
  function pwText(r, laenge) {
    if (r.grund === 'leer') return PW_TEXT.leer;
    if (r.grund === 'kurz') return 'Noch zu kurz: mindestens ' + K.PW_MIN + ' Zeichen (jetzt ' + laenge + ').';
    if (!r.ok) return PW_TEXT[r.grund] || PW_TEXT.einfach;
    return r.stufe >= 3 ? 'Stark.' : 'Mittel. Noch besser mit einem weiteren Wort.';
  }
  function pwMeterHtml() {
    return '<div class="pwmeter" aria-hidden="true"><i></i><i></i><i></i></div><p class="small pwinfo" aria-live="polite">' + esc(PW_TEXT.leer) + '</p>';
  }
  function pwMeterBind(inp, box, namen) {
    const bar = $('.pwmeter', box), info = $('.pwinfo', box);
    function upd() {
      const r = K.passwortStaerke(inp.value, pwKontext(namen));
      bar.dataset.stufe = inp.value ? String(r.stufe) : '';
      bar.dataset.ok = r.ok ? '1' : '';
      info.textContent = pwText(r, Array.from(inp.value).length);
    }
    inp.addEventListener('input', upd);
    upd();
  }
  /* Fehlermeldung beim Bestätigen, sonst '' */
  function pwFehler(pw, namen) {
    const r = K.passwortStaerke(pw, pwKontext(namen));
    return r.ok ? '' : pwText(r, Array.from(pw).length);
  }

  /* Die Merkhilfe ist für alle lesbar, die die Datei haben */
  function merkhilfeFehler(mh, pw, namen) {
    if (!mh) return '';
    if (pw && mh.toLowerCase().indexOf(pw.toLowerCase()) >= 0) return 'Die Merkhilfe darf das Passwort nicht enthalten.';
    const kinder = ((S.data && S.data.kinder) || []).concat((namen || []).map(function (n) { return { name: n }; }));
    if (K.namesInText(mh, kinder).length) return 'In der Merkhilfe steht ein Name aus der Klasse. Die Merkhilfe ist für alle lesbar, die die Datei haben.';
    return '';
  }
  const MERK_HINT = 'Freiwillig. Ein Hinweis, der dir beim Erinnern hilft, zum Beispiel «Name meines ersten Velos». Sie ist ohne Passwort lesbar: nie das Passwort selbst und keine Namen von Kindern.';

  /* Passwort setzen. o.mode: 'neu' (neue Schlüssel und Notfallschlüssel), 'aendern' oder 'reset' (nur das Passwort neu, Notfallschlüssel bleibt). */
  function setPasswordDlg(o) {
    const mode = o.mode || (S.keys ? 'aendern' : 'neu');
    const okLabel = o.ok || (mode === 'neu' ? 'Passwort setzen und verschlüsseln' : 'Passwort speichern');
    return new Promise(function (resolve) {
      let done = false;
      openDlg('<h2 class="warnh">' + esc(o.title) + '</h2>' + (o.intro || '') + (mode === 'neu' ? NO_RESET : '') +
        '<label for="sp-1">Neues Passwort (mindestens ' + K.PW_MIN + ' Zeichen)</label><input type="password" id="sp-1" autocomplete="new-password">' +
        '<div id="sp-meter">' + pwMeterHtml() + '</div>' +
        '<label for="sp-2">Passwort wiederholen</label><input type="password" id="sp-2" autocomplete="new-password">' +
        '<label for="sp-mh">Merkhilfe zum Passwort</label><input type="text" id="sp-mh" maxlength="' + K.MERKHILFE_MAX + '" autocomplete="off" value="' + esc(S.keys ? S.keys.merkhilfe || '' : '') + '">' +
        '<p class="small">' + esc(MERK_HINT) + '</p>' +
        (mode === 'neu' ? '<label class="opt"><input type="checkbox" id="sp-ok"><span>Ich habe verstanden: Ohne Passwort und ohne Notfallschlüssel lässt sich die Klasse nicht mehr öffnen.</span></label>' : '') +
        '<div class="err" id="sp-err" hidden></div>' +
        '<div class="row"><button class="btn" value="cancel">' + esc(o.cancel || 'Abbrechen') + '</button><button class="btn primary" id="sp-go">' + esc(okLabel) + '</button></div>',
        function (d) {
          const p1 = $('#sp-1', d), p2 = $('#sp-2', d), mhIn = $('#sp-mh', d), cb = $('#sp-ok', d), err = $('#sp-err', d), go = $('#sp-go', d);
          pwMeterBind(p1, $('#sp-meter', d), o.namen);
          p1.focus();
          d.addEventListener('close', function onClose() {
            if (d.open) return;
            d.removeEventListener('close', onClose);
            if (!done) { done = true; resolve(false); }
          });
          go.onclick = async function (e) {
            e.preventDefault();
            const mh = mhIn.value.replace(/\s+/g, ' ').trim();
            let msg = '';
            if (pwFehler(p1.value, o.namen)) msg = pwFehler(p1.value, o.namen);
            else if (p1.value !== p2.value) msg = 'Die beiden Passwörter sind nicht gleich.';
            else if (merkhilfeFehler(mh, p1.value, o.namen)) msg = merkhilfeFehler(mh, p1.value, o.namen);
            else if (cb && !cb.checked) msg = 'Bitte bestätige den Hinweis zum Passwort und zum Notfallschlüssel.';
            if (msg) { err.textContent = msg; err.hidden = false; return; }
            go.disabled = true; go.textContent = mode === 'neu' ? 'Verschlüssle …' : 'Speichere …';
            try {
              if (mode === 'neu') {
                const r = await K.addNotfall(await K.createKeys(p1.value, { merkhilfe: mh }), nowIso());
                setKeys(r.keys);
                done = true; closeDlg();
                await notfallDlg(r.code, true);
                resolve(true);
              } else {
                setKeys(K.setMerkhilfe(await K.setPassword(S.keys, p1.value), mh));
                done = true; closeDlg(); resolve(true);
              }
            } catch (ex) {
              err.textContent = ex.message || 'Verschlüsseln hat nicht geklappt.'; err.hidden = false;
              go.disabled = false; go.textContent = okLabel;
            }
          };
        }, 'warn');
    });
  }

  /* Notfallblatt als PDF: zum Drucken öffnen oder speichern */
  function notfallPdf(code) {
    const d = S.data;
    const bytes = PDF.notfallblatt({ klasse: d.klasse.name, schuljahr: d.klasse.schuljahr || '', code: code, datum: fmtDate(nowIso()) });
    return { url: URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })), name: 'KPAL Notfallschlüssel ' + safeName(d.klasse.name) + ' ' + today() + '.pdf' };
  }

  /* Zeigt den Notfallschlüssel einmal an. Das Fenster schliesst erst, wenn das Aufbewahren bestätigt ist. */
  function notfallDlg(code, nachPasswort) {
    return new Promise(function (resolve) {
      openDlg('<h2>Dein Notfallschlüssel für die Klasse «' + esc(S.data.klasse.name) + '»</h2>' +
        '<p>' + (nachPasswort ? 'Das Passwort ist gesetzt. ' : '') + 'Mit diesem Schlüssel öffnest du die Klasse, falls du das Passwort vergisst. ' +
        'Drucke das Notfallblatt aus und bewahre es getrennt vom Computer auf, zum Beispiel im Ordner im Schulzimmer oder bei der Schulleitung.</p>' +
        '<div class="nfcode" aria-label="Notfallschlüssel">' + esc(code) + '</div>' +
        '<div class="row" style="justify-content:flex-start"><button type="button" class="btn primary" id="nf-print">Notfallblatt öffnen und drucken</button>' +
        '<button type="button" class="btn" id="nf-save">Als PDF speichern</button></div>' +
        '<p class="small">KPAL zeigt diesen Schlüssel nur jetzt. Später kannst du unter «Klasse verwalten» einen neuen erstellen; dann gilt dieser nicht mehr.</p>' +
        '<label class="opt"><input type="checkbox" id="nf-ok"><span>Ich habe das Notfallblatt ausgedruckt oder sicher gespeichert.</span></label>' +
        '<div class="err" id="nf-err" hidden></div>' +
        '<div class="row"><button class="btn" id="nf-done">Fertig</button></div>',
        function (d) {
          let done = false;
          const pdf = notfallPdf(code);
          /* Esc schliesst nicht, solange das Häkchen fehlt (das Fenster-Element wird für andere Fenster wiederverwendet) */
          function onCancel(e) {
            const cb = $('#nf-ok', d);
            if (cb && !cb.checked) { e.preventDefault(); $('#nf-err', d).textContent = 'Bitte zuerst das Notfallblatt ausdrucken oder speichern und das Häkchen setzen.'; $('#nf-err', d).hidden = false; }
          }
          d.addEventListener('cancel', onCancel);
          d.addEventListener('close', function onClose() {
            if (d.open) return;
            d.removeEventListener('close', onClose);
            d.removeEventListener('cancel', onCancel);
            setTimeout(function () { URL.revokeObjectURL(pdf.url); }, 60000);
            if (!done) { done = true; resolve(); }
          });
          $('#nf-print', d).onclick = function (e) {
            e.preventDefault();
            const w = window.open(pdf.url, '_blank');
            if (!w) $('#nf-save', d).click();
          };
          $('#nf-save', d).onclick = function (e) {
            e.preventDefault();
            const a = document.createElement('a'); a.href = pdf.url; a.download = pdf.name;
            document.body.appendChild(a); a.click(); a.remove();
            toast('Notfallblatt gespeichert. Drucke es aus oder lege es an einen sicheren Ort.');
          };
          $('#nf-done', d).onclick = function (e) {
            e.preventDefault();
            if (!$('#nf-ok', d).checked) { $('#nf-err', d).textContent = 'Bitte zuerst das Notfallblatt ausdrucken oder speichern und das Häkchen setzen.'; $('#nf-err', d).hidden = false; tone('warn'); return; }
            done = true; closeDlg(); resolve();
          };
        }, 'info');
    });
  }

  /* Neuer Notfallschlüssel für die offene Klasse */
  async function createNotfall() {
    if (!S.keys) return;
    const r = await K.addNotfall(S.keys, nowIso());
    setKeys(r.keys);
    persist();
    if (S.handle && S.file === 'connected') saveToFile({ overwrite: true });
    await notfallDlg(r.code, false);
    if (S.view === 'klasse') renderKlasse();
  }

  /* Klassen aus älteren KPAL-Versionen: einmal anbieten */
  function offerNotfall() {
    if (!S.keys || S.keys.nf || !S.data) return;
    confirmDlg('Neu: der Notfallschlüssel',
      'Vergisst du das Passwort der Klasse «' + esc(S.data.klasse.name) + '», öffnest du sie mit dem Notfallschlüssel wieder. KPAL erstellt ihn jetzt als PDF zum Ausdrucken.',
      'Jetzt erstellen', function () { createNotfall(); }, 'info');
  }
  function afterMigration() {
    persist();
    if (S.handle && S.file === 'connected') saveToFile({ overwrite: true });
    setTimeout(offerNotfall, 300);
  }

  /* Nach dem Öffnen mit dem Notfallschlüssel: neues Passwort setzen */
  async function resetPasswordAfterNotfall() {
    const ok = await setPasswordDlg({ mode: 'reset', title: 'Neues Passwort für die Klasse «' + S.data.klasse.name + '»', cancel: 'Später',
      intro: '<p>Du hast die Klasse mit dem Notfallschlüssel geöffnet. Setze jetzt ein neues Passwort. Der Notfallschlüssel gilt weiterhin.</p>' });
    if (ok) {
      persist();
      if (S.handle && S.file === 'connected') await saveToFile({ overwrite: true });
      refreshAll();
      toast('Neues Passwort gespeichert.');
    } else warnToast('Das alte Passwort gilt weiter. Ein neues setzt du unter «Klasse verwalten».');
  }

  /* Merkhilfe ändern (ohne Passwort) */
  function merkhilfeDlg() {
    openDlg('<h2>Merkhilfe zum Passwort</h2><p class="small">' + esc(MERK_HINT) + '</p>' +
      '<label for="mh-in">Merkhilfe</label><input type="text" id="mh-in" maxlength="' + K.MERKHILFE_MAX + '" autocomplete="off" value="' + esc(S.keys.merkhilfe || '') + '">' +
      '<div class="err" id="mh-err" hidden></div>' +
      '<div class="row"><button class="btn" value="cancel">Abbrechen</button><button class="btn primary" id="mh-ok">Speichern</button></div>',
      function (d) {
        const inp = $('#mh-in', d); inp.focus(); inp.select();
        $('#mh-ok', d).onclick = function (e) {
          e.preventDefault();
          const mh = inp.value.replace(/\s+/g, ' ').trim();
          const f = merkhilfeFehler(mh, '');
          if (f) { $('#mh-err', d).textContent = f; $('#mh-err', d).hidden = false; return; }
          setKeys(K.setMerkhilfe(S.keys, mh));
          persist();
          if (S.handle && S.file === 'connected') saveToFile({ overwrite: true });
          closeDlg();
          if (S.view === 'klasse') renderKlasse();
          toast(mh ? 'Merkhilfe gespeichert.' : 'Merkhilfe entfernt.');
        };
      }, 'info');
  }

  /* namen: Kinder, die gleich dazukommen (für die Prüfung der Merkhilfe) */
  async function ensureEncrypted(namen) {
    if (S.key) return true;
    const ok = await setPasswordDlg({ namen: namen || [],
      title: 'Passwort für die Klasse «' + S.data.klasse.name + '»',
      intro: '<p>Sobald Kinder in der Klasse erfasst sind, verschlüsselt KPAL alle Daten der Klasse: im Browser und in der Klassendatei. ' +
        'Ohne Passwort kann niemand die Namen und den Stand der Kinder lesen.</p>'
    });
    if (ok) toast('Die Klasse ist jetzt verschlüsselt.');
    return ok;
  }

  /* ---------- Klassendatei ---------- */
  async function readHandle(h) {
    const f = await h.getFile();
    const bytes = new Uint8Array(await f.arrayBuffer());
    return { file: f, data: bytes.length ? await K.decodeKpal(bytes) : null };
  }
  async function writeHandle(h, data) {
    const w = await h.createWritable();
    await w.write(K.encodeKpal(await sealData(data)));
    await w.close();
    const f = await h.getFile();
    S.fileMod = f.lastModified;
  }
  function sameStatus(a, b) { return JSON.stringify([a.status, a.kstatus, a.kinder]) === JSON.stringify([b.status, b.kstatus, b.kinder]); }

  async function connectHandle(h, opts) {
    S.handle = h;
    S.fileName = h.name;
    await idbSet(S.data.id, h);
    setIndexField(S.data.id, 'fileName', h.name);
    if (opts && opts.write) {
      await writeHandle(h, S.data);
      S.fileSaved = new Date();
    }
    S.file = 'connected';
  }

  async function saveToFile(opts) {
    if (!S.handle || S.file !== 'connected' || !S.data) return;
    S.saving = S.saving.then(async function () {
      if (!S.data || !S.handle) return;
      try {
        const f = await S.handle.getFile();
        if (!(opts && opts.overwrite) && f.size > 0 && f.lastModified !== S.fileMod) {
          const other = await openWithKey(await K.decodeKpal(new Uint8Array(await f.arrayBuffer())));
          if (other.id === S.data.id) {
            const merged = K.mergeNewest(S.data, other);
            if (!sameStatus(merged, S.data)) { S.data = merged; saveLocal(); refreshAll(); }
          }
        }
        await writeHandle(S.handle, S.data);
        S.fileSaved = new Date();
        S.file = 'connected';
      } catch (e) {
        if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) S.file = 'reconnect';
        else { S.file = 'error'; S.fileErr = e && e.message ? e.message : ''; }
      }
      renderBar();
    });
    return S.saving;
  }

  async function syncFromFile() {
    if (!S.handle || S.file !== 'connected' || !S.data) return;
    try {
      const f = await S.handle.getFile();
      if (f.lastModified === S.fileMod || f.size === 0) return;
      const other = await openWithKey(await K.decodeKpal(new Uint8Array(await f.arrayBuffer())));
      S.fileMod = f.lastModified;
      if (other.id !== S.data.id) return;
      const merged = K.mergeNewest(S.data, other);
      if (!sameStatus(merged, S.data)) {
        S.data = merged; saveLocal(); refreshAll();
        toast('Änderungen aus der Klassendatei übernommen.');
      }
    } catch (e) {
      if (e && e.needPassword) { S.file = 'error'; S.fileErr = e.message; renderBar(); }
    }
  }

  function persist() {
    saveLocal();
    renderBar();
    clearTimeout(S.saveTimer);
    if (S.handle && S.file === 'connected') S.saveTimer = setTimeout(saveToFile, 600);
  }

  async function pickSaveFile() {
    try {
      const h = await window.showSaveFilePicker({ suggestedName: fileNameFor(S.data), types: FILE_TYPES });
      await connectHandle(h, { write: true });
      saveLocal(); renderBar();
      toast('Gespeichert in «' + h.name + '». Ab jetzt speichert KPAL jede Änderung dort.');
      return true;
    } catch (e) {
      if (e && e.name === 'AbortError') return false;
      warnToast('Die Datei konnte nicht gespeichert werden. Lade eine Kopie herunter.');
      return false;
    }
  }

  async function reconnect() {
    if (!S.handle) return;
    try {
      const p = await S.handle.requestPermission({ mode: 'readwrite' });
      if (p !== 'granted') { warnToast('Ohne Erlaubnis kann KPAL nicht in die Datei speichern.'); return; }
      const r = await readHandle(S.handle);
      S.fileMod = r.file.lastModified;
      const other = await openWithKey(r.data);
      if (other && other.id === S.data.id) {
        S.data = K.mergeNewest(S.data, other);
        saveLocal();
      }
      S.file = 'connected';
      await saveToFile();
      refreshAll();
      toast('Klassendatei verbunden.');
    } catch (e) {
      S.file = 'error'; S.fileErr = e && e.needPassword ? e.message : 'Die Datei wurde nicht gefunden. Wurde sie verschoben oder umbenannt?';
      renderBar();
    }
  }

  async function download(data) {
    const blob = new Blob([K.encodeKpal(await sealData(data, false))], { type: 'application/zip' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'KITS-Pass ' + safeName(data.klasse.name) + ' ' + today() + '.kpal';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    setIndexField(data.id, 'lastExport', nowIso());
    renderBar();
    toast('Kopie heruntergeladen.' + (S.key ? ' Sie ist mit dem Passwort der Klasse verschlüsselt.' : ''));
  }

  function sensibelHtml(was) {
    return '<p>' + was + ' Das sind Personendaten von Kindern. Geh damit verantwortungsvoll um:</p><ul class="warnlist">' +
      '<li>Gib die Datei nur an Lehrpersonen weiter, die sie für ihren Unterricht brauchen.</li>' +
      '<li>Verschicke sie nur über die Kanäle der Schule (zum Beispiel Teams oder OneDrive der Schule), nicht über private Mail, WhatsApp oder einen USB-Stick.</li>' +
      '<li>Gib das Passwort und den Notfallschlüssel nie zusammen mit der Datei weiter, sondern auf einem anderen Weg, zum Beispiel mündlich.</li>' +
      '<li>Lege sie nicht in öffentliche oder private Ordner und nicht auf private Geräte.</li>' +
      '<li>Lösche die Datei, sobald sie nicht mehr gebraucht wird.</li>' +
      '<li>Halte dich an die Datenschutzregeln der Schule und der Stadt Zürich.</li></ul>';
  }

  function exportClassCopy() {
    if (!S.data) return;
    const n = kids().length;
    if (!n) { download(S.data); return; }
    openDlg('<h2 class="warnh">Achtung: sensible Daten</h2>' +
      sensibelHtml('Die Kopie enthält die Namen von ' + n + (n === 1 ? ' Kind' : ' Kindern') + ' der Klasse «' + esc(S.data.klasse.name) + '» und ihren Stand im KITS-Pass. ' +
        'Sie ist mit dem Passwort der Klasse verschlüsselt: Wer sie öffnen soll, braucht dieses Passwort.') +
      '<div class="row"><button class="btn" value="cancel">Abbrechen</button><button class="btn primary" id="ccOk">Kopie herunterladen</button></div>',
      function (d) { $('#ccOk', d).onclick = function (e) { e.preventDefault(); closeDlg(); download(S.data); }; }, 'warn');
  }

  /* Datei auswählen: mit Verbindung (Edge/Chrome) oder als einfacher Upload */
  async function chooseFile(wantHandle) {
    if (HAS_FS && wantHandle) {
      try {
        const hs = await window.showOpenFilePicker({ types: FILE_TYPES, multiple: false });
        const h = hs[0];
        const r = await readHandle(h);
        return { handle: h, data: r.data, mod: r.file.lastModified };
      } catch (e) {
        if (e && e.name === 'AbortError') return null;
        throw e;
      }
    }
    return new Promise(function (res, rej) {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = '.kpal';
      inp.onchange = async function () {
        const f = inp.files[0];
        if (!f) return res(null);
        try { res({ handle: null, data: await K.decodeKpal(new Uint8Array(await f.arrayBuffer())) }); }
        catch (e) { rej(e); }
      };
      inp.click();
    });
  }

  /* Entschlüsselt eine fremde Klassendatei: zuerst mit dem aktuellen Schlüssel, sonst mit Passwort-Abfrage. */
  async function unlockOther(env, title) {
    if (keysFit(env)) {
      try { return { data: await K.decryptClass(env, S.keys), keys: S.keys }; } catch (e) { /* weiter mit Abfrage */ }
    }
    return passwordPrompt({
      title: title, ok: 'Entsperren', env: env,
      text: 'Die Klassendatei' + (env.klasse.name ? ' der Klasse ' + klasseLabel(env.klasse.name) : '') + ' ist verschlüsselt. Gib das Passwort der Klasse ein.',
      check: function (pw) { return K.unlockClass(env, pw); }
    });
  }

  /* ---------- Klassen ---------- */
  function resetView() { S.kind = null; S.grid.clear(); S.sug.clear(); S.sugState = {}; }

  async function loadClass(id, opts) {
    const raw = lsGet('kpal.class.' + id, null);
    if (!raw) return false;
    try { K.validate(raw); } catch (e) { return false; }
    if (K.isEncrypted(raw) && !(S.key && S.data && S.data.id === id)) {
      resetView();
      S.data = null; setKeys(null); S.handle = null; S.file = 'none'; S.fileName = '';
      S.locked = { id: id, env: raw, opts: opts || {} };
      S.kiCode = null;
      lsSet('kpal.current', id);
      showLocked();
      return true;
    }
    if (!K.isEncrypted(raw)) setKeys(null);
    return finishLoad(K.isEncrypted(raw) ? S.data : raw, opts);
  }

  async function finishLoad(d, opts) {
    resetView();
    S.locked = null;
    d = takeKi(d);
    S.data = d; S.handle = null; S.file = 'local'; S.fileName = indexEntry(d.id).fileName || ''; S.fileMod = 0; S.fileSaved = null;
    lsSet('kpal.current', d.id);
    const h = await idbGet(d.id);
    if (h && h.queryPermission) {
      S.handle = h; S.fileName = h.name;
      let perm = 'prompt';
      try { perm = await h.queryPermission({ mode: 'readwrite' }); } catch (e) { /* */ }
      if (perm === 'granted') {
        S.file = 'connected';
        try {
          const r = await readHandle(h);
          S.fileMod = r.file.lastModified;
          const other = await openWithKey(r.data);
          if (other && other.id === d.id) { S.data = K.mergeNewest(S.data, other); saveLocal(); }
        } catch (e) {
          S.file = 'error';
          S.fileErr = e && e.needPassword ? e.message : 'Die Klassendatei wurde nicht gefunden. Wurde sie verschoben oder umbenannt?';
        }
      } else S.file = 'reconnect';
    }
    if (!(opts && opts.keepView)) {
      const p = S.data.activePass || lsGet('kpal.lastPass', null);
      if (p && passById(p)) showPass(p); else showStart();
    }
    if (kids().length && !S.key) {
      /* ältere, noch unverschlüsselte Klasse mit Kindern */
      setTimeout(async function () { if (await ensureEncrypted()) { persist(); if (S.handle && S.file === 'connected') saveToFile({ overwrite: true }); } }, 0);
    }
    return true;
  }

  async function unlockCurrent(pw) {
    const r = await K.unlockClass(S.locked.env, pw);
    setKeys(r.keys);
    await finishLoad(r.data, {});
    if (r.migriert) afterMigration();
  }

  async function unlockCurrentNotfall(code) {
    const r = await K.unlockWithNotfall(S.locked.env, code);
    setKeys(r.keys);
    await finishLoad(r.data, {});
    setTimeout(resetPasswordAfterNotfall, 200);
  }

  async function lockNow(grund) {
    if (!S.data || !S.key) return;
    clearTimeout(S.saveTimer);
    if (S.handle && S.file === 'connected') await saveToFile();
    await saveLocalNow();
    const id = S.data.id;
    S.locked = { id: id, env: lsGet('kpal.class.' + id, null), opts: {} };
    S.data = null; setKeys(null); S.handle = null; S.file = 'none'; S.fileName = '';
    S.kiCode = null;
    resetView(); S.chat = [];
    if (S.kiOpen) toggleKI(false);
    const p = $('#kipanel'); if (p) p.innerHTML = '';
    showLocked();
    toast(grund || 'Klasse gesperrt. Zum Weiterarbeiten braucht es das Passwort.');
  }

  /* Automatisch sperren, wenn eine Weile niemand etwas eingibt (Einstellungen > Sperre) */
  const AUTOLOCK = [5, 10, 15, 30, 60];
  function autolockMin() { const m = Number(lsGet('kpal.autolock', 15)); return AUTOLOCK.indexOf(m) >= 0 ? m : 15; }
  S.lastAct = Date.now();
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (ev) {
    document.addEventListener(ev, function () { S.lastAct = Date.now(); }, { capture: true, passive: true });
  });
  function checkAutolock() {
    if (!S.data || !S.key || S.kiBusy) return;
    const min = autolockMin();
    if (Date.now() - S.lastAct < min * 60000) return;
    /* das Fenster mit dem Notfallschlüssel nie wegklicken: der Schlüssel erscheint nur einmal */
    if ($('#dlg') && $('#dlg').open && $('#nf-done')) return;
    if ($('#dlg') && $('#dlg').open) closeDlg();
    lockNow('Klasse nach ' + min + ' Minuten ohne Eingabe automatisch gesperrt.');
  }
  setInterval(checkAutolock, 20000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) checkAutolock(); });

  async function changePassword() {
    const ok = await setPasswordDlg({
      title: 'Passwort ändern', ok: 'Passwort ändern', mode: 'aendern',
      intro: '<p>Das neue Passwort gilt im Browser und in der verbundenen Klassendatei. ' +
        'Wer die Klassendatei mit dir teilt, braucht danach das neue Passwort. Früher heruntergeladene Kopien öffnen weiter mit dem alten Passwort. Der Notfallschlüssel bleibt gleich.</p>'
    });
    if (!ok) return;
    S.data = Object.assign({}, S.data, { updated: nowIso() });
    saveLocal();
    if (S.handle && S.file === 'connected') await saveToFile({ overwrite: true });
    refreshAll();
    toast('Passwort geändert.');
  }

  async function openClassFile() {
    let r;
    try { r = await chooseFile(true); } catch (e) { warnToast(e.message || 'Die Datei konnte nicht gelesen werden.'); return; }
    if (!r || !r.data) return;
    let fileData = r.data, keys = null, viaNotfall = false, migriert = false;
    if (K.isEncrypted(r.data)) {
      const u = await unlockOther(r.data, 'Klassendatei öffnen');
      if (!u) return;
      fileData = u.data; keys = u.keys; viaNotfall = !!u.viaNotfall; migriert = !!u.migriert;
    }
    fileData = takeKi(fileData);
    let local = lsGet('kpal.class.' + fileData.id, null);
    if (local && K.isEncrypted(local)) {
      try { local = keysFit(local, keys) ? takeKi(await K.decryptClass(local, keys)) : null; } catch (e) { local = null; }
    }
    resetView();
    S.locked = null; setKeys(keys);
    S.data = local ? K.mergeNewest(local, fileData) : fileData;
    S.handle = null; S.file = 'local'; S.fileName = ''; S.fileSaved = null;
    if (r.handle) {
      S.handle = r.handle; S.fileName = r.handle.name; S.fileMod = r.mod; S.file = 'connected';
      await idbSet(S.data.id, r.handle);
    }
    saveLocal();
    if (r.handle && local && !sameStatus(S.data, fileData)) saveToFile();
    toast('Klasse «' + S.data.klasse.name + '» geöffnet.');
    const p = S.data.activePass;
    if (p && passById(p)) showPass(p); else { showStart(); toast('Wähle jetzt den Pass, mit dem du arbeitest.'); }
    if (kids().length && !S.key) {
      if (await ensureEncrypted()) { persist(); if (S.handle && S.file === 'connected') saveToFile({ overwrite: true }); }
    }
    if (viaNotfall) setTimeout(resetPasswordAfterNotfall, 200);
    else if (migriert) afterMigration();
  }

  async function mergeFile() {
    if (!S.data) return;
    let r;
    try { r = await chooseFile(false); } catch (e) { warnToast(e.message || 'Die Datei konnte nicht gelesen werden.'); return; }
    if (!r || !r.data) return;
    let other = r.data;
    if (K.isEncrypted(other)) {
      const u = await unlockOther(other, 'Klassendatei zum Zusammenführen entsperren');
      if (!u) return;
      other = stripKi(u.data);
    }
    const go = async function () {
      const before = S.data;
      const merged = K.mergeHigher(S.data, other);
      if (K.activeKinder(merged).length && !S.key && !(await ensureEncrypted(K.activeKinder(merged).map(function (k) { return k.name; })))) {
        warnToast('Ohne Passwort wurde nichts zusammengeführt.'); return;
      }
      S.data = Object.assign({}, merged, { updated: nowIso() });
      const changed = countChanges(before, S.data);
      const newKids = K.activeKinder(S.data).length - K.activeKinder(before).length;
      persist(); refreshAll();
      toast((changed ? 'Zusammengeführt: ' + changed + (changed === 1 ? ' Markierung' : ' Markierungen') + ' neu.' : 'Zusammengeführt. Es gab nichts Neues.') +
        (newKids > 0 ? ' ' + newKids + (newKids === 1 ? ' Kind' : ' Kinder') + ' dazugekommen.' : ''));
    };
    if (other.id !== S.data.id) {
      confirmDlg('Andere Klasse',
        'Diese Datei gehört zur Klasse «' + esc(other.klasse.name) + '»' + (other.klasse.schuljahr ? ' (' + esc(other.klasse.schuljahr) + ')' : '') +
        ', du arbeitest gerade mit «' + esc(S.data.klasse.name) + '». Trotzdem zusammenführen?',
        'Zusammenführen', go, 'warn');
    } else go();
  }

  /* ---------- Sicht: ganze Klasse oder ein Kind ---------- */
  function kids() { return S.data ? K.activeKinder(S.data) : []; }
  function curKid() {
    if (!S.data || !S.kind) return null;
    return kids().find(function (k) { return k.id === S.kind; }) || null;
  }
  function statusOf(id) {
    if (!S.data) return K.NEUTRAL;
    return S.kind ? K.getKindStatus(S.data, S.kind, id) : K.getStatus(S.data, id);
  }
  function entryOf(id) {
    if (!S.data) return null;
    if (S.kind) { const m = S.data.kstatus[S.kind]; return m ? m[id] : null; }
    return S.data.status[id];
  }
  function progressOf(ids) { return S.kind ? K.progressKind(ids, S.data, S.kind) : K.progress(ids, S.data); }
  function setStatusOf(id, s) {
    S.data = S.kind ? K.setKindStatus(S.data, S.kind, id, s, nowIso()) : K.setStatus(S.data, id, s, nowIso());
  }
  function stateKey(d) { return JSON.stringify([d.status, d.kstatus, d.kinder]); }
  function countChanges(a, b) {
    let n = 0;
    Object.keys(b.status).forEach(function (id) { if (K.getStatus(a, id) !== K.getStatus(b, id)) n++; });
    Object.keys(b.kstatus || {}).forEach(function (kid) {
      Object.keys(b.kstatus[kid]).forEach(function (id) { if (K.getKindStatus(a, kid, id) !== K.getKindStatus(b, kid, id)) n++; });
    });
    return n;
  }
  function setView(kid) {
    S.kind = kid || null;
    if (S.filter === 'vorschlag' && S.kind) S.filter = 'alle';
    const y = window.scrollY; renderPass(); window.scrollTo(0, y);
  }

  /* ---------- Markieren ---------- */
  /* Zeile neu zeichnen: in der Liste die Zeile, im Raster die Zeile der Tabelle */
  function refreshItem(id, pressed) {
    if (S.mode === 'raster' && S.view === 'pass' && !S.kind) updateRasterRow(id);
    else replaceRow(id, pressed);
  }
  function cycle(id) {
    if (!S.data) return;
    setTo(id, K.nextStatus(statusOf(id)), true);
  }
  /* Stand der Klasse (oder des Kindes in der Kind-Ansicht) setzen, mit Rückgängig */
  function setTo(id, s, pressed) {
    if (!S.data) return;
    const kid = curKid();
    const prev = statusOf(id);
    if (prev === s) return;
    setStatusOf(id, s);
    const undo = { id: id, prev: prev, kind: S.kind };
    persist();
    if (!kid && s > 0 && S.sug.has(id)) { S.sug.delete(id); S.sugState[id] = 'applied'; renderKILog(); }
    refreshItem(id, pressed);
    updateProgress();
    const it = ITEMS[id].item;
    toast((kid ? kid.name + ', ' : '') + 'Kompetenz ' + it.nr + ': ' + WORD[s] + '.', 'Rückgängig', function () {
      S.data = undo.kind ? K.setKindStatus(S.data, undo.kind, undo.id, undo.prev, nowIso()) : K.setStatus(S.data, undo.id, undo.prev, nowIso());
      persist(); refreshItem(undo.id); updateProgress();
      hideToast();
    });
  }

  /* Stand eines Kindes setzen (Liste der Kinder in der Zeile, Raster), mit Rückgängig */
  function setKid(kidId, id, s) {
    const prev = K.getKindStatus(S.data, kidId, id);
    if (prev === s) return;
    S.data = K.setKindStatus(S.data, kidId, id, s, nowIso());
    persist(); refreshItem(id); updateProgress();
    const k = kids().find(function (x) { return x.id === kidId; });
    toast((k ? k.name + ', ' : '') + ITEMS[id].item.nr + ': ' + WORD[s] + '.', 'Rückgängig', function () {
      S.data = K.setKindStatus(S.data, kidId, id, prev, nowIso());
      persist(); refreshItem(id); updateProgress(); hideToast();
    });
  }
  function cycleKid(kidId, id) { setKid(kidId, id, K.nextStatus(K.getKindStatus(S.data, kidId, id))); }

  function setAllKids(id, s) {
    const list = kids();
    if (!list.length) return;
    const before = list.map(function (k) { return [k.id, K.getKindStatus(S.data, k.id, id)]; });
    S.data = K.setKindStatusMany(S.data, list.map(function (k) { return k.id; }), id, s, nowIso());
    persist(); refreshItem(id); updateProgress();
    toast('Alle ' + list.length + ' Kinder bei ' + ITEMS[id].item.nr + ': ' + WORD[s] + '.', 'Rückgängig', function () {
      const now = nowIso();
      before.forEach(function (b) { S.data = K.setKindStatus(S.data, b[0], id, b[1], now); });
      persist(); refreshItem(id); updateProgress(); hideToast();
    });
  }

  function toggleGrid(id, force) {
    const open = force === undefined ? !S.grid.has(id) : force;
    if (open) S.grid.add(id); else S.grid.delete(id);
    replaceRow(id);
    if (open) { const g = document.getElementById('kg-' + id); if (g) { const f = g.querySelector('button, [data-act]'); if (f && force === undefined) f.focus(); } }
  }

  /* ---------- Darstellung ---------- */
  function miniBar(passId) {
    if (!S.data) return '';
    const pr = K.progress(PASS_IDS[passId], S.data);
    const g = pr.total ? pr.gefestigt / pr.total * 100 : 0, y = pr.total ? pr.bearbeitet / pr.total * 100 : 0;
    return '<span class="mini" aria-hidden="true"><i class="g" style="width:' + g + '%"></i><i class="y" style="width:' + y + '%"></i></span>';
  }

  const WORDMARK = '<span class="wm" aria-hidden="true"><b>K</b><small>its</small><b>P</b><small>ass</small><b>AL</b></span><span class="sr">KITS-Pass AL</span>';

  function renderBar() {
    const bar = $('#bar');
    const logo = typeof SCHULLOGO === 'string' && SCHULLOGO
      ? (SCHULLOGO.indexOf('<svg') === 0 ? '<span class="schullogo">' + SCHULLOGO + '</span>' : '<img class="schullogo" src="' + SCHULLOGO + '" alt="">') : '';
    let left = '<div class="hl1"><button class="brand" id="home" title="KITS-Pass AL, zur Startseite">' + logo + WORDMARK + '</button></div>';
    let row2 = '';
    if (S.data) {
      row2 += '<button class="chip" id="klasseBtn" title="Klasse verwalten">Klasse ' + esc(S.data.klasse.name) +
        (S.data.klasse.schuljahr ? ', ' + esc(S.data.klasse.schuljahr) : '') + '</button>';
    }
    if (S.view === 'pass') row2 += passPicker();
    if (S.locked) row2 += '<span class="chip lockedchip">' + (S.locked.env.klasse.name ? 'Klasse ' + esc(S.locked.env.klasse.name) + ', gesperrt' : 'Klasse gesperrt') + '</span>';
    let right = S.locked ? '' : saveState();
    if (S.data && !S.locked) right += '<button class="iconbtn" id="diskBtn" data-act="export" aria-label="Kopie herunterladen" title="Kopie der Klassendatei herunterladen">' + DISK + '</button>';
    if (S.view === 'pass') right += '<button class="iconbtn" id="printBtn" aria-label="Drucken" title="Drucken">' + PRINTER + '</button>';
    right += '<details class="menu" id="menu"><summary class="iconbtn" id="menuBtn" aria-label="Menü und App-Einstellungen" title="Menü und App-Einstellungen">' + GEAR + '</summary>' +
      '<div class="menu-list" role="menu">' +
      '<p class="mh">Klasse</p>' +
      '<button data-act="new">Neue Klasse anlegen</button>' +
      '<button data-act="open">Klassendatei öffnen</button>' +
      '<button data-act="home">Klasse oder Pass wechseln</button>' +
      (S.data ? '<p class="mh">Speichern und weitergeben</p>' +
        (HAS_FS ? '<button data-act="saveas">Klassendatei speichern unter …</button>' : '') +
        '<button data-act="export">Kopie herunterladen</button>' +
        '<button data-act="merge">Mit anderer Klassendatei zusammenführen</button>' : '') +
      (S.data ? '<button data-act="erste">Erste Schritte zeigen</button>' : '') +
      '<hr><button data-act="settings">App-Einstellungen …<small>Darstellung, Töne, Sperre, KI</small></button>' +
      '</div></details>';
    bar.innerHTML = '<div class="hl">' + left + '<div class="hl2">' + row2 + '</div></div><div class="hr">' + right + '</div>';
  }

  function passPicker() {
    const cur = passById(S.passId);
    let h = '<div class="passpick" id="passpick"><button class="passcur" id="passcur" aria-haspopup="true" aria-expanded="false" title="Andere Pässe ansehen">' +
      '<span>' + esc(cur.label) + '</span><small>' + esc(cur.code) + '</small>' + miniBar(cur.id) + CHEV_DOWN + '</button>' +
      '<div class="passmenu"><div class="pm-box" role="menu" aria-label="Pass wechseln"><p class="pm-h">Was ist in den anderen Zyklen möglich?</p>';
    PASSES.forEach(function (p) {
      const n = PASS_IDS[p.id].length;
      const pr = S.data ? K.progress(PASS_IDS[p.id], S.data) : null;
      h += '<button class="pm-i' + (p.id === S.passId ? ' cur' : '') + '" role="menuitem" data-pass="' + p.id + '"' + (p.id === S.passId ? ' aria-current="true"' : '') + '>' +
        '<span class="zz">' + esc(p.code) + '</span><span><span class="pl">' + esc(p.label) + '</span><small>' + n + ' Kompetenzen' +
        (pr ? ', ' + pr.gefestigt + ' gefestigt' : '') + '</small></span>' + (S.data ? miniBar(p.id) : '<span></span>') + '</button>';
    });
    return h + '</div></div></div>';
  }

  /* Wann zuletzt eine Kopie heruntergeladen wurde */
  function lastCopyText(iso) {
    if (!iso) return 'Noch keine Kopie';
    const d = new Date(iso);
    const days = Math.round((new Date(new Date().toDateString()) - new Date(d.toDateString())) / 864e5);
    if (days <= 0) return 'Letzte Kopie heute, ' + fmtTime(d);
    if (days === 1) return 'Letzte Kopie gestern, ' + fmtTime(d);
    return 'Letzte Kopie vor ' + days + ' Tagen';
  }

  /* Stand oben rechts: Punkt, zwei kurze Zeilen; daneben der Disketten-Knopf */
  function saveState() {
    function box(cls, l1, l2, title) {
      return '<button type="button" class="savebox' + (cls ? ' ' + cls : '') + '" id="saveInfo" aria-haspopup="dialog"' + (title ? ' title="' + esc(title) + ' Klicken für mehr."' : '') + '><span class="dot"></span>' +
        '<span class="st"><span class="l1">' + l1 + '</span>' + (l2 ? '<span class="l2">' + l2 + '</span>' : '') + '</span></button>';
    }
    if (!S.data) return box('view', 'Nur ansehen', 'ohne Klasse', 'Ohne Klasse kannst du die Pässe ansehen, aber nichts markieren.');
    const ent = indexEntry(S.data.id);
    if (S.file === 'connected') {
      return box('', 'Gespeichert' + (S.fileSaved ? ', ' + fmtTime(S.fileSaved) : ''), 'in «' + esc(S.fileName) + '»',
        'Jede Änderung wird automatisch in der Klassendatei «' + S.fileName + '» gespeichert. ' + lastCopyText(ent.lastExport) + '.');
    }
    if (S.file === 'reconnect') {
      return box('warn', 'Klassendatei nicht verbunden', 'Klicken zum Verbinden',
        'Nach einem Neustart des Browsers braucht KPAL einmal deine Erlaubnis, um in «' + S.fileName + '» zu speichern. Im Browser ist alles gespeichert.');
    }
    if (S.file === 'error') {
      return box('err', 'Datei nicht gespeichert', 'im Browser ist alles da',
        (S.fileErr || '') + ' Im Browser ist alles gespeichert.');
    }
    return box('warn', 'Nur im Browser gespeichert', esc(lastCopyText(ent.lastExport)),
      'Die Daten liegen nur in diesem Browser auf diesem Gerät. Lade mit der Diskette ab und zu eine Kopie herunter' + (HAS_FS ? ' oder speichere die Klasse als Datei, zum Beispiel im OneDrive' : ', zum Beispiel ins OneDrive') + '.');
  }

  /* Klick auf den Speicherstand: was er bedeutet und was zu tun ist */
  function saveInfoDlg() {
    const row = function (btns) { return '<div class="row">' + btns + '<button class="btn" value="cancel">Schliessen</button></div>'; };
    let h;
    if (!S.data) {
      h = '<h2>Nur ansehen</h2><p>Ohne Klasse kannst du die Pässe ansehen, aber nichts markieren. Lege eine Klasse an oder öffne die Klassendatei, die du bekommen hast.</p>' +
        row('<button class="btn" data-act="open">Klassendatei öffnen</button><button class="btn primary" data-act="new">Neue Klasse anlegen</button>');
    } else {
      const ent = indexEntry(S.data.id);
      const copy = lastCopyText(ent.lastExport) + '.';
      if (S.file === 'connected') {
        h = '<h2>Gespeichert in der Klassendatei</h2><p>KPAL speichert jede Änderung automatisch in «' + esc(S.fileName) + '»' + (S.fileSaved ? ', zuletzt um ' + fmtTime(S.fileSaved) : '') + '. ' +
          'Liegt die Datei im OneDrive, ist sie damit auch gesichert.</p><p class="small">' + esc(copy) + ' Eine Kopie brauchst du für die Übergabe oder als zusätzliche Sicherung.</p>' +
          row('<button class="btn" data-act="export">Kopie herunterladen</button>' + (HAS_FS ? '<button class="btn" data-act="saveas">Speichern unter …</button>' : ''));
      } else if (S.file === 'reconnect') {
        h = '<h2>Klassendatei wieder verbinden</h2><p>Nach einem Neustart des Browsers braucht KPAL einmal deine Erlaubnis, um wieder in «' + esc(S.fileName) + '» zu speichern. Im Browser ist alles gespeichert.</p>' +
          row('<button class="btn primary" id="reconnect">Wieder verbinden</button>');
      } else if (S.file === 'error') {
        h = '<h2>Klassendatei nicht gespeichert</h2><p>' + esc(S.fileErr || 'Die Klassendatei liess sich nicht speichern.') + ' Im Browser ist alles gespeichert.</p>' +
          row((HAS_FS ? '<button class="btn primary" data-act="saveas">Neu speichern …</button>' : '') + '<button class="btn" data-act="export">Kopie herunterladen</button>');
      } else {
        h = '<h2>Nur in diesem Browser gespeichert</h2><p>Der Stand liegt nur in diesem Browser auf diesem Gerät. Löschst du den Browserverlauf oder wechselst du den Computer, ist er weg.</p>' +
          (HAS_FS ? '<p><b>Am besten:</b> Speichere die Klasse als Klassendatei, zum Beispiel im OneDrive. Danach speichert KPAL jede Änderung automatisch dorthin.</p>'
            : '<p><b>In diesem Browser</b> kann KPAL nicht direkt in eine Datei speichern. Lade darum ab und zu eine Kopie herunter, zum Beispiel ins OneDrive. In Edge oder Chrome geht das automatisch.</p>') +
          '<p class="small">' + esc(copy) + '</p>' +
          row(HAS_FS ? '<button class="btn" data-act="export">Kopie herunterladen</button><button class="btn primary" data-act="saveas">Als Klassendatei speichern …</button>'
            : '<button class="btn primary" data-act="export">Kopie herunterladen</button>');
      }
    }
    openDlg('<span id="saveInfoMark" hidden></span>' + h, function () {}, 'info');
  }

  function renderTabs() { /* Reiterzeile ersetzt durch Pass-Auswahl im Kopf */ }

  function renderStart() {
    const idx = classIndex();
    let h = '<div class="start"><h1>KITS-Pass</h1><p class="lead">Die Kompetenzen der fünf KITS-Pässe der Stadt Zürich, mit allen Tipps und Links. ' +
      'Markiere über das Schuljahr, woran deine Klasse gearbeitet hat, und gib den Stand bei der Übergabe weiter.</p>';
    h += '<div class="startgrid"><div class="panel"><h2>Klasse</h2>';
    if (idx.length) {
      h += '<p>Deine Klassen in diesem Browser.</p>' + classListHtml();
    } else {
      h += '<p>Lege deine Klasse an oder öffne die Klassendatei, die du bekommen hast. Ohne Klasse kannst du die Pässe nur ansehen.</p>';
    }
    h += '<div class="actions"><button class="btn primary" data-act="new">Neue Klasse anlegen</button><button class="btn" data-act="open">Klassendatei öffnen</button></div></div>';
    h += '<div class="panel"><h2>Pass wählen</h2><p>' + (S.data ? 'Mit welchem Pass arbeitet die Klasse ' + esc(S.data.klasse.name) + '?' : 'Ohne Klasse öffnet sich der Pass nur zum Ansehen.') + '</p><ul class="passes">' +
      PASSES.map(function (p) {
        const n = PASS_IDS[p.id].length;
        let right = '';
        if (S.data) {
          const pr = K.progress(PASS_IDS[p.id], S.data);
          right = '<span class="ps">' + pr.gefestigt + ' gefestigt<br>' + pr.bearbeitet + ' bearbeitet</span>';
        }
        return '<li><button class="passbtn" data-open-pass="' + p.id + '"><span class="zz">' + esc(p.code) + '</span>' +
          '<span><span class="pl">' + esc(p.label) + '</span><span class="ps">' + n + ' Kompetenzen</span></span>' + right + '</button></li>';
      }).join('') + '</ul></div></div></div>';
    $('#main').innerHTML = h;
  }

  function blocksHtml(blocks) {
    return blocks.map(function (b) {
      if (b.type === 'html') return '<div class="html">' + b.html + '</div>';
      return '<ul class="links">' + b.items.map(function (l) {
        return '<li><a href="' + esc(l.href) + '" target="_blank" rel="noopener">' + esc(l.label) + '</a>' +
          (l.meta ? '<span class="meta">' + esc(l.meta) + '</span>' : '') +
          (host(l.href) ? '<span class="host">' + esc(host(l.href)) + '</span>' : '') + '</li>';
      }).join('') + '</ul>';
    }).join('');
  }

  function sinceText(id) {
    const e = entryOf(id);
    let t = e && e.s > 0 ? WORD[e.s] + ' seit ' + fmtDate(e.t) : '';
    if (S.kind && S.data) {
      const c = K.getStatus(S.data, id);
      t += (t ? '. ' : '') + 'Klasse: ' + WORD[c];
    }
    return t;
  }

  /* Ein Kind bei einer Kompetenz: die ganze Zeile ist ein Knopf, der Stempel schaltet weiter wie bei der Klasse */
  function kidBtn(k, id) {
    const v = K.getKindStatus(S.data, k.id, id);
    return '<button type="button" class="kr s' + v + '" data-kcycle="' + k.id + '" data-c="' + id + '" aria-label="' + esc(k.name) + ': ' + WORD[v] + '. Klicken zum Ändern."' +
      ' title="' + esc(k.name) + ': ' + WORD[v] + '. Klicken schaltet weiter, Tasten 0 bis 3 setzen direkt."><span class="kn">' + esc(k.name) + '</span>' +
      '<span class="stamp mini-st s' + v + '" aria-hidden="true">' + ICON[v] + '</span></button>';
  }

  function gridHtml(it) {
    const list = kids();
    if (!list.length) {
      return '<div class="kgrid" id="kg-' + it.id + '"><p>Für diese Klasse sind noch keine Kinder erfasst.</p>' +
        '<button class="btn small" data-act="kinder">Kinder hinzufügen</button></div>';
    }
    const sm = K.kindSummary(S.data, it.id);
    return '<div class="kgrid" id="kg-' + it.id + '">' +
      '<div class="kg-head"><b>Kinder bei ' + esc(it.nr) + '</b><span class="kg-sum">' + sm.gefestigt + ' gefestigt, ' + sm.bearbeitet + ' bearbeitet, ' + sm.offen + ' offen' + (sm.neutral ? ', ' + sm.neutral + ' nicht markiert' : '') + '</span>' +
      '<span class="kg-all">Alle Kinder: ' + [0, 1, 2].map(function (v) {
        return '<button type="button" class="btn small sbtn s' + v + '" data-kall="' + it.id + '" data-s="' + v + '">' + ICON[v] + WORD[v] + '</button>';
      }).join('') + '</span></div>' +
      '<div class="kg-list">' + list.map(function (k) { return kidBtn(k, it.id); }).join('') + '</div></div>';
  }

  function rowHtml(it) {
    const s = statusOf(it.id);
    const hasTip = it.tip && it.tip.length > 0;
    const open = hasTip && (S.allOpen || S.open.has(it.id));
    const showKids = !!S.data && !S.kind;
    const gridOpen = showKids && S.grid.has(it.id);
    const sug = S.kind ? undefined : S.sug.get(it.id);
    const sugHtml = sug === undefined ? '' : '<div class="sugnote"><b>Vorschlag der KI.</b> ' + esc(sug || 'Diese Kompetenz passt zu eurer Beschreibung.') +
      '<div class="sug-act">' + (S.data ? '<button class="btn small sbtn s1" data-sug-set="' + it.id + '" data-s="1">' + ICON[1] + 'Klasse: bearbeitet</button>' +
        '<button class="btn small sbtn s2" data-sug-set="' + it.id + '" data-s="2">' + ICON[2] + 'Klasse: gefestigt</button>' +
        '<button class="btn small" data-kids-open="' + it.id + '">Einzelne Kinder</button>' : '') +
      '<button class="btn small" data-sug-no="' + it.id + '">Passt nicht</button></div></div>';
    let sum = '';
    if (showKids && kids().length) {
      const sm = K.kindSummary(S.data, it.id);
      if (sm.gefestigt || sm.bearbeitet || sm.offen) sum = '<span class="ksum">Kinder: ' + sm.gefestigt + ' gefestigt, ' + sm.bearbeitet + ' bearbeitet, ' + sm.offen + ' offen' + (sm.neutral ? ', ' + sm.neutral + ' nicht markiert' : '') + '</span>';
    }
    const who = curKid();
    const notes = S.data ? K.notizenOf(S.data, it.id) : [];
    const noteOpen = S.noteEdit === it.id;
    const notesHtml = notes.length ? '<ul class="notes" aria-label="Notizen zu ' + it.nr + '">' + notes.map(function (n) {
      return '<li><span class="nd">' + esc(fmtDate(n.t)) + (n.quelle === 'ki' ? ', aus der Beschreibung für die KI' : '') + ':</span> ' + esc(n.text) +
        '<button class="ndel" data-ndel="' + it.id + '" data-n="' + esc(n.id) + '" aria-label="Notiz vom ' + esc(fmtDate(n.t)) + ' löschen" title="Notiz löschen">' + CLOSE + '</button></li>';
    }).join('') + '</ul>' : '';
    const editor = noteOpen ? '<div class="noteedit"><label class="sr" for="note-' + it.id + '">Notiz zu ' + it.nr + '</label>' +
      '<textarea id="note-' + it.id + '" rows="2" maxlength="' + K.NOTIZ_MAX + '" placeholder="Was habt ihr gemacht? Zum Beispiel: Mit dem Tablet Fotos gemacht und ein E-Book gestaltet."></textarea>' +
      '<div class="ne-act"><button class="btn small primary" data-nsave="' + it.id + '">Notiz speichern</button><button class="btn small" data-ncancel="' + it.id + '">Abbrechen</button>' +
      '<span class="small">Bleibt verschlüsselt in der Klasse und geht nie an die KI.</span></div></div>' : '';
    let textEl;
    if (showKids) {
      textEl = '<button class="ktext" data-open="' + it.id + '" aria-expanded="' + gridOpen + '" aria-controls="kg-' + it.id + '" title="Kinder bei dieser Kompetenz eintragen">' +
        '<span class="nr">' + esc(it.nr) + '</span>' + esc(it.text) + '</button>';
    } else if (hasTip) {
      textEl = '<button class="ktext" data-tip="' + it.id + '" aria-expanded="' + open + '" title="Tipps auf- oder zuklappen"><span class="nr">' + esc(it.nr) + '</span>' + esc(it.text) + '</button>';
    } else {
      textEl = '<p><span class="nr">' + esc(it.nr) + '</span>' + esc(it.text) + '</p>';
    }
    return '<li class="k s' + s + (sug !== undefined ? ' sug' : '') + '" data-id="' + it.id + '">' +
      '<button class="stamp s' + s + '" data-cycle="' + it.id + '" aria-label="' + (who ? esc(who.name) + ', ' : '') + 'Kompetenz ' + it.nr + ': ' + WORD[s] + '. Klicken zum Ändern.">' + ICON[s] + '</button>' +
      '<div class="kt">' + textEl + '<span class="since">' + esc(sinceText(it.id)) + '</span>' + sum + notesHtml + editor + sugHtml + '</div>' +
      '<div class="kbtns">' +
      (showKids ? '<button class="person" data-open="' + it.id + '" aria-expanded="' + gridOpen + '" aria-controls="kg-' + it.id + '" aria-label="Einzelne Kinder bei ' + it.nr + '" title="Einzelne Kinder">' + PERSON + '<span class="lbl">Kinder</span></button>' : '') +
      (S.data ? '<button class="notebtn" data-note="' + it.id + '" aria-expanded="' + noteOpen + '" aria-label="Notiz zu ' + it.nr + ' schreiben" title="Notiz schreiben">' + PEN + '<span class="lbl">Notiz</span></button>' : '') +
      '<button class="plus' + (hasTip ? '' : ' none') + '" data-tip="' + it.id + '" aria-expanded="' + open + '" aria-label="Tipps zu ' + it.nr + (open ? ' zuklappen' : ' aufklappen') + '"' + (hasTip ? '' : ' tabindex="-1" aria-hidden="true"') + '>' + PLUS + '<span class="lbl">Tipps</span></button>' +
      '</div>' +
      (hasTip ? '<div class="tip" id="tip-' + it.id + '"' + (open ? '' : ' hidden') + '>' + blocksHtml(it.tip) + '</div>' : '') +
      (gridOpen ? gridHtml(it) : '') +
      '</li>';
  }

  /* ---------- Raster: Kinder als Spalten, Kompetenzen als Zeilen ---------- */
  function rasterCell(kidId, id) {
    const v = K.getKindStatus(S.data, kidId, id);
    return '<button type="button" class="cell s' + v + '" data-kcycle="' + kidId + '" data-c="' + id + '" aria-label="' + esc(kidName(kidId)) + ', ' + ITEMS[id].item.nr + ': ' + WORD[v] + '">' + ICON[v] + '</button>';
  }
  function kidName(kidId) { const k = kids().find(function (x) { return x.id === kidId; }); return k ? k.name : ''; }
  function rasterRow(it) {
    const s = K.getStatus(S.data, it.id);
    return '<tr data-rid="' + it.id + '"><th scope="row" class="rc-comp"><span class="rt" title="' + esc(it.nr + ' ' + it.text) + '"><span class="nr">' + esc(it.nr) + '</span>' + esc(it.text) + '</span></th>' +
      '<td class="rc-kl"><button type="button" class="cell kl s' + s + '" data-cycle="' + it.id + '" aria-label="Ganze Klasse, ' + it.nr + ': ' + WORD[s] + '">' + ICON[s] + '</button></td>' +
      kids().map(function (k) { return '<td>' + rasterCell(k.id, it.id) + '</td>'; }).join('') + '</tr>';
  }
  function rasterFoot(p) {
    const ids = PASS_IDS[p.id];
    return '<tr><th scope="row" class="rc-comp">Gefestigt</th><td class="rc-kl" data-rsum="">' + K.progress(ids, S.data).gefestigt + '</td>' +
      kids().map(function (k) { return '<td data-rsum="' + k.id + '">' + K.progressKind(ids, S.data, k.id).gefestigt + '</td>'; }).join('') + '</tr>';
  }
  function rasterHtml(p) {
    const list = kids();
    let rows = '';
    p.sections.forEach(function (sec, i) {
      if (sec.kind === 'extra') return;
      sec.subs.forEach(function (sub, j) {
        const items = sub.items.filter(matches);
        if (!items.length) return;
        rows += '<tr class="rg"><th colspan="' + (list.length + 2) + '" id="' + subAnchor(p, sub, i, j) + '" data-ids="' + sub.items.map(function (x) { return x.id; }).join(' ') + '">' + esc(sub.title) + '</th></tr>' +
          items.map(rasterRow).join('');
      });
    });
    if (!rows) return '<div class="empty">Keine Kompetenz passt zu diesem Filter.</div>';
    return '<div class="raster-wrap" id="raster" tabindex="-1"><table class="raster"><caption class="sr">Raster der Klasse: Kompetenzen und Kinder</caption>' +
      '<thead><tr><th scope="col" class="rc-comp">Kompetenz</th><th scope="col" class="rc-kl"><span>Klasse</span></th>' +
      list.map(function (k) { return '<th scope="col" class="rc-kid"><button type="button" class="linkbtn" data-kview="' + k.id + '" title="Pass von ' + esc(k.name) + ' öffnen"><span>' + esc(k.name) + '</span></button></th>'; }).join('') +
      '</tr></thead><tbody>' + rows + '</tbody><tfoot>' + rasterFoot(p) + '</tfoot></table></div>';
  }
  function updateRasterRow(id) {
    const tr = document.querySelector('tr[data-rid="' + id + '"]');
    if (!tr) return;
    const a = document.activeElement;
    const sel = a && tr.contains(a) ? (a.dataset.kcycle ? '[data-kcycle="' + a.dataset.kcycle + '"]' : '[data-cycle]') : null;
    const tmp = document.createElement('tbody');
    tmp.innerHTML = rasterRow(ITEMS[id].item);
    const neu = tmp.firstChild;
    tr.replaceWith(neu);
    if (sel) { const f = neu.querySelector(sel); if (f) f.focus(); }
    const p = passById(S.passId);
    document.querySelectorAll('[data-rsum]').forEach(function (td) {
      const k = td.getAttribute('data-rsum');
      td.textContent = k ? K.progressKind(PASS_IDS[p.id], S.data, k).gefestigt : K.progress(PASS_IDS[p.id], S.data).gefestigt;
    });
  }

  function matches(it) {
    if (S.filter === 'vorschlag') { if (!S.sug.has(it.id)) return false; }
    else if (S.data && S.filter !== 'alle') {
      const s = statusOf(it.id);
      if (WORD[s] !== S.filter) return false;
    }
    if (S.query) {
      const q = S.query.toLowerCase();
      const notizen = S.data ? K.notizenOf(S.data, it.id).map(function (n) { return n.text; }).join(' ') : '';
      const hay = (it.nr + ' ' + it.text + ' ' + JSON.stringify(it.tip).replace(/<[^>]+>/g, ' ') + ' ' + notizen).toLowerCase();
      if (hay.indexOf(q) < 0) return false;
    }
    return true;
  }

  function subAnchor(p, sub, i, j) { return 'b' + p.id + '-' + i + '-' + j; }

  /* kleiner Balken in der Übersicht links: grün gefestigt, gelb bearbeitet, rot schraffiert offen */
  function tbarInner(pr) {
    const w = function (n) { return pr.total ? (n / pr.total * 100) : 0; };
    return '<i class="g" style="width:' + w(pr.gefestigt) + '%"></i><i class="y" style="width:' + w(pr.bearbeitet) + '%"></i><i class="o" style="width:' + w(pr.offen) + '%"></i>';
  }
  function tbarTitle(pr) { return pr.gefestigt + ' von ' + pr.total + ' gefestigt, ' + pr.bearbeitet + ' bearbeitet, ' + pr.offen + ' offen'; }
  function tbar(pr, attr) {
    return '<span class="tbar" ' + attr + ' role="img" aria-label="' + tbarTitle(pr) + '" title="' + tbarTitle(pr) + '">' + tbarInner(pr) + '</span>';
  }
  function setTbar(el, pr) { el.innerHTML = tbarInner(pr); el.title = tbarTitle(pr); el.setAttribute('aria-label', tbarTitle(pr)); }

  /* Erste Schritte: einmal pro Browser, lässt sich wegklicken (Menü: «Erste Schritte zeigen») */
  function ersteSchritteHtml() {
    if (!S.data || lsGet('kpal.ersteSchritte', '') === 'weg') return '';
    return '<section class="first" aria-labelledby="fs-h"><div class="fs-head"><h2 id="fs-h">Erste Schritte</h2><button class="btn small" id="fsWeg">Verstanden, ausblenden</button></div><ol>' +
      '<li><span class="fs-ic"><span class="stamp mini-st s-1"></span><span class="stamp mini-st s0">' + ICON[0] + '</span><span class="stamp mini-st s1">' + ICON[1] + '</span><span class="stamp mini-st s2">' + ICON[2] + '</span></span>' +
      '<span><b>Klick auf den Kreis</b> setzt den Stand der ganzen Klasse: Kreuz offen, Welle bearbeitet, Haken gefestigt, dann wieder leer. Mit der Tastatur: Pfeiltasten hoch und runter, dazu 0 bis 3.</span></li>' +
      '<li><span class="fs-ic"><span class="fs-btn">' + PERSON + '</span><span class="fs-btn">' + GRID + '</span></span>' +
      '<span><b>Einzelne Kinder</b> trägst du beim Personen-Knopf einer Kompetenz ein. Im <b>Raster</b> siehst und setzt du alle Kinder auf einmal.</span></li>' +
      '<li><span class="fs-ic"><span class="fs-btn wandic">' + WAND + '</span></span>' +
      '<span><b>Die KI</b> unten rechts schlägt passende Kompetenzen vor, wenn du beschreibst, was ihr gemacht habt. Namen von Kindern schickt KPAL nie.</span></li>' +
      '<li><span class="fs-ic"><span class="fs-dot"></span></span><span><b>Oben rechts</b> siehst du, wo die Klasse gespeichert ist. Ein Klick darauf erklärt, was zu tun ist.</span></li>' +
      '</ol></section>';
  }

  /* Band in der Ansicht eines Kindes: zurück zur Klasse, voriges und nächstes Kind */
  function kidBandHtml(kid) {
    const list = kids(), i = list.findIndex(function (k) { return k.id === kid.id; });
    const prev = list[(i - 1 + list.length) % list.length], next = list[(i + 1) % list.length];
    return '<div class="kidnote"><span class="kb-who"><span class="kb-l">Ansicht:</span> <b>' + esc(kid.name) + '</b> <span class="small">(' + (i + 1) + ' von ' + list.length + '). Kreuz, Welle und Haken gelten nur für ' + esc(kid.name) + '.</span></span>' +
      '<span class="kb-act">' + (list.length > 1 ? '<button class="btn small" data-kview="' + prev.id + '" title="Voriges Kind: ' + esc(prev.name) + '">' + CHEV_LEFT + 'Voriges Kind</button>' +
        '<button class="btn small" data-kview="' + next.id + '" title="Nächstes Kind: ' + esc(next.name) + '">Nächstes Kind' + CHEV_RIGHT + '</button>' : '') +
      '<button class="btn small primary" data-kview="">Zurück zur Klasse</button></span></div>';
  }

  function renderPass() {
    const p = passById(S.passId);
    const vo = !S.data;
    let toc = '<nav class="toc" aria-label="Übersicht"><div class="toc-h"><span>Übersicht</span><button class="tocbtn" id="tocToggle" aria-expanded="' + !S.tocClosed +
      '" aria-label="' + (S.tocClosed ? 'Übersicht ausklappen' : 'Übersicht einklappen') + '" title="' + (S.tocClosed ? 'Übersicht ausklappen' : 'Übersicht einklappen') + '">' + CHEV_LEFT + '</button></div>';
    if (S.data) {
      const list = kids();
      if (S.kind && !curKid()) S.kind = null;
      if (list.length) {
        toc += '<div class="toc-kids"><button class="kv' + (!S.kind ? ' cur' : '') + '" data-kview=""' + (!S.kind ? ' aria-current="true"' : '') + '>Ganze Klasse</button>' +
          '<details class="toc-kd"' + (S.kidsOpen === false ? '' : ' open') + '><summary>Kinder (' + list.length + ')</summary>' +
          list.map(function (k) {
            const pr = K.progressKind(PASS_IDS[p.id], S.data, k.id);
            return '<button class="kv' + (S.kind === k.id ? ' cur' : '') + '" data-kview="' + k.id + '"' + (S.kind === k.id ? ' aria-current="true"' : '') + '><span>' + esc(k.name) + '</span>' + tbar(pr, 'data-kprog="' + k.id + '"') + '</button>';
          }).join('') + '</details></div>';
      } else {
        toc += '<div class="toc-kids"><button class="linkbtn" data-act="kinder">Kinder hinzufügen</button></div>';
      }
    }
    let body = '';
    let visible = 0;
    p.sections.forEach(function (sec, i) {
      if (sec.kind === 'extra') {
        toc += '<a class="t2" href="#b' + p.id + '-' + i + '">' + esc(sec.title) + '</a>';
        body += '<section class="bereich extra" id="b' + p.id + '-' + i + '"><h2>' + esc(sec.title) + '</h2>' + blocksHtml(sec.blocks) +
          sec.groups.map(function (g) { return '<details class="group"><summary>' + esc(g.title) + '</summary><div class="tip-like">' + blocksHtml(g.blocks) + '</div></details>'; }).join('') +
          '</section>';
        return;
      }
      let secBody = '', secToc = '';
      sec.subs.forEach(function (sub, j) {
        const items = sub.items.filter(matches);
        if (!items.length && (S.query || S.filter !== 'alle')) return;
        visible += items.length;
        const ids = sub.items.map(function (x) { return x.id; });
        const pr = S.data ? progressOf(ids) : null;
        secToc += '<a class="t3" href="#' + subAnchor(p, sub, i, j) + '" data-spy="' + subAnchor(p, sub, i, j) + '"><span>' + esc(sub.title) + '</span>' +
          (pr ? tbar(pr, 'data-subprog="' + subAnchor(p, sub, i, j) + '" data-subids="' + ids.join(' ') + '"') : '') + '</a>';
        secBody += '<div class="sub" id="' + subAnchor(p, sub, i, j) + '" data-ids="' + ids.join(' ') + '"><h3>' + esc(sub.title) + '</h3>' +
          (sub.blocks.length ? '<div class="tip">' + blocksHtml(sub.blocks) + '</div>' : '') +
          '<ol class="komp">' + items.map(rowHtml).join('') + '</ol></div>';
      });
      if (!secBody) return;
      toc += '<a class="t2" href="#b' + p.id + '-' + i + '">' + esc(sec.title) + '</a>' + secToc;
      body += '<section class="bereich" id="b' + p.id + '-' + i + '"><h2>' + esc(sec.title) + '</h2>' + blocksHtml(sec.blocks) + secBody + '</section>';
    });
    toc += '</nav>';
    if (!visible) body = '<div class="empty">Keine Kompetenz passt zu diesem Filter.' + (S.query ? ' Suche: «' + esc(S.query) + '».' : '') + '</div>' + body;

    const kid = curKid();
    let head = '<div class="printhead">' + (S.data ? 'Klasse ' + esc(S.data.klasse.name) + (S.data.klasse.schuljahr ? ', Schuljahr ' + esc(S.data.klasse.schuljahr) : '') + '. ' : '') +
      (kid ? 'Kind: ' + esc(kid.name) + '. ' : '') + 'Stand vom ' + fmtDate(nowIso()) + '. Zeichen: leerer Kreis nicht markiert, Kreuz offen, Welle bearbeitet, Haken gefestigt.</div>';
    head += '<div class="passhead"><p class="z">' + esc(p.zyklus) + '</p><div class="ph-row"><h1>' + esc(p.title) + '</h1>' +
      '<button class="morebtn" id="headMore" aria-expanded="' + S.headOpen + '" aria-controls="phMore" aria-label="' + (S.headOpen ? 'Einleitung ausblenden' : 'Einleitung zeigen') + '">' + CHEV_DOWN + '</button></div>' +
      '<div class="ph-more" id="phMore"' + (S.headOpen ? '' : ' hidden') + '>' +
      '<div class="intro">' + blocksHtml(p.intro) + '</div>' +
      '<p class="source">Text, Tipps und Links von der Seite der Stadt Zürich, Stand ' + esc(STAND) + '. ' +
      (p.source ? '<a href="' + esc(p.source) + '" target="_blank" rel="noopener">Originalseite öffnen</a>' : '') + '</p></div></div>';
    if (vo) {
      head += '<div class="viewnote"><span>Du siehst den Pass ohne Klasse. Um zu markieren, woran ihr gearbeitet habt, lege eine Klasse an oder öffne eine Klassendatei.</span>' +
        '<span class="actions"><button class="btn primary small" data-act="new">Neue Klasse anlegen</button><button class="btn small" data-act="open">Klassendatei öffnen</button></span></div>';
    }
    head += ersteSchritteHtml();
    const raster = S.mode === 'raster' && !!S.data && !kid && kids().length > 0;
    head += '<div class="stickyhead" id="stickyhead">' + (kid ? kidBandHtml(kid) : '');
    head += '<div class="overview">' + (vo ? '' : '<div class="bigbar" id="bigbar"></div><div class="counts" id="counts"></div>') +
      '<div class="tools">' +
      (vo ? '' : '<div class="filter" role="group" aria-label="Filter">' + ['alle', 'nicht markiert', 'offen', 'bearbeitet', 'gefestigt'].map(function (f) {
        return '<button data-filter="' + f + '" aria-pressed="' + (S.filter === f) + '">' + f.charAt(0).toUpperCase() + f.slice(1) + '</button>';
 }).join('') + (S.sug.size && !kid ? '<button class="kif" data-filter="vorschlag" aria-pressed="' + (S.filter === 'vorschlag') + '">KI-Vorschläge (' + S.sug.size + ')</button>' : '') + '</div>') +
      '<input class="search" id="search" type="search" placeholder="In Kompetenzen, Tipps und Notizen suchen" value="' + esc(S.query) + '" aria-label="Suchen">' +
      (raster ? '' : '<button class="btn small" id="allTips">' + (S.allOpen ? 'Alle Tipps zuklappen' : 'Alle Tipps aufklappen') + '</button>') +
      (S.data && !kid ? '<div class="modesw" role="group" aria-label="Darstellung">' +
        '<button data-mode="liste" aria-pressed="' + !raster + '" title="Kompetenzen als Liste">' + LIST + 'Liste</button>' +
        '<button data-mode="raster" aria-pressed="' + raster + '" title="Alle Kinder auf einmal: Kinder als Spalten, Kompetenzen als Zeilen"' + (kids().length ? '' : ' disabled') + '>' + GRID + 'Raster</button></div>' : '') +
      '</div></div></div>';
    if (raster) body = rasterHtml(p);

    $('#main').innerHTML = '<div class="layout' + (vo ? ' view-only' : '') + (kid ? ' kid-view' : '') + (raster ? ' raster-mode' : '') + (S.tocClosed ? ' toc-closed' : '') + '">' + toc + '<div class="lcol">' + head + body + '</div></div>';
    updateProgress();
    measureSticky();
    spyToc();
  }

  /* Höhe der Kopfzeile und des klebenden Blocks für die Sprungziele und das Raster */
  function measureSticky() {
    const top = document.querySelector('.top'), sh = $('#stickyhead');
    const r = document.documentElement.style;
    r.setProperty('--toph', (top ? top.offsetHeight : 70) + 'px');
    r.setProperty('--shh', (sh ? sh.offsetHeight : 0) + 'px');
  }
  window.addEventListener('resize', function () { measureSticky(); });

  /* Übersicht links: das Kapitel hervorheben, das gerade oben steht */
  let spyObs = null;
  function spyToc() {
    if (spyObs) { spyObs.disconnect(); spyObs = null; }
    if (!('IntersectionObserver' in window)) return;
    const links = {};
    document.querySelectorAll('.toc [data-spy]').forEach(function (a) { links[a.getAttribute('data-spy')] = a; });
    const targets = Object.keys(links).map(function (id) { return document.getElementById(id); }).filter(Boolean);
    if (!targets.length) return;
    const visible = new Set();
    const off = (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--toph'), 10) || 70) + (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--shh'), 10) || 0);
    spyObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) visible.add(e.target.id); else visible.delete(e.target.id); });
      const first = targets.find(function (t) { return visible.has(t.id); });
      Object.keys(links).forEach(function (id) {
        const on = first && first.id === id;
        links[id].classList.toggle('cur', !!on);
        if (on) links[id].setAttribute('aria-current', 'location'); else links[id].removeAttribute('aria-current');
      });
    }, { rootMargin: '-' + (off + 10) + 'px 0px -40% 0px' });
    targets.forEach(function (t) { spyObs.observe(t.closest('.sub') || t.closest('tr') || t); });
  }

  function updateRow(id, pressed) { replaceRow(id, pressed); }

  function replaceRow(id, pressed) {
    const li = document.querySelector('.k[data-id="' + id + '"]');
    if (!li) return;
    let sel = null;
    const a = document.activeElement;
    if (a && li.contains(a)) {
      if (a.dataset.kcycle) sel = '[data-kcycle="' + a.dataset.kcycle + '"]';
      else if (a.dataset.ndel) sel = '.notebtn';
      else if (a.dataset.kall) sel = '[data-kall="' + a.dataset.kall + '"][data-s="' + a.dataset.s + '"]';
      else sel = '.' + a.className.split(' ')[0];
    }
    const tmp = document.createElement('ol');
    tmp.innerHTML = rowHtml(ITEMS[id].item);
    const neu = tmp.firstChild;
    li.replaceWith(neu);
    if (pressed) neu.querySelector('.stamp').classList.add('press');
    if (sel) { const f = neu.querySelector(sel); if (f) f.focus(); }
  }

  function updateProgress() {
    if (!S.data) return;
    if (S.view === 'pass') {
      const pr = progressOf(PASS_IDS[S.passId]);
      const bb = $('#bigbar');
      const kid = curKid();
      if (bb) {
        bb.innerHTML = '<i class="g" style="width:' + (pr.gefestigt / pr.total * 100) + '%"></i><i class="y" style="width:' + (pr.bearbeitet / pr.total * 100) + '%"></i>' +
          '<i class="o" style="width:' + (pr.offen / pr.total * 100) + '%"></i>';
        $('#counts').innerHTML = '<span class="cwho">' + (kid ? esc(kid.name) : 'Ganze Klasse') + '</span>' +
          '<span><b>' + pr.gefestigt + '</b> gefestigt</span><span><b>' + pr.bearbeitet + '</b> bearbeitet</span><span><b>' + pr.offen + '</b> offen</span>' +
          '<span><b>' + pr.neutral + '</b> nicht markiert</span><span>von ' + pr.total + ' Kompetenzen</span>';
      }
      document.querySelectorAll('[data-subprog]').forEach(function (el) {
        setTbar(el, progressOf(el.getAttribute('data-subids').split(' ')));
      });
      const t = document.querySelector('#passcur .mini');
      if (t) t.outerHTML = miniBar(S.passId);
      document.querySelectorAll('[data-kprog]').forEach(function (el) {
        setTbar(el, K.progressKind(PASS_IDS[S.passId], S.data, el.getAttribute('data-kprog')));
      });
    }
  }

  function refreshAll() {
    renderBar();
    if (S.view === 'locked') { renderLocked(); return; }
    if (S.view === 'pass') { const y = window.scrollY; renderPass(); window.scrollTo(0, y); }
    else if (S.view === 'klasse') { const y = window.scrollY; renderKlasse(); window.scrollTo(0, y); }
    else renderStart();
  }

  function setBodyView() {
    document.body.classList.toggle('view-klasse', S.view === 'klasse' || S.view === 'locked');
    if ((S.view === 'klasse' || S.view === 'locked') && S.kiOpen) toggleKI(false);
  }

  function showLocked() {
    S.view = 'locked';
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    setBodyView(); renderBar(); renderLocked();
    window.scrollTo(0, 0);
    const i = $('#unlockPw'); if (i) i.focus();
  }

  function renderLocked() {
    const e = S.locked.env;
    const ie = indexEntry(S.locked.id);
    $('#main').innerHTML = '<div class="manage lockpage"><h1>' + (e.klasse.name ? 'Klasse «' + esc(e.klasse.name) + '» ist gesperrt' : 'Die Klasse ist gesperrt') + '</h1>' +
      (ie.fileName || ie.updated ? '<p class="small">' + (ie.fileName ? 'Klassendatei «' + esc(ie.fileName) + '», ' : '') + (ie.updated ? 'geändert am ' + fmtDate(ie.updated) : '') + '</p>' : '') +
      '<div class="panel lockpanel"><p>Die Daten dieser Klasse sind verschlüsselt. Gib das Passwort der Klasse ein, um weiterzuarbeiten.</p>' +
      (K.merkhilfeOf(e) ? '<p class="merk"><b>Merkhilfe:</b> ' + esc(K.merkhilfeOf(e)) + '</p>' : '') +
      '<label for="unlockPw">Passwort</label><input type="password" id="unlockPw" autocomplete="current-password">' +
      '<div class="err" id="unlockErr" hidden></div>' +
      '<div class="actions"><button class="btn primary" id="unlockBtn">Entsperren</button><button class="btn" data-act="home">Andere Klasse wählen</button></div>' +
      '<h3>Passwort vergessen?</h3>' +
      (K.hasNotfall(e)
        ? '<p class="small">Gib den Notfallschlüssel vom Notfallblatt ein. Danach setzt du ein neues Passwort.</p>' +
          '<label for="nfCode">Notfallschlüssel</label><input type="text" id="nfCode" autocomplete="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX">' +
          '<div class="err" id="nfErr" hidden></div>' +
          '<div class="actions"><button class="btn" id="nfBtn">Mit Notfallschlüssel öffnen</button></div>'
        : '<p class="small">Für diese Klasse gibt es noch keinen Notfallschlüssel. Ohne Passwort kann niemand die Daten öffnen, auch die Schule nicht.</p>') +
      '<p class="small">Du kannst die Klasse auch aus diesem Browser entfernen und neu beginnen.</p>' +
      '<div class="actions"><button class="btn danger" id="lockedDel">Klasse aus diesem Browser entfernen</button></div></div></div>';
  }

  async function tryNotfall() {
    const inp = $('#nfCode'), btn = $('#nfBtn'), err = $('#nfErr');
    if (!inp.value.trim()) { inp.focus(); return; }
    btn.disabled = true; btn.textContent = 'Prüfe …';
    try { await unlockCurrentNotfall(inp.value); }
    catch (e) {
      err.textContent = e.message || 'Der Notfallschlüssel passt nicht.'; err.hidden = false; tone('warn');
      btn.disabled = false; btn.textContent = 'Mit Notfallschlüssel öffnen'; inp.select();
    }
  }

  async function tryUnlock() {
    const inp = $('#unlockPw'), btn = $('#unlockBtn'), err = $('#unlockErr');
    if (!inp.value) { inp.focus(); return; }
    btn.disabled = true; btn.textContent = 'Prüfe …';
    try { await unlockCurrent(inp.value); toast('Klasse entsperrt.'); }
    catch (e) {
      err.textContent = 'Das Passwort stimmt nicht.'; err.hidden = false; tone('warn');
      btn.disabled = false; btn.textContent = 'Entsperren'; inp.select();
    }
  }

  function showStart() {
    S.view = 'start'; S.locked = null;
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    setBodyView(); renderBar(); renderStart();
    window.scrollTo(0, 0);
  }

  function showPass(id) {
    if (S.locked) { showLocked(); return; }
    S.view = 'pass'; S.passId = id;
    lsSet('kpal.lastPass', id);
    if (S.data && S.data.activePass !== id) { S.data = Object.assign({}, S.data, { activePass: id }); saveLocal(); }
    if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id);
    setBodyView(); renderBar(); renderPass();
    window.scrollTo(0, 0);
    if (S.kiOpen) renderKILog();
  }

  function showKlasse() {
    if (S.locked) { showLocked(); return; }
    S.view = 'klasse';
    if (location.hash !== '#klasse') history.replaceState(null, '', '#klasse');
    setBodyView(); renderBar(); renderKlasse();
    window.scrollTo(0, 0);
  }

  function classListHtml() {
    const idx = classIndex();
    if (!idx.length) return '';
    return '<ul class="classes">' + idx.map(function (c) {
      const cur = S.data && S.data.id === c.id;
      const name = cur ? S.data.klasse.name : c.name, jahr = cur ? S.data.klasse.schuljahr : c.schuljahr;
      return '<li class="' + (cur ? 'cur' : '') + '"><div class="grow"><div class="cn">' + (name ? esc(name) + (jahr ? ', ' + esc(jahr) : '') : '<i>Gesperrte Klasse</i>') + '</div>' +
        '<div class="cm">' + (c.enc ? 'verschlüsselt, ' : '') + (c.fileName ? 'Datei «' + esc(c.fileName) + '»' : 'nur im Browser') + ', geändert am ' + fmtDate(c.updated) + '</div></div>' +
        (cur ? '<span class="cm">ausgewählt</span>' : '<button class="btn small" data-load="' + esc(c.id) + '">' + (c.enc ? 'Entsperren' : 'Auswählen') + '</button>') + '</li>';
    }).join('') + '</ul>';
  }

  function renderKlasse() {
    const d = S.data;
    const back = d && d.activePass && passById(d.activePass)
      ? '<p class="back"><button class="linkbtn" data-open-pass="' + d.activePass + '">Zurück zum Pass «' + esc(passById(d.activePass).label) + '»</button></p>' : '';
    let h = '<div class="manage">' + back + '<h1>Klasse verwalten</h1>';
    if (!d) {
      h += '<div class="panel"><h2>Keine Klasse ausgewählt</h2><p>Lege eine Klasse an oder öffne eine Klassendatei.</p>' + classListHtml() +
        '<div class="actions"><button class="btn primary" data-act="new">Neue Klasse anlegen</button><button class="btn" data-act="open">Klassendatei öffnen</button></div></div></div>';
      $('#main').innerHTML = h; return;
    }
    const list = kids();
    const opts = PASSES.map(function (p) {
      return '<option value="' + p.id + '"' + (p.id === d.activePass ? ' selected' : '') + '>' + esc(p.label) + ' (' + esc(p.code) + ')</option>';
    }).join('');
    h += '<div class="mgrid">';
    /* Kinder: das, was man am häufigsten braucht, zuerst */
    h += '<section class="panel" aria-labelledby="mc-h"><h2 id="mc-h">Kinder (' + list.length + ')</h2>' +
      '<p class="small">Die Namen bleiben in der Klassendatei und in diesem Browser. Sie gehen nie an eine KI. Der Stand neben dem Namen zählt alle Pässe zusammen.</p>';
    if (list.length) {
      h += '<ul class="kidrows">' + list.map(function (k) {
        const pr = K.progressKind(ALL_IDS, d, k.id);
        const stand = pr.gefestigt + ' gefestigt, ' + pr.bearbeitet + ' bearbeitet';
        return '<li><input value="' + esc(k.name) + '" data-kren="' + k.id + '" aria-label="Name ändern: ' + esc(k.name) + '" maxlength="60">' +
          '<span class="kstand" title="Stand in allen Pässen zusammen">' + stand + '</span>' +
          '<details class="kmenu"><summary class="iconbtn small" aria-label="Mehr zu ' + esc(k.name) + '" title="Exportieren oder entfernen"><span aria-hidden="true">…</span></summary>' +
          '<div class="kmenu-list"><button class="btn small" data-kexp="' + k.id + '" title="Für einen Klassenwechsel oder wenn ein Kind eine Klasse überspringt">Exportieren …</button>' +
          '<button class="btn small danger" data-kdel="' + k.id + '">Entfernen</button></div></details></li>';
      }).join('') + '</ul>';
    } else h += '<p>Noch keine Kinder erfasst.</p>';
    h += '<label for="kadd">Kinder hinzufügen</label><textarea id="kadd" rows="3" placeholder="Ein Name pro Zeile. Du kannst auch eine ganze Liste einfügen."></textarea>' +
      '<div class="actions"><button class="btn" id="kaddBtn">Hinzufügen</button></div>' +
      '<h3>Kind aus einer anderen Klasse</h3><p class="small">Kommt ein Kind aus einer anderen Klasse, übernimmst du seine Datei hier. Der Stand im KITS-Pass kommt mit.</p>' +
      '<div class="actions"><button class="btn" id="kImport">Kind aus Datei übernehmen …</button></div></section>';
    /* Klasse: Angaben speichern sich selbst */
    h += '<section class="panel" aria-labelledby="mk-h"><h2 id="mk-h">Klasse</h2>' +
      '<div class="form"><label for="kl-name">Name der Klasse</label><input id="kl-name" maxlength="40" value="' + esc(d.klasse.name) + '">' +
      '<label for="kl-jahr">Schuljahr</label><input id="kl-jahr" maxlength="20" value="' + esc(d.klasse.schuljahr) + '">' +
      '<label for="kl-pass">Mit welchem Pass arbeitet die Klasse?</label><select id="kl-pass">' + opts + '</select>' +
      '<div class="err" id="kl-err" hidden></div><p class="small autosave">Änderungen speichern sich sofort.</p></div>' +
      '<h3>Klassendatei</h3><p class="small">' + (S.file === 'connected' ? 'Jede Änderung wird automatisch in «' + esc(S.fileName) + '» gespeichert.'
        : S.fileName ? 'Verbunden mit «' + esc(S.fileName) + '».' : 'Noch keine Klassendatei, nur in diesem Browser gespeichert.') + '</p>' +
      '<div class="actions">' + (HAS_FS ? '<button class="btn" data-act="saveas">Klassendatei speichern unter …</button>' : '') +
      '<button class="btn" data-act="export">Kopie herunterladen</button></div>' +
      '<h3>Verschlüsselung</h3>' + (S.key
        ? '<p class="small encinfo">Die Daten dieser Klasse sind mit einem Passwort verschlüsselt, im Browser und in der Klassendatei.</p>' +
          '<dl class="encdl"><dt>Merkhilfe</dt><dd>' + (S.keys.merkhilfe ? esc(S.keys.merkhilfe) : 'keine') + '</dd>' +
          '<dt>Notfallschlüssel</dt><dd>' + (S.keys.nf ? 'erstellt am ' + esc(fmtDate(S.keys.nf.erstellt)) : '<b>noch keiner</b>') + '</dd></dl>' +
          '<div class="actions"><button class="btn" id="lockBtn">Jetzt sperren</button><button class="btn" id="pwChange">Passwort ändern</button>' +
          '<button class="btn" id="mhEdit">Merkhilfe ändern</button>' +
          '<button class="btn' + (S.keys.nf ? '' : ' primary') + '" id="nfNew">' + (S.keys.nf ? 'Neuen Notfallschlüssel erstellen' : 'Notfallschlüssel erstellen') + '</button></div>'
        : '<p class="small encinfo">Noch nicht verschlüsselt. Sobald du das erste Kind erfasst, setzt du ein Passwort, und KPAL verschlüsselt alle Daten der Klasse.</p>' +
          '<div class="actions"><button class="btn" id="encNow">Jetzt verschlüsseln</button></div>') +
      '<details class="more"><summary>Weitere Möglichkeiten</summary>' +
      '<h3>Zusammenführen</h3><p class="small">Habt ihr zu zweit an getrennten Dateien gearbeitet, holst du den Stand der anderen Datei hierher. Die höhere Stufe gewinnt.</p>' +
      '<div class="actions"><button class="btn" data-act="merge">Mit anderer Klassendatei zusammenführen</button></div>' +
      '<h3>Andere Klasse</h3><div class="actions"><button class="btn" data-act="new">Neue Klasse anlegen</button><button class="btn" data-act="open">Klassendatei öffnen</button><button class="btn" data-act="home">Klasse wechseln</button></div>' +
      '<h3>Aus diesem Browser entfernen</h3><p class="small">Die Klasse verschwindet aus diesem Browser. ' +
      (S.fileName ? 'Die Klassendatei bleibt erhalten.' : 'Es gibt keine Klassendatei. Lade vorher eine Kopie herunter, sonst ist der Stand weg.') + '</p>' +
      '<div class="actions"><button class="btn danger" id="klDel">Klasse entfernen</button></div></details></section>';
    h += '</div></div>';
    $('#main').innerHTML = h;
  }

  /* Name, Schuljahr und Pass speichern sich beim Verlassen des Feldes */
  function saveKlasseForm() {
    const name = $('#kl-name').value.trim(), er = $('#kl-err');
    if (!name) { er.textContent = 'Gib der Klasse einen Namen.'; er.hidden = false; return; }
    er.hidden = true;
    const jahr = $('#kl-jahr').value.trim(), pass = $('#kl-pass').value;
    if (name === S.data.klasse.name && jahr === (S.data.klasse.schuljahr || '') && pass === S.data.activePass) return;
    S.data = Object.assign({}, S.data, { klasse: { name: name, schuljahr: jahr }, activePass: pass, updated: nowIso() });
    persist(); renderBar();
    const back = document.querySelector('.manage .back');
    if (back && passById(pass)) back.innerHTML = '<button class="linkbtn" data-open-pass="' + pass + '">Zurück zum Pass «' + esc(passById(pass).label) + '»</button>';
    toast('Gespeichert.');
  }

  function removeClass(id, name, hasFile) {
    const d0 = id ? { id: id, klasse: { name: name || '' } } : S.data;
    const fileName = id ? indexEntry(id).fileName : S.fileName;
    confirmDlg('Klasse aus diesem Browser entfernen?',
      (d0.klasse.name ? 'Die Klasse «' + esc(d0.klasse.name) + '»' : 'Die gesperrte Klasse') + ' verschwindet aus diesem Browser. ' +
      (fileName ? 'Die Klassendatei «' + esc(fileName) + '» bleibt erhalten.' : 'Es gibt keine Klassendatei. Lade vorher eine Kopie herunter, sonst ist der Stand weg.'),
      'Entfernen', async function () {
        try { LS.removeItem('kpal.class.' + d0.id); } catch (er) { /* */ }
        lsSet('kpal.classes', classIndex().filter(function (c) { return c.id !== d0.id; }));
        try { LS.removeItem('kpal.current'); } catch (er) { /* */ }
        await idbDel(d0.id);
        S.data = null; S.handle = null; S.file = 'none'; S.fileName = ''; setKeys(null); S.locked = null;
        resetView();
        showStart();
        toast('Klasse entfernt.');
      }, 'warn');
  }

  async function addKidsFromBox() {
    const box = $('#kadd');
    const names = box.value.split(/\r?\n|;/).filter(function (n) { return n.trim(); });
    if (!names.length) { box.focus(); return; }
    if (!S.key && !(await ensureEncrypted(names))) { warnToast('Ohne Passwort wurden keine Kinder gespeichert.'); return; }
    const r = K.addKinder(S.data, names, nowIso());
    S.data = r.data; persist(); renderKlasse();
    toast(r.added.length + (r.added.length === 1 ? ' Kind' : ' Kinder') + ' hinzugefügt.');
    $('#kadd').focus();
  }

  function removeKid(btn) {
    if (btn.dataset.sure !== '1') {
      btn.dataset.sure = '1'; btn.textContent = 'Wirklich entfernen?';
      setTimeout(function () { if (btn.isConnected) { btn.dataset.sure = ''; btn.textContent = 'Entfernen'; } }, 4000);
      return;
    }
    const k = kids().find(function (x) { return x.id === btn.dataset.kdel; });
    S.data = K.removeKind(S.data, btn.dataset.kdel, nowIso());
    if (S.kind === btn.dataset.kdel) S.kind = null;
    persist(); renderKlasse();
    toast((k ? k.name : 'Das Kind') + ' ist entfernt, mit seinem Stand.');
  }

  /* Ein Kind exportieren: nur mit deutlicher Warnung */
  function exportKidDlg(kidId) {
    const k = kids().find(function (x) { return x.id === kidId; });
    if (!k) return;
    openDlg('<h2 class="warnh">Achtung: sensible Daten</h2>' +
      sensibelHtml('Diese Datei enthält den Namen von «' + esc(k.name) + '» und den Stand im KITS-Pass aus der Klasse «' + esc(S.data.klasse.name) + '».') +
      '<p>Die Datei wird mit einem eigenen Passwort verschlüsselt. Die neue Lehrperson braucht dieses Passwort. Gib es ihr auf einem anderen Weg, nicht zusammen mit der Datei. ' +
      'Für dieses Passwort gibt es keinen Notfallschlüssel: Geht es verloren, lässt sich die Datei nicht mehr öffnen.</p>' +
      '<label for="kx-1">Passwort für diese Datei (mindestens ' + K.PW_MIN + ' Zeichen)</label><input type="password" id="kx-1" autocomplete="new-password">' +
      '<div id="kx-meter">' + pwMeterHtml() + '</div>' +
      '<label for="kx-2">Passwort wiederholen</label><input type="password" id="kx-2" autocomplete="new-password">' +
      '<label class="opt"><input type="checkbox" id="kxOk"><span>Ich habe das gelesen und gebe Datei und Passwort verantwortungsvoll weiter.</span></label>' +
      '<div class="err" id="kx-err" hidden></div>' +
      '<div class="row"><button class="btn" value="cancel">Abbrechen</button><button class="btn primary" id="kxGo" disabled>Datei erstellen</button></div>',
      function (d) {
        const cb = $('#kxOk', d), go = $('#kxGo', d), p1 = $('#kx-1', d), p2 = $('#kx-2', d), err = $('#kx-err', d);
        pwMeterBind(p1, $('#kx-meter', d));
        cb.addEventListener('change', function () { go.disabled = !cb.checked; });
        go.onclick = async function (e) {
          e.preventDefault();
          if (!cb.checked) return;
          let msg = '';
          if (pwFehler(p1.value)) msg = pwFehler(p1.value);
          else if (p1.value !== p2.value) msg = 'Die beiden Passwörter sind nicht gleich.';
          if (msg) { err.textContent = msg; err.hidden = false; return; }
          go.disabled = true; go.textContent = 'Verschlüssle …';
          const env = await K.encryptKind(K.exportKind(S.data, kidId, nowIso()), p1.value);
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([K.encodeKind(env)], { type: 'application/zip' }));
          a.download = 'KITS-Pass Kind aus ' + safeName(S.data.klasse.name) + ' ' + today() + '.kpalk';
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
          closeDlg();
          toast('Verschlüsselte Datei für ' + k.name + ' erstellt. Lösche sie, sobald die neue Lehrperson sie übernommen hat.');
        };
      }, 'warn');
  }

  function importKid() {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.kpalk';
    inp.onchange = async function () {
      const f = inp.files[0];
      if (!f) return;
      let ex;
      try { ex = await K.decodeKind(new Uint8Array(await f.arrayBuffer())); } catch (e) { warnToast(e.message); return; }
      if (K.isEncrypted(ex)) {
        ex = await passwordPrompt({
          title: 'Datei eines Kindes öffnen', ok: 'Öffnen',
          text: 'Diese Datei ist verschlüsselt. Gib das Passwort ein, das dir die abgebende Lehrperson genannt hat.',
          check: function (pw) { return K.decryptKind(ex, pw); }
        });
        if (!ex) return;
      }
      const n = Object.keys(ex.kstatus).filter(function (id) { return ex.kstatus[id].s > 0; }).length;
      const exists = kids().some(function (k) { return k.id === ex.kind.id; });
      confirmDlg('Kind übernehmen?',
        '«' + esc(ex.kind.name) + '» aus der Klasse «' + esc(ex.herkunft.klasse) + '»' + (ex.herkunft.schuljahr ? ' (' + esc(ex.herkunft.schuljahr) + ')' : '') +
        ', ' + n + (n === 1 ? ' Markierung' : ' Markierungen') + ' im KITS-Pass. ' +
        (exists ? 'Das Kind ist schon in dieser Klasse. Der Stand wird ergänzt, die höhere Stufe gilt.' : 'Das Kind kommt neu in die Klasse «' + esc(S.data.klasse.name) + '».'),
        'Übernehmen', async function () {
          if (!S.key && !(await ensureEncrypted([ex.kind.name]))) { warnToast('Ohne Passwort wurde das Kind nicht übernommen.'); return; }
          const r = K.importKind(S.data, ex, nowIso());
          S.data = r.data; persist(); renderKlasse();
          toast(ex.kind.name + (r.mode === 'neu' ? ' ist jetzt in der Klasse.' : ': Stand ergänzt.') + ' Lösche die Datei, wenn du sie nicht mehr brauchst.');
        });
    };
    inp.click();
  }

  /* ---------- Töne ---------- */
  let audioCtx = null;
  /* kind: 'warn' für Warnungen (zwei fallende Töne), 'info' für Rückfragen (zwei leise steigende Töne) */
  function tone(kind, force) {
    if (!kind || (!force && !lsGet('kpal.sound', true))) return;
    if (Array.isArray(window.__kpalTones)) window.__kpalTones.push(kind);
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = audioCtx || new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const vol = Math.max(0, Math.min(100, lsGet('kpal.volume', 60))) / 100;
      const notes = kind === 'warn' ? [[880, 0, 0.14], [622, 0.18, 0.22]] : [[660, 0, 0.12], [880, 0.11, 0.18]];
      notes.forEach(function (n) {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.type = kind === 'warn' ? 'triangle' : 'sine';
        o.frequency.value = n[0];
        const t0 = audioCtx.currentTime + n[1];
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.3 * vol), t0 + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + n[2]);
        o.connect(g); g.connect(audioCtx.destination);
        o.start(t0); o.stop(t0 + n[2] + 0.03);
      });
    } catch (e) { /* ohne Ton weiter */ }
  }

  /* ---------- Hinweise und Dialoge ---------- */
  let toastTimer = null;
  function warnToast(msg) { toast(msg); tone('warn'); }
  function toast(msg, actLabel, act, ms) {
    const t = $('#toast');
    t.innerHTML = '<span>' + esc(msg) + '</span>' + (actLabel ? '<button id="toastAct">' + esc(actLabel) + '</button>' : '');
    t.hidden = false;
    if (act) $('#toastAct').onclick = act;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, ms || (actLabel ? 7000 : 4500));
  }
  function hideToast() { $('#toast').hidden = true; }

  function openDlg(html, onReady, sound) {
    const d = $('#dlg');
    d.innerHTML = '<form method="dialog" class="dlg">' + html + '</form>';
    d.firstChild.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'BUTTON') return;
      e.preventDefault();
      const b = d.querySelector('.row .btn.primary'); if (b && !b.disabled) b.click();
    });
    d.showModal();
    tone(sound);
    if (onReady) onReady(d);
  }
  function closeDlg() { const d = $('#dlg'); if (d.open) d.close(); }

  function confirmDlg(title, textHtml, okLabel, onOk, sound) {
    openDlg('<h2' + (sound === 'warn' ? ' class="warnh"' : '') + '>' + esc(title) + '</h2><p>' + textHtml + '</p><div class="row"><button class="btn" value="cancel">Abbrechen</button><button class="btn primary" id="okBtn" value="ok">' + esc(okLabel) + '</button></div>',
      function (d) { $('#okBtn', d).onclick = function (e) { e.preventDefault(); closeDlg(); onOk(); }; }, sound || 'info');
  }

  function newClassDlg() {
    const opts = PASSES.map(function (p) {
      return '<option value="' + p.id + '"' + (p.id === (S.passId || lsGet('kpal.lastPass', '')) ? ' selected' : '') + '>' + esc(p.label) + ' (' + esc(p.code) + ')</option>';
    }).join('');
    openDlg('<h2>Neue Klasse anlegen</h2><p>Für jede Klasse gibt es eine eigene Klassendatei. Sie begleitet die Klasse vom Kindergarten bis zur Sekundarschule.</p>' +
      '<label for="nk-name">Name der Klasse</label><input id="nk-name" required maxlength="40" placeholder="z. B. 3b oder Kindergarten Sonnenblume">' +
      '<label for="nk-jahr">Schuljahr</label><input id="nk-jahr" value="' + esc(schoolYear()) + '" maxlength="20">' +
      '<label for="nk-pass">Mit welchem Pass arbeitet die Klasse?</label><select id="nk-pass">' + opts + '</select>' +
      '<label for="nk-kids">Kinder (freiwillig)</label><textarea id="nk-kids" rows="4" placeholder="Ein Name pro Zeile. Danach setzt du ein Passwort, weil die Namen verschlüsselt werden."></textarea>' +
      '<div class="err" id="nk-err" hidden></div>' +
      '<div class="row"><button class="btn" value="cancel">Abbrechen</button><button class="btn primary" id="nk-ok">Klasse anlegen</button></div>',
      function (d) {
        $('#nk-name', d).focus();
        $('#nk-ok', d).onclick = async function (e) {
          e.preventDefault();
          const name = $('#nk-name', d).value.trim();
          if (!name) { const er = $('#nk-err', d); er.textContent = 'Gib der Klasse einen Namen.'; er.hidden = false; return; }
          const pass = $('#nk-pass', d).value;
          const names = $('#nk-kids', d).value.split(/\r?\n|;/).filter(function (n) { return n.trim(); });
          S.data = K.newClass({ name: name, schuljahr: $('#nk-jahr', d).value, activePass: pass }, nowIso());
          resetView(); S.locked = null; setKeys(null);
          S.handle = null; S.file = 'local'; S.fileName = ''; S.fileSaved = null; S.fileMod = 0;
          saveLocal();
          closeDlg();
          if (S.view === 'klasse') showKlasse(); else showPass(pass);
          if (names.length) {
            if (await ensureEncrypted(names)) {
              S.data = K.addKinder(S.data, names, nowIso()).data;
              persist(); refreshAll();
            } else warnToast('Ohne Passwort wurden keine Kinder gespeichert. Du kannst sie später eintragen.');
          }
          saveFileDlg();
        };
      });
  }

  /* Gleich nach dem Anlegen: wohin mit der Klasse? */
  function saveFileDlg() {
    if (!HAS_FS) {
      /* ohne direktes Speichern: nicht aufhalten, aber gleich die erste Kopie anbieten */
      toast('Klasse angelegt. Sie liegt erst in diesem Browser. Lade eine erste Kopie herunter, zum Beispiel ins OneDrive.', 'Kopie herunterladen', function () { hideToast(); exportClassCopy(); }, 12000);
      return;
    }
    openDlg('<h2>Wo soll die Klassendatei liegen?</h2><p>Speichere sie am besten im OneDrive oder in einem Teams-Ordner. ' +
      'KPAL speichert danach jede Änderung automatisch in diese Datei. Arbeitet ihr zu zweit an der Klasse, legt die Datei in einen gemeinsamen Ordner.</p>' +
      '<div class="row"><button class="btn" value="cancel">Später</button><button class="btn primary" id="sf-ok">Klassendatei speichern …</button></div>',
      function (d) { $('#sf-ok', d).onclick = async function (e) { e.preventDefault(); closeDlg(); await pickSaveFile(); }; }, 'info');
  }

  /* ---------- Einstellungen: Darstellung ---------- */
  const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function applyTheme() {
    const t = lsGet('kpal.theme', 'light');
    const c = lsGet('kpal.contrast', 'normal');
    const dark = t === 'dark' || (t === 'auto' && darkQuery && darkQuery.matches);
    document.documentElement.setAttribute('data-mode', dark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-contrast', c);
  }
  if (darkQuery && darkQuery.addEventListener) darkQuery.addEventListener('change', applyTheme);

  function settingsDlg(tab) {
    const t = lsGet('kpal.theme', 'light');
    const c = lsGet('kpal.contrast', 'normal');
    const snd = lsGet('kpal.sound', true);
    const vol = lsGet('kpal.volume', 60);
    const cur = tab === 'toene' || tab === 'ki' || tab === 'sperre' ? tab : 'darstellung';
    const al = autolockMin();
    function opt(name, value, label, hint, checked, type) {
      return '<label class="opt"><input type="' + (type || 'radio') + '" name="' + name + '" value="' + value + '"' + (checked ? ' checked' : '') + '>' +
        '<span>' + esc(label) + (hint ? '<small>' + esc(hint) + '</small>' : '') + '</span></label>';
    }
    function tabBtn(id, label) {
      return '<button type="button" class="tabb" role="tab" id="tab-' + id + '" aria-controls="pan-' + id + '" aria-selected="' + (cur === id) + '"' + (cur === id ? '' : ' tabindex="-1"') + '>' + label + '</button>';
    }
    openDlg('<h2>App-Einstellungen</h2><p class="small">Die Einstellungen gelten für diesen Browser.</p>' +
      '<div class="tabs" role="tablist" aria-label="App-Einstellungen">' + tabBtn('darstellung', 'Darstellung') + tabBtn('toene', 'Töne') + tabBtn('sperre', 'Sperre') + tabBtn('ki', 'KI') + '</div>' +
      '<div class="tabpan" role="tabpanel" id="pan-darstellung" aria-labelledby="tab-darstellung"' + (cur === 'darstellung' ? '' : ' hidden') + '>' +
      '<fieldset><legend>Farben</legend>' +
      opt('theme', 'light', 'Hell', '', t === 'light') +
      opt('theme', 'dark', 'Dunkel', 'Heller Text auf dunklem Grund, angenehm bei wenig Licht.', t === 'dark') +
      opt('theme', 'auto', 'Wie das Betriebssystem', 'Hell oder dunkel, je nach Einstellung des Computers.', t === 'auto') +
      '<hr class="sep">' +
      opt('contrast', 'high', 'Hoher Kontrast', 'Kräftige Farben, schwarze Linien und dickere Rahmen. Hilft, wenn man schlecht sieht.', c === 'high', 'checkbox') +
      '</fieldset></div>' +
      '<div class="tabpan" role="tabpanel" id="pan-toene" aria-labelledby="tab-toene"' + (cur === 'toene' ? '' : ' hidden') + '>' +
      '<fieldset><legend>Töne</legend>' +
      opt('sound', 'on', 'Töne abspielen', 'Ein kurzer Ton, wenn ein Fenster mit einer Warnung oder einer Rückfrage erscheint.', snd, 'checkbox') +
      '<label for="vol" class="vlab">Lautstärke</label><input type="range" id="vol" min="10" max="100" step="10" value="' + esc(vol) + '"' + (snd ? '' : ' disabled') + '>' +
      '<div class="row" style="justify-content:flex-start;margin-top:10px"><button type="button" class="btn small" id="tWarn">Warnton anhören</button>' +
      '<button type="button" class="btn small" id="tInfo">Hinweiston anhören</button></div>' +
      '</fieldset></div>' +
      '<div class="tabpan" role="tabpanel" id="pan-sperre" aria-labelledby="tab-sperre"' + (cur === 'sperre' ? '' : ' hidden') + '>' +
      '<fieldset><legend>Automatisch sperren</legend><p class="small">Eine verschlüsselte Klasse sperrt sich, wenn so lange niemand klickt, tippt oder scrollt. Zum Weiterarbeiten braucht es dann das Passwort.</p>' +
      AUTOLOCK.map(function (m) { return opt('autolock', String(m), 'nach ' + m + ' Minuten', m === 15 ? 'Standard' : '', al === m); }).join('') +
      '</fieldset></div>' +
      '<div class="tabpan" role="tabpanel" id="pan-ki" aria-labelledby="tab-ki"' + (cur === 'ki' ? '' : ' hidden') + '>' +
      (KI_URL
        ? '<fieldset><legend>Schulcode für die KI</legend><p class="kistate" id="kiState">' + kiCodeWhere() + '</p>' +
          '<div class="row" style="justify-content:flex-start;margin-top:4px"><button type="button" class="btn small" id="kcSet">' + (S.kiCode ? 'Anderen Schulcode eingeben' : 'Schulcode eingeben') + '</button>' +
          (S.kiCode ? '<button type="button" class="btn small" id="kcDel">Schulcode entfernen</button>' : '') + '</div>' + einrichtungHtml() + '</fieldset>' +
          (lsGet('kpal.kiModell', null) ? '<p class="small">Zuletzt hat das Modell «' + esc(lsGet('kpal.kiModell', '')) + '» geantwortet.</p>' : '') +
          '<p class="small">Die KI-Hilfe läuft über den KI-Zugang der Schule (Cloudflare) bei 1min.ai mit dem Modell Claude Sonnet. Höchstens 2 Fragen pro Minute. ' +
          'Namen von Kindern gehen nie an die KI.</p>'
        : '<p>In dieser Version ist die direkte Verbindung zur KI nicht eingerichtet. Nimm in der KI-Hilfe «Auftrag als Datei» oder «Auftrag kopieren».</p>') +
      '</div>' +
      '<div class="row"><button class="btn primary" value="ok">Fertig</button></div>',
      function (d) {
        d.querySelectorAll('input[name="theme"]').forEach(function (r) {
          r.addEventListener('change', function () { lsSet('kpal.theme', r.value); applyTheme(); });
        });
        $('input[name="contrast"]', d).addEventListener('change', function (e) {
          lsSet('kpal.contrast', e.target.checked ? 'high' : 'normal'); applyTheme();
        });
        d.querySelectorAll('input[name="autolock"]').forEach(function (r) {
          r.addEventListener('change', function () { lsSet('kpal.autolock', Number(r.value)); toast('Automatisch sperren nach ' + r.value + ' Minuten.'); });
        });
        $('input[name="sound"]', d).addEventListener('change', function (e) {
          lsSet('kpal.sound', e.target.checked); $('#vol', d).disabled = !e.target.checked;
        });
        $('#vol', d).addEventListener('change', function (e) { lsSet('kpal.volume', Number(e.target.value)); tone('info', true); });
        $('#tWarn', d).onclick = function (e) { e.preventDefault(); tone('warn', true); };
        const kcSet = $('#kcSet', d), kcDel = $('#kcDel', d);
        if (kcSet) kcSet.onclick = function (e) { e.preventDefault(); closeDlg(); kiCodeDlg().then(function () { settingsDlg('ki'); }); };
        if (kcDel) kcDel.onclick = function (e) {
          e.preventDefault();
          setKiCode(null);
          if (S.kiOpen) renderKILog();
          settingsDlg('ki');
          toast('Schulcode entfernt. Beim nächsten Senden fragt KPAL wieder danach.');
        };
        $('#tInfo', d).onclick = function (e) { e.preventDefault(); tone('info', true); };
        const tabs = Array.prototype.slice.call(d.querySelectorAll('.tabb'));
        function select(btn) {
          tabs.forEach(function (b) {
            const on = b === btn;
            b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
            $('#' + b.getAttribute('aria-controls'), d).hidden = !on;
          });
          btn.focus();
        }
        tabs.forEach(function (b, i) {
          b.addEventListener('click', function (e) { e.preventDefault(); select(b); });
          b.addEventListener('keydown', function (e) {
            if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); select(tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length]); }
          });
        });
      });
  }

  /* ---------- KI-Hilfe ---------- */
  function scopePasses() {
    const all = $('#kiAll') && $('#kiAll').checked;
    if (all || S.view !== 'pass' || !S.passId) return PASSES;
    return [passById(S.passId)];
  }

  const KI_BEISPIELE = [
    'Wir haben mit dem Tablet Fotos gemacht und ein E-Book gestaltet.',
    'Die Kinder haben im Internet Informationen zu einem Tier gesucht.',
    'Wir haben eine Präsentation erstellt und der Klasse gezeigt.',
    'Wir haben besprochen, welche Bilder man von anderen teilen darf.'
  ];

  function renderKI() {
    const panel = $('#kipanel');
    panel.innerHTML =
      '<div class="ki-head">' + WAND + '<h2>KI-Hilfe zum KITS-Pass</h2><button class="linkbtn ki-new" id="kiNew" hidden>Neues Gespräch</button><div class="ki-credit" id="kiCredit" hidden></div><button class="iconbtn" id="kiClose" aria-label="KI-Hilfe schliessen">' + CLOSE + '</button></div>' +
      '<div class="ki-log" id="kiLog" aria-live="polite"></div>' +
      '<div class="ki-foot">' +
      '<label class="sr" for="kiText">Woran habt ihr gearbeitet?</label>' +
      '<textarea id="kiText" rows="2" placeholder="Woran habt ihr gearbeitet? Zum Beispiel: Wir haben Gegenstände nach Farbe, Form und Grösse sortiert."></textarea>' +
      '<p class="ki-note">Keine Namen von Kindern oder anderen Personen, keine Orte.</p>' +
      '<label class="ki-check"><input type="checkbox" id="kiAll"><span>Auch in den anderen Stufenpässen suchen <small>(andere Zyklen, vom Kindergarten bis zur Sekundarschule)</small></span></label>' +
      '<div class="ki-actions"><button class="btn small primary" id="kiSend">An die KI senden</button></div>' +
      '<details class="ki-ohne" id="kiOhne"><summary>Ohne Schulcode: mit einer eigenen KI</summary>' +
      '<p class="small">Gib den Auftrag einer anderen KI, zum Beispiel wenn kein Guthaben mehr da ist, und füge ihre Antwort hier ein.</p>' +
      '<div class="ki-actions"><button class="btn small" id="kiMd">Auftrag als Datei</button><button class="btn small" id="kiCopy">Auftrag kopieren</button></div>' +
      '<label for="kiAnswer" class="small">Antwort der KI einfügen</label>' +
      '<textarea id="kiAnswer" rows="3" placeholder="Die ganze Antwort der KI hier einfügen. Sie beginnt mit KPAL-ANTWORT."></textarea>' +
      '<button class="btn small" id="kiParse">Vorschläge anzeigen</button></details>' +
      '</div>';
    renderKILog();
    renderCredit();
    kiTick();
  }

  function sugCard(x) {
    const info = ITEMS[x.id];
    const it = info.item;
    const otherPass = S.view !== 'pass' || info.pass.id !== S.passId;
    const s = S.data ? K.getStatus(S.data, x.id) : 0;
    const st = S.sugState[x.id];
    void s;
    let actions;
    if (st === 'applied') actions = '<p class="sc-state">Ganze Klasse: ' + WORD[K.getStatus(S.data, x.id)] + '. <button class="linkbtn" data-kids-open="' + x.id + '">Einzelne Kinder eintragen</button></p>';
    else if (st === 'dismissed') actions = '<p class="sc-state">Passt nicht, verworfen.</p>';
    else actions = '<div class="sc-act">' +
      (S.data ? '<button class="btn small sbtn s1" data-sug-set="' + x.id + '" data-s="1">' + ICON[1] + 'Klasse: bearbeitet</button><button class="btn small sbtn s2" data-sug-set="' + x.id + '" data-s="2">' + ICON[2] + 'Klasse: gefestigt</button>' +
        '<button class="btn small" data-kids-open="' + x.id + '" title="Für einzelne Kinder eintragen">' + PERSON + ' Kinder</button>' : '') +
      '<button class="btn small" data-sug-show="' + x.id + '">Zeigen</button><button class="btn small" data-sug-no="' + x.id + '">Passt nicht</button></div>' +
      (S.data && s > 0 ? '<p class="sc-state">Ganze Klasse bisher: ' + WORD[s] + '.</p>' : '');
    return '<div class="sugcard"><span class="nr">' + esc(it.nr) + '</span>' + (otherPass ? '<span class="sc-pass">' + esc(info.pass.label) + '</span>' : '') +
      '<p class="sc-text">' + esc(it.text) + '</p>' + (x.reason ? '<p class="sc-why">' + esc(x.reason) + '</p>' : '') + actions + '</div>';
  }

  function renderKILog() {
    const log = $('#kiLog');
    if (!log) return;
    const scope = S.view === 'pass' && S.passId ? '«' + esc(passById(S.passId).label) + '»' : 'allen Pässen';
    let h = '<p class="ki-intro">Beschreibe, was ihr gemacht habt, oder stelle eine Frage zum KITS-Pass. Die KI sucht passende Kompetenzen in ' + scope +
      '. Nennst du ein Programm, schlägt sie kurz nach, wofür es benutzt wird, und fragt nach, wenn etwas unklar ist. Markieren tust du selbst.' + (S.data ? '' : ' Um zu markieren, lege zuerst eine Klasse an.') +
      (KI_URL && !S.kiCode ? ' Beim ersten Senden fragt KPAL nach dem Schulcode für die KI.' : '') + '</p>';
    if (!S.chat.length) {
      h += '<div class="ki-bsp"><p class="small">Zum Beispiel:</p>' + KI_BEISPIELE.map(function (b) {
        return '<button type="button" class="bsp" data-bsp="' + esc(b) + '">' + esc(b) + '</button>';
      }).join('') + '</div>';
    }
    S.chat.forEach(function (m) {
      if (m.role === 'du') h += '<div class="msg du"><span class="who">Du</span>' + esc(m.text) + '</div>';
      else if (m.role === 'info') h += '<div class="msg info">' + m.html + '</div>';
      else if (m.role === 'wait') h += '<div class="msg wait" role="status"><span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>Die KI recherchiert und sucht passende Kompetenzen … <span class="secs" id="kiSecs"></span></div>';
      else {
        h += '<div class="msg ki"><span class="who">KI</span>';
        if (m.recherche && m.recherche.length) {
          h += '<details class="rech"><summary>Kurz nachgeschlagen: ' + esc(m.recherche.map(function (r) { return r.name; }).join(', ')) + '</summary><ul>' +
            m.recherche.map(function (r) { return '<li><b>' + esc(r.name) + ':</b> ' + esc(r.text === 'NICHTS GEFUNDEN' ? 'nichts Verlässliches gefunden' : r.text) + '</li>'; }).join('') + '</ul></details>';
        }
        if (m.hinweis) h += '<p>' + esc(m.hinweis) + '</p>';
        if (m.items.length) h += '<p>' + m.items.length + (m.items.length === 1 ? ' Kompetenz passt' : ' Kompetenzen passen') + ':</p>' + m.items.map(sugCard).join('');
        else if (!m.frage) h += '<p>Keine Kompetenz passt.</p>';
        if (m.frage) h += '<p class="kfrage"><b>Rückfrage:</b> ' + esc(m.frage) + '</p>';
        h += '</div>';
      }
    });
    const prevTop = log.scrollTop;
    const lastMsg = S.chat[S.chat.length - 1] || null;
    const isNew = S.chat.length !== S.kiShown || lastMsg !== S.kiLast;
    S.kiShown = S.chat.length; S.kiLast = lastMsg;
    log.innerHTML = h;
    const nb = $('#kiNew'); if (nb) nb.hidden = !S.chat.some(function (m) { return m.role === 'du' || m.role === 'ki'; });
    if (!isNew) { log.scrollTop = prevTop; return; } /* nur neu zeichnen, Stelle behalten (zum Beispiel nach «Klasse: bearbeitet») */
    /* neue Antwort der KI: an ihren Anfang springen, damit die Vorschläge zu sehen sind */
    const last = S.chat[S.chat.length - 1];
    const kis = log.querySelectorAll('.msg.ki');
    if (last && last.role === 'ki' && kis.length) log.scrollTop = Math.max(0, kis[kis.length - 1].offsetTop - 8);
    else log.scrollTop = log.scrollHeight;
  }

  function toggleKI(open) {
    S.kiOpen = open === undefined ? !S.kiOpen : open;
    const panel = $('#kipanel');
    if (S.kiOpen && !panel.innerHTML) renderKI();
    panel.hidden = !S.kiOpen;
    document.body.classList.toggle('ki-open', S.kiOpen);
    measureSticky();
    $('#fab').setAttribute('aria-expanded', String(S.kiOpen));
    $('#fab').setAttribute('aria-label', S.kiOpen ? 'KI-Hilfe schliessen' : 'KI-Hilfe zum KITS-Pass öffnen');
    if (S.kiOpen) { renderKILog(); renderCredit(); kiTick(); $('#kiText').focus(); }
  }

  function kiText() {
    const t = ($('#kiText').value || '').trim();
    if (!t) { toast('Beschreibe zuerst, woran ihr gearbeitet habt.'); $('#kiText').focus(); return null; }
    return t;
  }

  /* Namen der Kinder dürfen nie an eine KI gehen, auch nicht aus dem bisherigen Gespräch */
  function blockNames(text) {
    const found = S.data ? K.namesInText(text, S.data.kinder) : [];
    if (!found.length) {
      const alt = S.data ? K.namesInText(verlauf().map(function (m) { return m.text; }).join('\n'), S.data.kinder) : [];
      if (!alt.length) return false;
      openDlg('<h2 class="warnh">Im bisherigen Gespräch steht ein Name aus der Klasse</h2>' +
        '<p>Gefunden: ' + alt.map(function (n) { return '«' + esc(n) + '»'; }).join(', ') + '. Das Gespräch geht jedes Mal mit an die KI. Beginne darum ein neues Gespräch.</p>' +
        '<div class="row"><button class="btn" value="cancel">Abbrechen</button><button class="btn primary" id="bnNew">Neues Gespräch beginnen</button></div>',
        function (d) { $('#bnNew', d).onclick = function (e) { e.preventDefault(); closeDlg(); newChat(); }; }, 'warn');
      return true;
    }
    openDlg('<h2 class="warnh">Im Text steht ein Name aus der Klasse</h2>' +
      '<p>Gefunden: ' + found.map(function (n) { return '«' + esc(n) + '»'; }).join(', ') + '. Namen von Kindern gehen nie an eine KI, auch nicht in den Auftrag. ' +
      'Schreibe stattdessen zum Beispiel «ein Kind», «eine Gruppe» oder «die Klasse».</p>' +
      '<p class="small">Ist das Wort hier kein Name, schreibe es bitte anders.</p>' +
      '<div class="row"><button class="btn primary" value="cancel">Text ändern</button></div>', null, 'warn');
    return true;
  }

  function privacyDlg(kind, text, onOk) {
    if (blockNames(text)) return;
    const send = kind === 'send';
    openDlg('<h2 class="warnh">' + (send ? 'Bevor du an die KI sendest' : 'Bevor du den Auftrag weitergibst') + '</h2>' +
      '<p>' + (send ? 'Dein Text geht zusammen mit dem bisherigen Gespräch über den KI-Zugang der Schule (Cloudflare) an eine KI (1min.ai, Modell Claude) und wird dort gespeichert. ' +
          'Nennst du ein Programm, sucht die KI kurz im Internet, wofür es benutzt wird.'
        : 'Der Auftrag enthält deinen Text. Wenn du ihn bei einer KI hochlädst oder einfügst, wird er dort verarbeitet und meist auch gespeichert.') +
      ' Achte darauf, dass keine Personendaten darin stehen: keine Namen von Kindern oder anderen Personen, keine Orte, nichts, was auf eine bestimmte Person schliessen lässt.</p>' +
      '<blockquote>' + esc(text) + '</blockquote>' +
      '<div class="row"><button class="btn" value="cancel">Text ändern</button><button class="btn primary" id="pvOk">' +
      (send ? 'Senden' : kind === 'file' ? 'Datei erstellen' : 'Kopieren') + '</button></div>',
      function (d) { $('#pvOk', d).onclick = function (e) { e.preventDefault(); closeDlg(); onOk(); }; }, 'warn');
  }

  /* Bisheriges Gespräch für die KI: eigene Nachrichten und kurze Zusammenfassungen der Antworten */
  const SUGWORD = { applied: 'übernommen', dismissed: 'passt nicht' };
  function verlauf() {
    const out = [];
    S.chat.forEach(function (m) {
      if (m.role === 'du') out.push({ rolle: 'Lehrperson', text: m.text });
      else if (m.role === 'ki') {
        const t = [];
        if (m.items.length) t.push('Vorgeschlagen: ' + m.items.map(function (x) { return x.id + (SUGWORD[S.sugState[x.id]] ? ' (' + SUGWORD[S.sugState[x.id]] + ')' : ''); }).join(', ') + '.');
        else if (!m.frage) t.push('Keine Kompetenz passt.');
        if (m.hinweis) t.push('Hinweis: ' + m.hinweis);
        if (m.frage) t.push('Rückfrage: ' + m.frage);
        out.push({ rolle: 'KI', text: t.join(' ') });
      }
    });
    return out;
  }

  function newChat() {
    S.chat = []; S.kiRecherche = [];
    const ta = $('#kiText'); if (ta) { ta.placeholder = ta.dataset.ph || ta.placeholder; ta.focus(); }
    renderKILog();
    toast('Neues Gespräch. Die KI kennt das bisherige Gespräch nicht mehr.');
  }

  function auftrag(text) {
    const passes = scopePasses(), v = verlauf();
    return Object.assign(KI.buildAuftrag({ passes: passes, text: text, verlauf: v, recherche: S.kiRecherche, datum: fmtDate(nowIso()) }),
      { paesse: passes.map(function (p) { return p.id; }), verlauf: v.slice(-12) });
  }

  /* ---------- Direkte Verbindung zur KI der Schule ---------- */
  function geraetId() {
    let g = lsGet('kpal.geraet', null);
    if (typeof g !== 'string' || !/^[a-f0-9]{24}$/.test(g)) {
      const b = window.crypto.getRandomValues(new Uint8Array(12));
      g = Array.prototype.map.call(b, function (x) { return x.toString(16).padStart(2, '0'); }).join('');
      lsSet('kpal.geraet', g);
    }
    return g;
  }

  async function kiPost(path, body, ms) {
    const ctrl = new AbortController();
    const timer = setTimeout(function () { ctrl.abort(); }, ms || 20000);
    try {
      const res = await fetch(KI_URL + path, {
        method: 'POST', mode: 'cors', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal
      });
      let data = {};
      try { data = await res.json(); } catch (e) { data = {}; }
      return { status: res.status, ok: res.ok, data: data || {} };
    } catch (e) {
      return { status: 0, ok: false, data: { fehler: e && e.name === 'AbortError' ? 'zeit' : 'netz' } };
    } finally { clearTimeout(timer); }
  }

  function setKiCode(code) {
    S.kiCode = code || null;
    if (S.data && S.key) persist();
  }

  function kiCodeWhere() {
    if (!S.kiCode) return 'Noch nicht eingegeben.';
    if (S.data && S.key) return 'Eingegeben. KPAL merkt ihn verschlüsselt in der Klassendatei «' + esc(S.data.klasse.name) + '».';
    return 'Eingegeben. KPAL merkt ihn, bis du die App schliesst. Dauerhaft merkt es ihn, sobald die Klasse mit einem Passwort geschützt ist.';
  }

  /* Was der KI-Zugang über seine Einrichtung meldet (nur mit Schulcode, ohne Geheimnisse) */
  function merkeEinrichtung(data) {
    const e = data && data.einrichtung;
    if (!e || typeof e !== 'object') { lsSet('kpal.kiEinrichtung', { alt: true, t: nowIso() }); return; }
    lsSet('kpal.kiEinrichtung', {
      version: String(e.version || '').slice(0, 20), begrenzung: e.begrenzung === 'cloudflare' ? 'cloudflare' : 'einfach',
      schulcodeKurz: !!e.schulcodeKurz, recherche: e.recherche === 'aus' ? 'aus' : 'an', t: nowIso()
    });
  }
  function einrichtungHtml() {
    const e = lsGet('kpal.kiEinrichtung', null);
    if (!e) return '';
    if (e.alt) return '<p class="small warnline">Der KI-Zugang der Schule hat noch eine ältere Version. Die KITS-Verantwortung sollte ihn aktualisieren (Anleitung in worker/README.md).</p>';
    const h = ['<dl class="encdl"><dt>KI-Zugang</dt><dd>Version ' + esc(e.version) + ', geprüft am ' + esc(fmtDate(e.t)) + '</dd>',
      '<dt>Begrenzung</dt><dd>' + (e.begrenzung === 'cloudflare' ? 'durch Cloudflare' : 'einfach (pro Server von Cloudflare)') + '</dd>',
      '<dt>Schulcode</dt><dd>' + (e.schulcodeKurz ? '<b>zu kurz</b>' : 'lang genug') + '</dd>',
      '<dt>Recherche zu Programmen</dt><dd>' + (e.recherche === 'aus' ? 'aus' : 'an') + '</dd></dl>'];
    if (e.begrenzung !== 'cloudflare' || e.schulcodeKurz) {
      h.push('<p class="small warnline">Für die KITS-Verantwortung: ' +
        (e.schulcodeKurz ? 'Einen neuen Schulcode mit mindestens 20 zufälligen Zeichen setzen. ' : '') +
        (e.begrenzung !== 'cloudflare' ? 'Den KI-Zugang mit GitHub veröffentlichen, damit Cloudflare die Anfragen begrenzt. ' : '') +
        'Die Anleitung steht in worker/README.md.</p>');
    }
    return h.join('');
  }

  /* Fragt nach dem Schulcode und prüft ihn beim KI-Zugang der Schule. */
  function kiCodeDlg() {
    return new Promise(function (resolve) {
      let done = false;
      const merkt = !!(S.data && S.key);
      openDlg('<h2>Schulcode für die KI</h2>' +
        '<p>Die KI der Schule lässt sich nur mit dem Schulcode benutzen. Du bekommst ihn von der KITS-Verantwortung deines Schulhauses. Gib ihn nicht ausserhalb der Schule weiter.</p>' +
        '<label for="kc-code">Schulcode</label><input type="password" id="kc-code" autocomplete="off" spellcheck="false" maxlength="200">' +
        '<p class="small">' + (merkt ? 'KPAL merkt sich den Code verschlüsselt in der Klassendatei «' + esc(S.data.klasse.name) + '». Du gibst ihn nur einmal ein.'
          : 'KPAL merkt sich den Code, bis du die App schliesst. Dauerhaft merkt es ihn verschlüsselt in der Klassendatei, sobald die Klasse mit einem Passwort geschützt ist (Klasse verwalten > Verschlüsselung).') + '</p>' +
        '<div class="err" id="kc-err" hidden></div>' +
        '<div class="row"><button class="btn" value="cancel">Abbrechen</button><button class="btn primary" id="kc-ok">Prüfen</button></div>',
        function (d) {
          const inp = $('#kc-code', d), err = $('#kc-err', d), btn = $('#kc-ok', d);
          inp.focus();
          d.addEventListener('close', function onClose() {
            if (d.open) return;
            d.removeEventListener('close', onClose);
            if (!done) { done = true; resolve(false); }
          });
          function fail(msg) { err.textContent = msg; err.hidden = false; btn.disabled = false; btn.textContent = 'Prüfen'; inp.select(); tone('warn'); }
          btn.onclick = async function (e) {
            e.preventDefault();
            const code = inp.value.trim();
            if (!code) { inp.focus(); return; }
            btn.disabled = true; btn.textContent = 'Prüfe …';
            const r = await kiPost('/pruefen', { code: code }, 20000);
            if (r.ok) { merkeEinrichtung(r.data); done = true; setKiCode(code); closeDlg(); toast('Schulcode stimmt. Die KI ist bereit.'); resolve(true); return; }
            const f = r.data.fehler;
            if (r.status === 401) fail('Dieser Schulcode stimmt nicht.');
            else if (f === 'zu-viele-versuche') fail('Zu viele falsche Versuche. Warte ' + Math.ceil((r.data.warten || 600) / 60) + ' Minuten und versuche es dann nochmals.');
            else if (f === 'einrichtung') fail('Der KI-Zugang der Schule ist noch nicht fertig eingerichtet. Melde das der KITS-Verantwortung.');
            else fail('Der KI-Zugang der Schule antwortet nicht. Prüfe die Internetverbindung. Klappt es weiterhin nicht, melde es der KITS-Verantwortung.');
          };
        }, 'info');
    });
  }

  /* Abklingzeit: höchstens 2 Fragen pro Minute */
  const KI_PRO_MINUTE = 2;
  function kiTimes() {
    const now = Date.now();
    const t = (lsGet('kpal.kiZeiten', []) || []).filter(function (x) { return typeof x === 'number' && x > now - 60000 && x <= now + 1000; });
    return t;
  }
  function kiWait() {
    const now = Date.now();
    let ms = Math.max(0, S.kiUntil - now);
    const t = kiTimes();
    if (t.length >= KI_PRO_MINUTE) ms = Math.max(ms, t[t.length - KI_PRO_MINUTE] + 60000 - now);
    return Math.ceil(ms / 1000);
  }
  function kiStamp() { const t = kiTimes(); t.push(Date.now()); lsSet('kpal.kiZeiten', t); }
  function kiUnstamp() { const t = kiTimes(); t.pop(); lsSet('kpal.kiZeiten', t); }

  function kiTick() {
    clearTimeout(S.kiTimer);
    const b = $('#kiSend');
    if (!b) return;
    const w = KI_URL ? kiWait() : 0;
    if (S.kiBusy) { b.disabled = true; b.textContent = 'KI arbeitet …'; }
    else if (w > 0) { b.disabled = true; b.textContent = 'Wieder möglich in ' + w + ' s'; }
    else { b.disabled = false; b.textContent = 'An die KI senden'; }
    const secs = $('#kiSecs');
    if (secs && S.kiBusy && S.kiStart) secs.textContent = Math.floor((Date.now() - S.kiStart) / 1000) + ' s';
    if ((S.kiBusy || w > 0) && S.kiOpen) S.kiTimer = setTimeout(kiTick, 1000);
  }

  function renderCredit() {
    const el = $('#kiCredit');
    if (!el) return;
    const c = lsGet('kpal.kiGuthaben', null);
    if (!KI_URL || !c || typeof c.limit !== 'number' || typeof c.used !== 'number' || c.limit <= 0 || c.limit >= 2e9) { el.hidden = true; return; }
    const rest = Math.max(0, c.limit - c.used);
    const pct = Math.round(rest / c.limit * 100);
    el.hidden = false;
    el.className = 'ki-credit' + (pct < 15 ? ' low' : '');
    el.innerHTML = '<span>Guthaben</span><span class="kc-bar" role="img" aria-label="' + pct + ' Prozent übrig"><i style="width:' + pct + '%"></i></span><span>' + pct + ' %</span>';
    el.title = 'Guthaben der Schule bei 1min.ai: noch ' + rest.toLocaleString('de-CH') + ' von ' + c.limit.toLocaleString('de-CH') + ' Credits, Stand ' + fmtDate(c.t) + ' ' + fmtTime(new Date(c.t));
  }

  function kiSend() {
    const text = kiText(); if (!text) return;
    if (!KI_URL) {
      privacyDlg('send', text, function () {
        S.chat.push({ role: 'du', text: text });
        S.chat.push({ role: 'info', html: 'Die direkte Verbindung zur KI ist in dieser Version nicht eingerichtet. Erstelle den Auftrag als Datei oder kopiere ihn, ' +
          'gib ihn einer KI deiner Wahl und füge ihre Antwort unten unter «Ohne Schulcode: mit einer eigenen KI» ein.' });
        $('#kiOhne').open = true;
        renderKILog();
      });
      return;
    }
    if (S.kiBusy) return;
    const w = kiWait();
    if (w > 0) { toast('Höchstens 2 Fragen pro Minute. In ' + w + ' Sekunden geht es wieder.'); kiTick(); return; }
    privacyDlg('send', text, async function () {
      if (!S.kiCode && !(await kiCodeDlg())) return;
      kiAsk(text);
    });
  }

  async function kiAsk(text) {
    if (S.kiBusy) return;
    const a = auftrag(text);
    S.chat.push({ role: 'du', text: text });
    const wait = { role: 'wait' };
    S.chat.push(wait);
    S.kiBusy = true; S.kiStart = Date.now();
    kiStamp();
    renderKILog(); kiTick();
    /* Der KI-Zugang baut den Auftrag selbst: nur Pässe, Nachricht und Gespräch schicken */
    let r = await kiPost('/frage', { code: S.kiCode, geraet: geraetId(), paesse: a.paesse, nachricht: text, verlauf: a.verlauf, recherche: S.kiRecherche }, 180000);
    if (r.status === 400 && r.data.fehler === 'format' && !r.data.kpal) {
      /* älterer KI-Zugang (vor Version 2026-12-19): nimmt nur den ganzen Auftrag */
      lsSet('kpal.kiEinrichtung', { alt: true, t: nowIso() });
      r = await kiPost('/frage', { code: S.kiCode, geraet: geraetId(), system: a.system, user: a.user, nachricht: text, recherche: S.kiRecherche }, 180000);
    }
    S.kiBusy = false; S.kiStart = 0;
    S.chat.splice(S.chat.indexOf(wait), 1);
    if (r.ok && typeof r.data.text === 'string') {
      if (r.data.credits && typeof r.data.credits.limit === 'number') lsSet('kpal.kiGuthaben', { limit: r.data.credits.limit, used: r.data.credits.used, t: nowIso() });
      if (typeof r.data.modell === 'string') lsSet('kpal.kiModell', r.data.modell.slice(0, 80));
      const ta = $('#kiText'); if (ta && ta.value.trim() === text) ta.value = '';
      const neu = Array.isArray(r.data.recherche) ? r.data.recherche.filter(function (x) { return x && typeof x.name === 'string' && typeof x.text === 'string'; }).slice(0, 3) : [];
      neu.forEach(function (x) {
        S.kiRecherche = S.kiRecherche.filter(function (y) { return y.name.toLowerCase() !== x.name.toLowerCase(); });
        S.kiRecherche.push({ name: x.name.slice(0, 60), text: x.text.slice(0, 600) });
      });
      S.kiRecherche = S.kiRecherche.slice(-10);
      showAnswer(r.data.text, 'direkt', neu);
      renderCredit(); kiTick();
      return;
    }
    const f = r.data.fehler;
    let msg;
    if (r.status === 401) {
      kiUnstamp();
      setKiCode(null);
      S.chat.push({ role: 'info', html: 'Der Schulcode gilt nicht mehr. Gib den aktuellen Schulcode ein, dann sende ich deine Frage nochmals.' });
      renderKILog(); kiTick();
      if (await kiCodeDlg()) kiAsk(text);
      return;
    }
    if (f === 'limit') { S.kiUntil = Date.now() + (r.data.warten || 60) * 1000; kiUnstamp(); msg = 'Höchstens 2 Fragen pro Minute. Dein Text ist noch im Feld; sende ihn nochmals, sobald der Knopf wieder bereit ist.'; }
    else if (f === 'zu-viele-versuche') { kiUnstamp(); msg = 'Zu viele falsche Schulcodes von diesem Anschluss. Warte einige Minuten.'; }
    else if (f === 'einrichtung') { kiUnstamp(); msg = 'Der KI-Zugang der Schule ist noch nicht fertig eingerichtet. Nimm vorerst «Auftrag als Datei».'; }
    else if (f === 'zu-gross') { kiUnstamp(); msg = 'Der Auftrag ist zu gross. Suche nur im aktuellen Pass (Häkchen bei den anderen Stufenpässen weg).'; }
    else if (f === 'ki-schluessel') msg = 'Die Schule kommt gerade nicht an die KI (Zugang zu 1min.ai ungültig oder kein Guthaben mehr). Melde das der KITS-Verantwortung und nimm vorerst «Auftrag als Datei».';
    else if (f === 'ki-ausgelastet') msg = 'Die KI ist gerade ausgelastet. Versuche es in einer Minute nochmals.';
    else if (f === 'netz' || r.status === 0) { kiUnstamp(); msg = 'Der KI-Zugang der Schule antwortet nicht. Prüfe die Internetverbindung. Klappt es weiterhin nicht, melde es der KITS-Verantwortung und nimm vorerst «Auftrag als Datei».'; }
    else msg = 'Die KI hat nicht geantwortet. Versuche es später nochmals oder nimm «Auftrag als Datei».';
    S.chat.push({ role: 'info', html: esc(msg) + kiTech(r) });
    tone('warn');
    renderKILog(); kiTick();
  }

  /* Kurze technische Angabe für die Fehlersuche (keine Inhalte, nur Status und Meldung des Dienstes) */
  function kiTech(r) {
    const d = r.data || {};
    const parts = [];
    if (r.status) parts.push('HTTP ' + r.status);
    if (d.fehler) parts.push(String(d.fehler));
    if (d.kiStatus) parts.push('1min.ai ' + d.kiStatus);
    if (d.kiMeldung) parts.push(String(d.kiMeldung).slice(0, 300));
    if (Array.isArray(d.versucht) && d.versucht.length) parts.push('Modelle: ' + d.versucht.slice(0, 5).join(', '));
    return parts.length ? '<span class="tech">Technische Angabe: ' + esc(parts.join(' · ')) + '</span>' : '';
  }

  function kiFile() {
    const text = kiText(); if (!text) return;
    privacyDlg('file', text, function () {
      const a = auftrag(text);
      const d = new Date();
      const stamp = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const name = 'KPAL-Auftrag ' + stamp + '.md';
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([a.markdown], { type: 'text/markdown;charset=utf-8' }));
      link.download = name;
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(function () { URL.revokeObjectURL(link.href); }, 2000);
      S.chat.push({ role: 'du', text: text });
      S.chat.push({ role: 'info', html: 'Auftrag als Datei «' + esc(name) + '» erstellt. Lade sie bei einer KI hoch und füge die Antwort unten ein.' });
      $('#kiOhne').open = true;
      renderKILog();
    });
  }

  function kiCopy() {
    const text = kiText(); if (!text) return;
    privacyDlg('copy', text, async function () {
      const md = auftrag(text).markdown;
      let ok = false;
      try { await navigator.clipboard.writeText(md); ok = true; } catch (e) {
        const ta = document.createElement('textarea'); ta.value = md; document.body.appendChild(ta); ta.select();
        try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
        ta.remove();
      }
      if (ok) {
        S.chat.push({ role: 'du', text: text });
        S.chat.push({ role: 'info', html: 'Auftrag kopiert. Füge ihn bei einer KI ein und kopiere ihre ganze Antwort unten hinein.' });
        $('#kiOhne').open = true;
        renderKILog();
      } else warnToast('Kopieren hat nicht geklappt. Nimm «Auftrag als Datei».');
    });
  }

  function kiParse() {
    const raw = $('#kiAnswer').value;
    if (!raw.trim()) { toast('Füge zuerst die Antwort der KI ein.'); return; }
    if (showAnswer(raw, 'eingefuegt')) { $('#kiAnswer').value = ''; $('#kiOhne').open = false; }
  }

  /* Zeigt die Vorschläge einer KI-Antwort. Gibt false zurück, wenn nichts Brauchbares darin steht. */
  function showAnswer(raw, quelle, recherche) {
    const r = KI.parseAntwort(raw, VALID);
    if (!r.items.length && !r.hinweis && !r.keine && !r.frage) {
      S.chat.push({ role: 'info', html: quelle === 'direkt'
        ? 'Die KI hat nicht im verlangten Format geantwortet. Versuche es mit einer anderen Beschreibung nochmals.' +
          '<details class="raw"><summary>Antwort der KI ansehen</summary><pre>' + esc(String(raw).slice(0, 3000)) + '</pre></details>'
        : 'In dieser Antwort habe ich keine Nummern aus dem KITS-Pass gefunden. Die Antwort beginnt mit KPAL-ANTWORT und enthält Nummern wie Z2.1-1.1-3.' });
      renderKILog(); return false;
    }
    r.items.forEach(function (x) { S.sug.set(x.id, x.reason); delete S.sugState[x.id]; });
    S.chat.push({ role: 'ki', hinweis: r.hinweis, items: r.items, frage: r.frage, recherche: recherche || [] });
    const ta = $('#kiText');
    if (ta) {
      if (!ta.dataset.ph) ta.dataset.ph = ta.placeholder;
      ta.placeholder = r.frage ? 'Antwort auf die Rückfrage, oder ergänze etwas …' : 'Ergänze oder frage weiter, zum Beispiel: Was passt noch?';
      if (r.frage) ta.focus({ preventScroll: true });
    }
    if (r.unknown.length) S.chat.push({ role: 'info', html: 'Diese Nummern gibt es im KITS-Pass nicht, ich habe sie weggelassen: ' + esc(r.unknown.join(', ')) + '.' });
    renderKILog();
    if (S.view === 'pass') { const y = window.scrollY; renderPass(); window.scrollTo(0, y); }
    return true;
  }

  function sugSet(id, s) {
    if (!S.data) { warnToast('Lege zuerst eine Klasse an, dann kannst du markieren.'); return; }
    const now = nowIso();
    S.data = K.setStatus(S.data, id, s, now);
    /* deine Beschreibung aus dem Gespräch als Notiz (bleibt verschlüsselt in der Klasse) */
    const beschreibung = S.chat.filter(function (m) { return m.role === 'du'; }).map(function (m) { return m.text; }).join(' / ');
    if (beschreibung) S.data = K.addNotiz(S.data, id, beschreibung.length > 300 ? beschreibung.slice(0, 297) + ' …' : beschreibung, now, 'ki');
    S.sug.delete(id); S.sugState[id] = 'applied';
    persist();
    if (S.view === 'pass') { refreshItem(id); updateProgress(); if (S.filter === 'vorschlag' || !S.sug.size) { const y = window.scrollY; renderPass(); window.scrollTo(0, y); } }
    renderKILog();
    toast('Ganze Klasse, Kompetenz ' + ITEMS[id].item.nr + ': ' + WORD[s] + '. Einzelne Kinder trägst du mit dem Menschen-Knopf ein.');
  }

  function sugNo(id) {
    S.sug.delete(id); S.sugState[id] = 'dismissed';
    if (S.view === 'pass') { replaceRow(id); if (S.filter === 'vorschlag' || !S.sug.size) { const y = window.scrollY; renderPass(); window.scrollTo(0, y); } }
    renderKILog();
  }

  function openKidsFor(id) {
    if (!S.data) { warnToast('Lege zuerst eine Klasse an.'); return; }
    if (S.kiOpen && window.innerWidth < 1200) toggleKI(false);
    if (S.kind) { S.kind = null; if (S.view === 'pass') renderPass(); }
    S.grid.add(id);
    goTo(id);
    replaceRow(id);
    const g = document.getElementById('kg-' + id);
    if (g) { const f = g.querySelector('button'); if (f) f.focus({ preventScroll: true }); }
  }

  function goTo(id) {
    const info = ITEMS[id];
    if (S.view !== 'pass' || S.passId !== info.pass.id) showPass(info.pass.id);
    let li = document.querySelector('.k[data-id="' + id + '"]');
    if (!li) { S.filter = 'alle'; S.query = ''; renderPass(); li = document.querySelector('.k[data-id="' + id + '"]'); }
    if (!li) return;
    if (window.innerWidth < 920) toggleKI(false);
    li.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    li.classList.remove('flash'); void li.offsetWidth; li.classList.add('flash');
  }


  /* ---------- Drucken ---------- */
  function printDlg() {
    const p = passById(S.passId);
    if (!S.data || !kids().length) { window.print(); return; }
    const kid = curKid();
    openDlg('<h2>Drucken</h2><p>Was möchtest du drucken? Pass: ' + esc(p.label) + ' (' + esc(p.code) + ').</p>' +
      '<div class="prchoice">' +
      '<button type="button" class="btn" id="prThis"><b>Diese Ansicht</b><small>' + (kid ? 'Pass von ' + esc(kid.name) : S.mode === 'raster' ? 'Raster der Klasse' : 'Pass der ganzen Klasse') + ', mit Notizen, ohne Tipps</small></button>' +
      '<button type="button" class="btn" id="prKids"><b>Alle Kinder, je eine Seite</b><small>Zuerst eine Übersicht der Klasse, dann ' + kids().length + ' Seiten, zum Beispiel für Elterngespräche oder die Übergabe</small></button>' +
      '<button type="button" class="btn" id="prRaster"><b>Raster der Klasse</b><small>Alle Kinder und Kompetenzen auf einer Übersicht, im Querformat</small></button>' +
      '</div><p class="small">Die Ausdrucke enthalten die Namen der Kinder. Bewahre sie sorgfältig auf.</p>' +
      '<div class="row"><button class="btn" value="cancel">Abbrechen</button></div>', function () {}, 'info');
  }
  /* Seiten nur für den Druck einfügen, danach wieder entfernen */
  function printPages(html, quer) {
    const alt = $('#printBatch'); if (alt) alt.remove();
    const box = document.createElement('div');
    box.id = 'printBatch'; box.className = 'printbatch'; box.innerHTML = html;
    document.body.appendChild(box);
    document.body.classList.add('print-batch');
    const st = document.createElement('style');
    st.textContent = '@page { size: A4' + (quer ? ' landscape' : '') + '; margin: 10mm; }';
    document.head.appendChild(st);
    const fertig = function () {
      window.removeEventListener('afterprint', fertig);
      box.remove(); st.remove(); document.body.classList.remove('print-batch');
    };
    window.addEventListener('afterprint', fertig);
    setTimeout(function () { window.print(); }, 60);
  }
  function printKopf(p, titel, sub) {
    const d = S.data;
    return '<header class="pp-h"><p class="pp-k">KITS-Pass für die ' + esc(p.label) + ' (' + esc(p.code) + ')</p><h1>' + titel + '</h1>' +
      '<p>Klasse ' + esc(d.klasse.name) + (d.klasse.schuljahr ? ', Schuljahr ' + esc(d.klasse.schuljahr) : '') + '. Stand vom ' + fmtDate(nowIso()) + '.' + (sub ? ' ' + sub : '') + '</p></header>';
  }
  const PRINT_LEGENDE = '<p class="pp-leg"><span class="pst s2">' + ICON[2] + '</span> gefestigt <span class="pst s1">' + ICON[1] + '</span> bearbeitet <span class="pst s0">' + ICON[0] + '</span> offen <span class="pst s-1"></span> nicht markiert</p>';
  function printKids() {
    const p = passById(S.passId), ids = PASS_IDS[p.id], list = kids();
    const pk = K.progress(ids, S.data);
    let h = '<section class="pp">' + printKopf(p, 'Übersicht der Klasse', '') +
      '<table class="pp-sum"><thead><tr><th>Kind</th><th>gefestigt</th><th>bearbeitet</th><th>offen</th><th>nicht markiert</th></tr></thead><tbody>' +
      '<tr class="pp-kl"><th>Ganze Klasse</th><td>' + pk.gefestigt + '</td><td>' + pk.bearbeitet + '</td><td>' + pk.offen + '</td><td>' + pk.neutral + '</td></tr>' +
      list.map(function (k) {
        const pr = K.progressKind(ids, S.data, k.id);
        return '<tr><th>' + esc(k.name) + '</th><td>' + pr.gefestigt + '</td><td>' + pr.bearbeitet + '</td><td>' + pr.offen + '</td><td>' + pr.neutral + '</td></tr>';
      }).join('') + '</tbody></table><p class="small">Von ' + ids.length + ' Kompetenzen.</p></section>';
    list.forEach(function (k) {
      const pr = K.progressKind(ids, S.data, k.id);
      h += '<section class="pp">' + printKopf(p, esc(k.name), pr.gefestigt + ' gefestigt, ' + pr.bearbeitet + ' bearbeitet, ' + pr.offen + ' offen, von ' + pr.total + ' Kompetenzen.') + PRINT_LEGENDE;
      p.sections.forEach(function (sec) {
        if (sec.kind === 'extra') return;
        h += '<h2>' + esc(sec.title) + '</h2><table class="pp-t"><tbody>';
        sec.subs.forEach(function (sub) {
          sub.items.forEach(function (it) {
            const v = K.getKindStatus(S.data, k.id, it.id);
            h += '<tr><td class="pp-s"><span class="pst s' + v + '">' + ICON[v] + '</span></td><td class="pp-nr">' + esc(it.nr) + '</td><td>' + esc(it.text) + '</td></tr>';
          });
        });
        h += '</tbody></table>';
      });
      h += '</section>';
    });
    printPages(h, false);
  }
  function printRaster() {
    const p = passById(S.passId), list = kids();
    let rows = '';
    p.sections.forEach(function (sec) {
      if (sec.kind === 'extra') return;
      sec.subs.forEach(function (sub) {
        rows += '<tr class="rg"><th colspan="' + (list.length + 2) + '">' + esc(sub.title) + '</th></tr>';
        sub.items.forEach(function (it) {
          const c = K.getStatus(S.data, it.id);
          rows += '<tr><th class="rc-comp"><span class="nr">' + esc(it.nr) + '</span> ' + esc(it.text) + '</th><td><span class="pst s' + c + '">' + ICON[c] + '</span></td>' +
            list.map(function (k) { const v = K.getKindStatus(S.data, k.id, it.id); return '<td><span class="pst s' + v + '">' + ICON[v] + '</span></td>'; }).join('') + '</tr>';
        });
      });
    });
    printPages('<section class="pp quer">' + printKopf(p, 'Raster der Klasse', '') + PRINT_LEGENDE +
      '<table class="raster pr-raster"><thead><tr><th class="rc-comp">Kompetenz</th><th class="rc-kid"><span>Klasse</span></th>' +
      list.map(function (k) { return '<th class="rc-kid"><span>' + esc(k.name) + '</span></th>'; }).join('') + '</tr></thead><tbody>' + rows + '</tbody></table></section>', true);
  }

  /* ---------- Tastatur: Pfeiltasten und 0 bis 3 ---------- */
  const TASTE = { '0': K.NEUTRAL, '1': K.OFFEN, '2': K.BEARBEITET, '3': K.GEFESTIGT };
  function focusEl(el) { if (!el) return; el.focus(); el.scrollIntoView({ block: 'nearest' }); }
  function moveCell(cell, dr, dc) {
    const td = cell.closest('td'), tr = td.closest('tr');
    const col = Array.prototype.indexOf.call(tr.children, td);
    if (dc) { const n = tr.children[col + dc]; if (n && n.querySelector('.cell')) focusEl(n.querySelector('.cell')); return; }
    const rows = Array.prototype.slice.call(document.querySelectorAll('.raster tr[data-rid]'));
    const n = rows[rows.indexOf(tr) + dr];
    if (n && n.children[col]) focusEl(n.children[col].querySelector('.cell'));
  }
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (!t || !t.closest || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
    if (S.view !== 'pass' || !S.data || $('#dlg').open || helpState.on) return;
    const num = TASTE[e.key];
    const cell = t.closest('.raster .cell');
    if (cell) {
      if (num !== undefined) { e.preventDefault(); if (cell.dataset.kcycle) setKid(cell.dataset.kcycle, cell.dataset.c, num); else setTo(cell.dataset.cycle, num); return; }
      const mv = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
      if (mv) { e.preventDefault(); moveCell(cell, mv[0], mv[1]); }
      return;
    }
    const li = t.closest('.k[data-id]');
    if (!li) return;
    const kb = t.closest('[data-kcycle]');
    if (num !== undefined) {
      e.preventDefault();
      if (kb) setKid(kb.dataset.kcycle, kb.dataset.c, num); else setTo(li.dataset.id, num, true);
      return;
    }
    if (kb && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      const all = Array.prototype.slice.call(li.querySelectorAll('[data-kcycle]'));
      focusEl(all[all.indexOf(kb) + (e.key === 'ArrowRight' ? 1 : -1)]);
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const stamps = Array.prototype.slice.call(document.querySelectorAll('.k[data-id] > .stamp[data-cycle]'));
      focusEl(stamps[stamps.indexOf(li.querySelector('.stamp[data-cycle]')) + (e.key === 'ArrowDown' ? 1 : -1)]);
    }
  });

  /* ---------- Hilfe-Modus (für Lehrpersonen) ---------- */
  const HELP = [
    ['#helpBtn', 'Schaltet die Hilfe ein und aus. Solange sie an ist, erklärt KPAL jedes Element, auf das du zeigst oder klickst, statt es auszulösen.'],
    ['#home', 'KITS-Pass AL. Führt zur Startseite mit den Klassen in diesem Browser und allen fünf Pässen.'],
    ['#klasseBtn', 'Die Klasse, mit der du gerade arbeitest. Ein Klick öffnet «Klasse verwalten»: Name, Schuljahr, Pass, Kinder, Klassendatei und Export einzelner Kinder.'],
    ['.passpick', 'Der Pass, den du gerade siehst. Fährst du mit der Maus darüber, erscheinen die Pässe der anderen Stufen, damit du nachschauen kannst, was dort vorgesehen ist. Der Balken zeigt den Stand der Klasse: grün gefestigt, gelb bearbeitet.'],
    ['.savebox', 'Zeigt, wo der Stand liegt und wann zuletzt gespeichert wurde. Mit einer verbundenen Klassendatei speichert KPAL jede Änderung automatisch dorthin. «Nur im Browser» heisst: Die Daten liegen nur in diesem Browser auf diesem Gerät. Lade dann ab und zu eine Kopie herunter.'],
    ['#diskBtn', 'Lädt eine Kopie der Klassendatei herunter, zum Beispiel für das OneDrive oder zur Übergabe. Ist die Klasse verschlüsselt, ist es auch die Kopie.'],
    ['#printBtn', 'Druckt den aktuellen Pass als Übersicht mit Stand und Datum, ohne Tipps. In der Ansicht eines Kindes wird der Pass dieses Kindes gedruckt, zum Beispiel für ein Elterngespräch.'],
    ['#menuBtn', 'Menü: Klasse anlegen, Klassendatei öffnen, Klasse oder Pass wechseln, speichern und weitergeben. Ganz unten die App-Einstellungen mit Darstellung und Tönen.'],
    ['[data-act="settings"]', 'Darstellung (hell, dunkel, hoher Kontrast), Töne, automatische Sperre und KI. Gilt nur für diesen Browser.'],
    ['#tocToggle', 'Klappt die Übersicht links ein oder aus. Eingeklappt bleibt mehr Platz für die Kompetenzen.'],
    ['.kv[data-kview=""]', 'Ansicht der ganzen Klasse. Kreuz, Welle und Haken zeigen, wie intensiv ihr eine Kompetenz im Unterricht behandelt habt.'],
    ['.toc-kd .kv', 'Zeigt den ganzen Pass dieses Kindes. Kreuz, Welle und Haken gelten dann nur für dieses Kind. Die Zahl: gefestigte Kompetenzen von allen im Pass.'],
    ['.toc-kd summary', 'Die Kinder der Klasse. Klick auf einen Namen zeigt den Pass dieses Kindes.'],
    ['.toc a', 'Springt zu diesem Bereich. Die Zahl rechts: gefestigte von allen Kompetenzen im Unterkapitel.'],
    ['#headMore', 'Zeigt die Einleitung der Stadt Zürich zum Pass, den Link zum PDF und zur Originalseite. Der Text ist wörtlich übernommen.'],
    ['.kidnote', 'Du siehst den Pass eines einzelnen Kindes. Mit «Zur ganzen Klasse» kommst du zurück.'],
    ['#bigbar', 'Stand im ganzen Pass: grün gefestigt, gelb bearbeitet, rot schraffiert offen.'],
    ['#counts', 'Wie viele Kompetenzen dieses Passes gefestigt, bearbeitet und offen sind, für die ganze Klasse oder das gewählte Kind.'],
    ['.filter', 'Zeigt nur Kompetenzen mit diesem Stand. «KI-Vorschläge» erscheint, sobald eine KI Kompetenzen vorgeschlagen hat.'],
    ['#search', 'Sucht in den Kompetenzen und in den Tipps der Stadt, zum Beispiel nach «Tastatur» oder «Foto».'],
    ['#allTips', 'Klappt die Tipps aller Kompetenzen auf einmal auf oder zu.'],
    ['.stamp', 'Stand dieser Kompetenz. Ein leerer Kreis heisst: noch nicht markiert. Jeder Klick schaltet weiter: Kreuz offen, Welle bearbeitet (ihr habt daran gearbeitet), Haken gefestigt (sitzt), dann wieder leer. In der Ansicht der Klasse gilt er für die Klasse, in der Ansicht eines Kindes nur für dieses Kind. Nach jedem Klick kannst du unten rückgängig machen.'],
    ['.ktext[data-open]', 'Ein Klick auf den Text öffnet das Raster mit allen Kindern. Dort hältst du fest, wo jedes einzelne Kind bei dieser Kompetenz steht.'],
    ['.ktext[data-tip]', 'Ein Klick auf den Text klappt die Tipps der Stadt auf.'],
    ['.since', 'Seit wann die Kompetenz diesen Stand hat. Das Datum setzt KPAL automatisch.'],
    ['.ksum', 'Zusammenfassung der einzelnen Kinder bei dieser Kompetenz.'],
    ['.person', 'Öffnet das Raster mit allen Kindern der Klasse für diese Kompetenz.'],
    ['.plus', 'Klappt Tipps, Unterrichtsideen und Links der Stadt Zürich zu dieser Kompetenz auf.'],
    ['.tip', 'Tipps und Links der Stadt Zürich, wörtlich übernommen. Links öffnen sich in einem neuen Tab.'],
    ['.kg-all', 'Setzt alle Kinder auf einmal auf denselben Stand. Mit «Rückgängig» im Hinweis unten nimmst du es zurück.'],
    ['.sg', 'Stand dieses Kindes bei dieser Kompetenz: Kreuz offen, Welle bearbeitet, Haken gefestigt. Ist keiner gedrückt, ist das Kind noch nicht markiert. Klickst du den gedrückten nochmals, ist es wieder nicht markiert.'],
    ['.sugnote', 'Eine KI hat diese Kompetenz vorgeschlagen. Du entscheidest: für die ganze Klasse markieren, einzelne Kinder eintragen oder verwerfen.'],
    ['#fab', 'KI-Hilfe: Du beschreibst eine Unterrichtssituation, die KI schlägt passende Kompetenzen vor. Du entscheidest, was markiert wird. Namen von Kindern gehen nie an die KI.'],
    ['#kiText', 'Beschreibe, was ihr gemacht habt, oder stelle eine Frage zum KITS-Pass. Steht ein Name aus der Klasse darin, sendet KPAL nichts.'],
    ['.ki-check', 'Lässt die KI auch in den Pässen der anderen Stufen suchen. Das braucht deutlich mehr Guthaben.'],
    ['#kiSend', 'Schickt die Beschreibung mit dem bisherigen Gespräch an die KI der Schule (1min.ai, Claude Sonnet). Nennst du ein Programm, schlägt die KI kurz nach, wofür es benutzt wird. Vorher erscheint ein Hinweis zum Datenschutz. Beim ersten Mal fragt KPAL nach dem Schulcode. Höchstens 2 Fragen pro Minute, danach zeigt der Knopf, wie lange es noch dauert.'],
    ['#kiNew', 'Beginnt ein neues Gespräch. Die KI kennt danach nichts mehr vom bisherigen Gespräch. Die Vorschläge im Pass bleiben.'],
    ['#kiCredit', 'Zeigt, wie viel Guthaben die Schule bei 1min.ai noch hat. Der Stand kommt mit jeder Antwort der KI.'],
    ['#kiMd', 'Erstellt den Auftrag als Textdatei (.md) für eine eigene KI, zum Beispiel wenn das Guthaben aufgebraucht ist. Darin stehen Auftrag, Regeln, Antwortformat und alle Kompetenzen.'],
    ['#kiCopy', 'Kopiert denselben Auftrag in die Zwischenablage, zum Einfügen in das Chatfenster einer KI.'],
    ['.ki-paste', 'Hier fügst du die Antwort einer eigenen KI ein. KPAL liest die Nummern heraus und zeigt die Vorschläge an.'],
    ['.sugcard', 'Vorschlag der KI mit Begründung. «Klasse» markiert für die ganze Klasse, «Kinder» öffnet das Raster, «Zeigen» springt zur Kompetenz.'],
    ['#kiClose', 'Schliesst die KI-Hilfe. Der Verlauf bleibt, bis du die Seite neu lädst.'],
    ['.passbtn', 'Öffnet diesen Pass. Ohne Klasse nur zum Ansehen.'],
    ['.classes li', 'Klassen, die in diesem Browser gespeichert sind. «Auswählen» wechselt zu dieser Klasse.'],
    ['[data-act="new"]', 'Legt eine neue Klasse an, auf Wunsch gleich mit den Namen der Kinder.'],
    ['[data-act="open"]', 'Öffnet eine Klassendatei (.kpal), zum Beispiel aus dem OneDrive oder von der vorherigen Lehrperson.'],
    ['[data-act="home"]', 'Zur Startseite, um eine andere Klasse oder einen anderen Pass zu wählen.'],
    ['[data-act="saveas"]', 'Speichert die Klasse in eine Datei, am besten im OneDrive. Danach speichert KPAL jede Änderung automatisch dorthin.'],
    ['[data-act="export"]', 'Lädt eine Kopie der Klassendatei herunter, als Sicherung oder für die Übergabe an die nächste Lehrperson. Mit Kindern ist sie mit dem Passwort der Klasse verschlüsselt.'],
    ['[data-act="merge"]', 'Führt eine zweite Klassendatei mit dieser zusammen, zum Beispiel wenn zwei Lehrpersonen getrennt gearbeitet haben. Pro Kompetenz gilt die höhere Stufe.'],
    ['#kl-name, #kl-jahr, #kl-pass', 'Name, Schuljahr und Pass der Klasse. Änderungen speichern sich, sobald du das Feld verlässt.'],
    ['.kmenu summary', 'Weitere Möglichkeiten für dieses Kind: exportieren (zum Beispiel bei einem Klassenwechsel) oder entfernen.'],
    ['.more > summary', 'Seltener gebraucht: mit einer anderen Klassendatei zusammenführen, eine andere Klasse wählen oder die Klasse aus diesem Browser entfernen.'],
    ['[data-mode]', 'Liste: die Kompetenzen untereinander, mit Tipps und Notizen. Raster: alle Kinder als Spalten, so siehst und setzt du den Stand der ganzen Klasse auf einen Blick.'],
    ['.cell', 'Ein Feld im Raster: Stand eines Kindes (oder der ganzen Klasse in der Spalte «Klasse») bei dieser Kompetenz. Klicken schaltet weiter. Mit der Tastatur: Pfeiltasten und 0 bis 3.'],
    ['.notebtn', 'Eine kurze Notiz zu dieser Kompetenz: was ihr gemacht habt. Das Datum setzt KPAL. Die Notizen bleiben verschlüsselt in der Klasse, erscheinen im Ausdruck und gehen nie an die KI.'],
    ['.notes', 'Notizen zu dieser Kompetenz, mit Datum. Übernimmst du einen Vorschlag der KI, steht deine Beschreibung schon als Notiz da.'],
    ['.first', 'Kurze Hinweise für den Anfang. «Verstanden, ausblenden» blendet sie in diesem Browser aus. Im Menü holst du sie mit «Erste Schritte zeigen» zurück.'],
    ['.kidnote', 'Du siehst den Pass eines einzelnen Kindes. Mit «Voriges Kind» und «Nächstes Kind» gehst du die Klasse durch.'],
    ['.tbar', 'Stand dieses Kapitels: grün gefestigt, gelb bearbeitet, rot schraffiert offen. Das Kapitel, das gerade oben steht, ist hervorgehoben.'],
    ['#klDel', 'Entfernt die Klasse aus diesem Browser. Eine verbundene Klassendatei bleibt bestehen.'],
    ['.kidrows input', 'Name des Kindes. Zum Ändern überschreiben, gespeichert wird beim Verlassen des Feldes.'],
    ['.kstand', 'Stand des Kindes über alle Pässe zusammen.'],
    ['[data-kexp]', 'Erstellt eine verschlüsselte Datei nur mit diesem Kind und seinem Stand, für einen Klassenwechsel oder wenn ein Kind eine Klasse überspringt. Du setzt dafür ein eigenes Passwort.'],
    ['[data-kdel]', 'Entfernt das Kind samt Stand aus der Klasse. Zum Bestätigen zweimal klicken.'],
    ['#kadd, #kaddBtn', 'Neue Kinder eintragen, ein Name pro Zeile. Eine kopierte Liste funktioniert auch.'],
    ['#kImport', 'Übernimmt ein Kind aus der Datei einer anderen Klasse (.kpalk), mit seinem Stand. Ist es schon in der Klasse, gilt pro Kompetenz die höhere Stufe.'],
    ['.back', 'Zurück zum Pass, mit dem die Klasse arbeitet.'],
    ['#unlockPw, #unlockBtn', 'Die Daten dieser Klasse sind verschlüsselt. Mit dem Passwort der Klasse entsperrst du sie für diese Sitzung.'],
    ['#nfCode, #nfBtn', 'Passwort vergessen? Mit dem Notfallschlüssel vom ausgedruckten Notfallblatt öffnest du die Klasse und setzt ein neues Passwort.'],
    ['#mhEdit', 'Ein Hinweis zum Passwort, der beim Entsperren angezeigt wird. Er ist ohne Passwort lesbar.'],
    ['#nfNew', 'Erstellt einen Notfallschlüssel als PDF zum Ausdrucken. Ein neuer ersetzt den alten.'],
    ['#lockedDel', 'Entfernt die gesperrte Klasse aus diesem Browser, zum Beispiel wenn das Passwort verloren ist. Eine Klassendatei bleibt bestehen.'],
    ['.lockedchip', 'Diese Klasse ist gesperrt. Zum Weiterarbeiten das Passwort eingeben.'],
    ['#lockBtn', 'Sperrt die Klasse sofort. Die Daten bleiben verschlüsselt gespeichert, zum Weiterarbeiten braucht es das Passwort. Sinnvoll, wenn du den Computer kurz verlässt.'],
    ['#pwChange', 'Setzt ein neues Passwort für die Klasse. Wer die Klassendatei mit dir teilt, braucht danach das neue Passwort.'],
    ['#encNow', 'Verschlüsselt die Klasse schon jetzt, auch ohne Kinder.'],
    ['.encinfo', 'Mit Kindern ist eine Klasse immer verschlüsselt. Hast du das Passwort vergessen, öffnest du die Klasse mit dem Notfallschlüssel und setzt ein neues Passwort.']
  ];
  const helpState = { on: false, pinned: false, el: null };

  function helpText(el) {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      for (let i = 0; i < HELP.length; i++) {
        try { if (n.matches(HELP[i][0])) return { el: n, text: HELP[i][1] }; } catch (e) { /* */ }
      }
    }
    return null;
  }

  function hideHelpBubble() {
    const b = $('#helpBubble'); if (b) b.hidden = true;
    if (helpState.el) helpState.el.classList.remove('help-target');
    helpState.el = null; helpState.pinned = false;
  }

  function showHelpBubble(h, pinned) {
    const b = $('#helpBubble');
    if (helpState.el && helpState.el !== h.el) helpState.el.classList.remove('help-target');
    helpState.el = h.el; helpState.pinned = !!pinned;
    h.el.classList.add('help-target');
    b.textContent = h.text;
    b.hidden = false;
    const r = h.el.getBoundingClientRect();
    const bw = b.offsetWidth, bh = b.offsetHeight;
    let top = r.bottom + 10;
    if (top + bh > window.innerHeight - 8) top = Math.max(8, r.top - bh - 10);
    let left = Math.min(Math.max(8, r.left), window.innerWidth - bw - 8);
    b.style.top = top + 'px'; b.style.left = left + 'px';
  }

  function setHelp(on) {
    helpState.on = on;
    document.body.classList.toggle('help-on', on);
    const btn = $('#helpBtn');
    btn.setAttribute('aria-pressed', String(on));
    $('#helpNote').hidden = !on;
    if (!on) hideHelpBubble();
  }

  document.addEventListener('click', function (e) {
    if (!helpState.on) return;
    if (e.target.closest('#helpBtn')) return;
    if (e.target.closest('dialog')) return;
    e.preventDefault(); e.stopPropagation();
    const h = helpText(e.target);
    if (h) showHelpBubble(h, true); else hideHelpBubble();
  }, true);
  document.addEventListener('mouseover', function (e) {
    if (!helpState.on) return;
    if (e.target.closest('#helpBubble')) return;
    const h = helpText(e.target);
    if (h) { if (h.el !== helpState.el) showHelpBubble(h, false); }
    else if (!helpState.pinned) hideHelpBubble();
  });
  document.addEventListener('focusin', function (e) {
    if (!helpState.on) return;
    const h = helpText(e.target);
    if (h) showHelpBubble(h, true);
  });
  window.addEventListener('scroll', function () { if (helpState.on && helpState.el) hideHelpBubble(); }, { passive: true });

  /* ---------- Ereignisse ---------- */
  function act(name) {
    const m = $('#menu'); if (m) m.open = false;
    const dl = $('#dlg'); if (dl && dl.open && dl.querySelector('#saveInfoMark')) closeDlg();
    if (name === 'new') newClassDlg();
    else if (name === 'open') openClassFile();
    else if (name === 'saveas') pickSaveFile();
    else if (name === 'export') exportClassCopy();
    else if (name === 'merge') mergeFile();
    else if (name === 'klasse' || name === 'kinder' || name === 'verwalten') { closeDlg(); showKlasse(); }
    else if (name === 'home') showStart();
    else if (name === 'settings') settingsDlg();
    else if (name === 'erste') { lsSet('kpal.ersteSchritte', ''); if (S.view !== 'pass' && S.data) showPass(S.data.activePass || S.passId || 'z21'); else refreshAll(); window.scrollTo(0, 0); }
  }

  document.addEventListener('click', function (e) {
    const t = e.target.closest('button, a');
    const ppx = $('#passpick'); if (ppx && !e.target.closest('#passpick')) ppx.classList.remove('open');
    if (!t) {
      const m = $('#menu'); if (m && m.open && !e.target.closest('#menu')) m.open = false;
      return;
    }
    if (t.dataset.act) { e.preventDefault(); act(t.dataset.act); return; }
    if (t.dataset.sugSet) { sugSet(t.dataset.sugSet, Number(t.dataset.s)); return; }
    if (t.dataset.sugNo) { sugNo(t.dataset.sugNo); return; }
    if (t.dataset.sugShow) { goTo(t.dataset.sugShow); return; }
    if (t.id === 'helpBtn') { setHelp(!helpState.on); return; }
    if (t.id === 'fab' || t.id === 'kiClose') { toggleKI(t.id === 'kiClose' ? false : undefined); return; }
    if (t.id === 'kiSend') { kiSend(); return; }
    if (t.id === 'kiNew') { newChat(); return; }
    if (t.id === 'kiMd') { kiFile(); return; }
    if (t.id === 'kiCopy') { kiCopy(); return; }
    if (t.id === 'kiParse') { kiParse(); return; }
    if (t.id === 'tocToggle') {
      S.tocClosed = !S.tocClosed; lsSet('kpal.tocClosed', S.tocClosed);
      const lay = document.querySelector('.layout'); if (lay) lay.classList.toggle('toc-closed', S.tocClosed);
      t.setAttribute('aria-expanded', String(!S.tocClosed));
      const lab = S.tocClosed ? 'Übersicht ausklappen' : 'Übersicht einklappen';
      t.setAttribute('aria-label', lab); t.title = lab;
      return;
    }
    if (t.id === 'passcur') {
      const pp = $('#passpick'); const open = !pp.classList.contains('open');
      pp.classList.toggle('open', open); t.setAttribute('aria-expanded', String(open));
      return;
    }
    if (t.dataset.cycle) { cycle(t.dataset.cycle); return; }
    if (t.dataset.kcycle) { cycleKid(t.dataset.kcycle, t.dataset.c); return; }
    if (t.dataset.note) {
      const id = t.dataset.note;
      S.noteEdit = S.noteEdit === id ? null : id;
      refreshItem(id);
      const ta = document.getElementById('note-' + id); if (ta) ta.focus();
      return;
    }
    if (t.dataset.nsave) {
      const id = t.dataset.nsave, ta = document.getElementById('note-' + id);
      const text = ta ? ta.value.trim() : '';
      if (!text) { if (ta) ta.focus(); return; }
      S.data = K.addNotiz(S.data, id, text, nowIso());
      S.noteEdit = null; persist(); refreshItem(id);
      toast('Notiz zu ' + ITEMS[id].item.nr + ' gespeichert.');
      const nb = document.querySelector('.k[data-id="' + id + '"] .notebtn'); if (nb) nb.focus();
      return;
    }
    if (t.dataset.ncancel) { const id = t.dataset.ncancel; S.noteEdit = null; refreshItem(id); return; }
    if (t.dataset.ndel) {
      const id = t.dataset.ndel, nid = t.dataset.n;
      const alt = K.notizenOf(S.data, id).find(function (n) { return n.id === nid; });
      S.data = K.removeNotiz(S.data, id, nid, nowIso()); persist(); refreshItem(id);
      toast('Notiz gelöscht.', 'Rückgängig', function () { if (alt) { S.data = K.putNotiz(S.data, id, alt, nowIso()); persist(); refreshItem(id); } hideToast(); });
      return;
    }
    if (t.dataset.mode) {
      S.mode = t.dataset.mode === 'raster' ? 'raster' : 'liste'; lsSet('kpal.mode', S.mode);
      if (S.mode === 'raster') S.kind = null;
      renderPass();
      const r = $('#raster'); if (r) { const c = r.querySelector('.cell'); if (c) c.focus({ preventScroll: true }); }
      return;
    }
    if (t.id === 'fsWeg') { lsSet('kpal.ersteSchritte', 'weg'); const f = document.querySelector('.first'); if (f) f.remove(); measureSticky(); toast('Ausgeblendet. Im Menü holst du die ersten Schritte zurück.'); return; }
    if (t.dataset.bsp !== undefined) { const ta = $('#kiText'); ta.value = t.dataset.bsp; ta.focus(); return; }
    if (t.id === 'prThis') { closeDlg(); setTimeout(function () { window.print(); }, 60); return; }
    if (t.id === 'prKids') { closeDlg(); printKids(); return; }
    if (t.id === 'prRaster') { closeDlg(); printRaster(); return; }
    if (t.dataset.tip) {
      const id = t.dataset.tip, tip = document.getElementById('tip-' + id);
      if (!tip) return;
      const open = tip.hidden;
      tip.hidden = !open;
      if (open) S.open.add(id); else S.open.delete(id);
      document.querySelectorAll('[data-tip="' + id + '"]').forEach(function (b) { b.setAttribute('aria-expanded', String(open)); });
      const plus = document.querySelector('.plus[data-tip="' + id + '"]');
      if (plus) plus.setAttribute('aria-label', 'Tipps zu ' + ITEMS[id].item.nr + (open ? ' zuklappen' : ' aufklappen'));
      return;
    }
    if (t.dataset.open) { toggleGrid(t.dataset.open); return; }
    if (t.dataset.ks) {
      const v = Number(t.dataset.s);
      setKid(t.dataset.ks, t.dataset.c, K.getKindStatus(S.data, t.dataset.ks, t.dataset.c) === v ? K.NEUTRAL : v);
      return;
    }
    if (t.dataset.kall) { setAllKids(t.dataset.kall, Number(t.dataset.s)); return; }
    if (t.dataset.kview !== undefined) { setView(t.dataset.kview); return; }
    if (t.dataset.kidsOpen) { openKidsFor(t.dataset.kidsOpen); return; }
    if (t.id === 'headMore') {
      S.headOpen = !S.headOpen; lsSet('kpal.headOpen', S.headOpen);
      $('#phMore').hidden = !S.headOpen;
      t.setAttribute('aria-expanded', String(S.headOpen));
      t.setAttribute('aria-label', S.headOpen ? 'Einleitung ausblenden' : 'Einleitung zeigen');
      return;
    }
    if (t.dataset.pass) { if (t.dataset.pass !== S.passId) { S.query = ''; showPass(t.dataset.pass); } return; }
    if (t.dataset.openPass) { showPass(t.dataset.openPass); return; }
    if (t.dataset.load) { loadClass(t.dataset.load, { keepView: true }).then(function () { refreshAll(); }); return; }
    if (t.dataset.filter) { S.filter = t.dataset.filter; renderPass(); return; }
    if (t.id === 'home') { showStart(); return; }
    if (t.id === 'klasseBtn') { showKlasse(); return; }
    if (t.id === 'klDel') { removeClass(); return; }
    if (t.id === 'unlockBtn') { tryUnlock(); return; }
    if (t.id === 'nfBtn') { tryNotfall(); return; }
    if (t.id === 'mhEdit') { merkhilfeDlg(); return; }
    if (t.id === 'nfNew') {
      if (S.keys && S.keys.nf) confirmDlg('Neuen Notfallschlüssel erstellen?', 'Der bisherige Notfallschlüssel gilt danach nicht mehr. Vernichte das alte Notfallblatt.', 'Neuen erstellen', createNotfall, 'warn');
      else createNotfall();
      return;
    }
    if (t.id === 'lockedDel') { removeClass(S.locked.id, S.locked.env.klasse.name); return; }
    if (t.id === 'lockBtn') { lockNow(); return; }
    if (t.id === 'pwChange') { changePassword(); return; }
    if (t.id === 'encNow') { ensureEncrypted().then(function (ok) { if (ok) { persist(); if (S.handle && S.file === 'connected') saveToFile({ overwrite: true }); refreshAll(); } }); return; }
    if (t.id === 'kaddBtn') { addKidsFromBox(); return; }
    if (t.id === 'kImport') { importKid(); return; }
    if (t.dataset.kexp) { exportKidDlg(t.dataset.kexp); return; }
    if (t.dataset.kdel && S.view === 'klasse') { removeKid(t); return; }
    if (t.id === 'reconnect') { closeDlg(); reconnect(); return; }
    if (t.id === 'saveInfo') { saveInfoDlg(); return; }
    if (t.id === 'printBtn') { printDlg(); return; }
    if (t.id === 'allTips') { S.allOpen = !S.allOpen; if (!S.allOpen) S.open.clear(); const y = window.scrollY; renderPass(); window.scrollTo(0, y); return; }
    const m = $('#menu'); if (m && m.open && !t.closest('#menu')) m.open = false;
  });

  document.addEventListener('change', function (e) {
    if (S.view === 'klasse' && S.data && (e.target.id === 'kl-name' || e.target.id === 'kl-jahr' || e.target.id === 'kl-pass')) { saveKlasseForm(); return; }
    const id = e.target.dataset && e.target.dataset.kren;
    if (!id || S.view !== 'klasse' || !S.data) return;
    const v = e.target.value.replace(/\s+/g, ' ').trim();
    const k = kids().find(function (x) { return x.id === id; });
    if (!v) { e.target.value = k ? k.name : ''; return; }
    if (k && k.name === v) return;
    S.data = K.renameKind(S.data, id, v, nowIso()); persist();
    toast('Name gespeichert.');
  });

  document.addEventListener('toggle', function (e) {
    if (e.target.classList && e.target.classList.contains('toc-kd')) S.kidsOpen = e.target.open;
  }, true);

  let searchTimer = null;
  document.addEventListener('input', function (e) {
    if (e.target.id !== 'search') return;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () {
      S.query = e.target.value.trim();
      renderPass();
      const s = $('#search'); s.focus(); s.setSelectionRange(s.value.length, s.value.length);
    }, 200);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (helpState.on) { setHelp(false); return; }
      const m = $('#menu'); if (m && m.open) m.open = false;
      const pp = $('#passpick'); if (pp && pp.contains(document.activeElement)) { pp.classList.remove('open'); document.activeElement.blur(); }
      if (S.kiOpen && $('#kipanel').contains(document.activeElement) && !$('#dlg').open) { toggleKI(false); $('#fab').focus(); }
    }
    if ((e.key === 'Enter') && e.target.id === 'kiText' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); kiSend(); }
    if (e.key === 'Enter' && e.target.id === 'unlockPw') { e.preventDefault(); tryUnlock(); }
    if (e.key === 'Enter' && e.target.id === 'nfCode') { e.preventDefault(); tryNotfall(); }
  });
  window.addEventListener('focus', syncFromFile);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) syncFromFile(); });
  setInterval(syncFromFile, 60000);
  window.addEventListener('hashchange', function () {
    const id = location.hash.slice(1);
    if (id === 'klasse') { if (S.view !== 'klasse') showKlasse(); return; }
    if (passById(id) && (id !== S.passId || S.view !== 'pass')) showPass(id);
  });
  window.addEventListener('beforeprint', function () {
    if (S.view === 'pass' && (S.query || S.filter !== 'alle')) { S.query = ''; S.filter = 'alle'; renderPass(); }
  });

  /* ---------- Start ---------- */
  (async function init() {
    applyTheme();
    /* ältere Versionen: Namen verschlüsselter Klassen aus der Liste im Browser entfernen */
    const idx0 = classIndex();
    if (idx0.some(function (c) { return c.enc && (c.name || c.schuljahr); })) {
      lsSet('kpal.classes', idx0.map(function (c) { return c.enc ? Object.assign({}, c, { name: '', schuljahr: '' }) : c; }));
    }
    S.tocClosed = lsGet('kpal.tocClosed', false);
    S.headOpen = lsGet('kpal.headOpen', false);
    S.mode = lsGet('kpal.mode', 'liste') === 'raster' ? 'raster' : 'liste';
    const cur = lsGet('kpal.current', null);
    const hashPass = location.hash.slice(1);
    if (cur && await loadClass(cur, { keepView: true })) {
      if (S.locked) return;
      if (hashPass === 'klasse') { showKlasse(); return; }
      const p = passById(hashPass) ? hashPass : S.data.activePass;
      if (p && passById(p)) showPass(p); else showStart();
    } else if (passById(hashPass)) showPass(hashPass);
    else showStart();
  })();
})();
