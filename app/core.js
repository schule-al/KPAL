/* KPAL Kern: Stand, Zusammenführen, Klassendatei (.kpal = ZIP mit kpal.json) */
(function (root) {
  'use strict';

  /* NEUTRAL: noch nicht markiert (kein Eintrag, oder bewusst zurückgestellt). OFFEN ist das Kreuz. */
  const NEUTRAL = -1, OFFEN = 0, BEARBEITET = 1, GEFESTIGT = 2;
  const FORMAT = 'kpal';
  const VERSION = 1;

  /* Klicken: nicht markiert > Kreuz > Welle > Haken > nicht markiert */
  function nextStatus(s) { return s >= GEFESTIGT ? NEUTRAL : s + 1; }

  function uuid() {
    if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID();
    return 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }

  function newClass(klasse, now) {
    return {
      format: FORMAT, version: VERSION, id: uuid(),
      klasse: { name: (klasse.name || '').trim(), schuljahr: (klasse.schuljahr || '').trim() },
      created: now, updated: now, activePass: klasse.activePass || null,
      status: {}, kinder: [], kstatus: {}, notizen: {}
    };
  }

  function getStatus(data, id) {
    const e = data && data.status && data.status[id];
    return e ? e.s : NEUTRAL;
  }

  function setStatus(data, id, s, now) {
    const status = Object.assign({}, data.status);
    status[id] = { s: s, t: now };
    return Object.assign({}, data, { status: status, updated: now });
  }

  function laterTime(a, b) { return a > b ? a : b; }

  function mergeWith(a, b, pick) {
    const status = Object.assign({}, a.status);
    Object.keys(b.status || {}).forEach(function (id) {
      const x = status[id], y = b.status[id];
      status[id] = x ? pick(x, y) : y;
    });
    /* Kinder: pro Kind gilt der neueste Eintrag (auch das Entfernen) */
    const byId = {};
    (a.kinder || []).forEach(function (k) { byId[k.id] = k; });
    (b.kinder || []).forEach(function (k) {
      const x = byId[k.id];
      if (!x || (k.t || '') > (x.t || '')) byId[k.id] = k;
    });
    const kinder = Object.keys(byId).map(function (id) { return byId[id]; });
    const deleted = {};
    kinder.forEach(function (k) { if (k.deleted) deleted[k.id] = true; });
    const kstatus = {};
    [a.kstatus || {}, b.kstatus || {}].forEach(function (src) {
      Object.keys(src).forEach(function (kid) {
        if (deleted[kid]) return;
        const target = kstatus[kid] || (kstatus[kid] = {});
        Object.keys(src[kid]).forEach(function (id) {
          const x = target[id], y = src[kid][id];
          target[id] = x ? pick(x, y) : y;
        });
      });
    });
    /* Notizen: alle aus beiden Dateien; gelöscht bleibt gelöscht */
    const notizen = {};
    [a.notizen || {}, b.notizen || {}].forEach(function (src) {
      Object.keys(src).forEach(function (id) {
        const list = notizen[id] || (notizen[id] = []);
        (src[id] || []).forEach(function (n) {
          const i = list.findIndex(function (x) { return x.id === n.id; });
          if (i < 0) list.push(n);
          else if (n.del && !list[i].del) list[i] = n;
        });
      });
    });
    Object.keys(notizen).forEach(function (id) { notizen[id].sort(function (x, y) { return x.t < y.t ? -1 : x.t > y.t ? 1 : 0; }); });
    return Object.assign({}, a, { status: status, kinder: kinder, kstatus: kstatus, notizen: notizen, updated: laterTime(a.updated || '', b.updated || '') });
  }

  /* ---------- Notizen pro Kompetenz (was die Klasse gemacht hat, wann) ---------- */
  const NOTIZ_MAX = 500;
  function notizenOf(data, id) {
    return ((data.notizen || {})[id] || []).filter(function (n) { return !n.del; });
  }
  function addNotiz(data, id, text, now, quelle) {
    text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, NOTIZ_MAX);
    if (!text) return data;
    if (notizenOf(data, id).some(function (n) { return n.text === text; })) return data;
    const n = { id: 'n' + uuid().replace(/-/g, '').slice(0, 12), t: now, text: text };
    if (quelle) n.quelle = quelle;
    return putNotiz(data, id, n, now);
  }
  /* setzt eine Notiz (neu oder wiederhergestellt) */
  function putNotiz(data, id, n, now) {
    const notizen = Object.assign({}, data.notizen);
    const list = (notizen[id] || []).filter(function (x) { return x.id !== n.id; });
    list.push(n);
    list.sort(function (x, y) { return x.t < y.t ? -1 : x.t > y.t ? 1 : 0; });
    notizen[id] = list;
    return Object.assign({}, data, { notizen: notizen, updated: now });
  }
  /* Löschen: der Text verschwindet, nur die Kennung bleibt (damit das Zusammenführen sie nicht zurückholt) */
  function removeNotiz(data, id, noteId, now) {
    const alt = ((data.notizen || {})[id] || []).find(function (x) { return x.id === noteId; });
    if (!alt) return data;
    return putNotiz(data, id, { id: noteId, t: alt.t, del: true }, now);
  }

  /* Gemeinsame Datei: neueste Änderung gewinnt (so kann man bewusst zurückstellen). */
  function mergeNewest(a, b) {
    return mergeWith(a, b, function (x, y) {
      if (x.t === y.t) return x.s >= y.s ? x : y;
      return x.t > y.t ? x : y;
    });
  }

  /* Knopf «Zusammenführen»: höhere Stufe gewinnt; bei gleicher Stufe zählt das frühere Datum. */
  function mergeHigher(a, b) {
    return mergeWith(a, b, function (x, y) {
      if (x.s !== y.s) return x.s > y.s ? x : y;
      return x.t <= y.t ? x : y;
    });
  }

  /* ---------- Kinder ---------- */
  function kidId() { return 'c' + uuid().replace(/-/g, '').slice(0, 12); }

  function activeKinder(data) {
    return (data.kinder || []).filter(function (k) { return !k.deleted; })
      .sort(function (x, y) { return x.name.localeCompare(y.name, 'de', { sensitivity: 'base' }); });
  }

  function addKinder(data, names, now) {
    const added = [];
    names.forEach(function (n) {
      const name = String(n || '').replace(/\s+/g, ' ').trim();
      if (!name) return;
      added.push({ id: kidId(), name: name, t: now });
    });
    return { data: Object.assign({}, data, { kinder: (data.kinder || []).concat(added), updated: now }), added: added };
  }

  function renameKind(data, id, name, now) {
    const kinder = (data.kinder || []).map(function (k) {
      return k.id === id ? Object.assign({}, k, { name: String(name).replace(/\s+/g, ' ').trim(), t: now }) : k;
    });
    return Object.assign({}, data, { kinder: kinder, updated: now });
  }

  function removeKind(data, id, now) {
    const kinder = (data.kinder || []).map(function (k) {
      return k.id === id ? { id: k.id, name: '', deleted: true, t: now } : k;
    });
    const kstatus = Object.assign({}, data.kstatus);
    delete kstatus[id];
    return Object.assign({}, data, { kinder: kinder, kstatus: kstatus, updated: now });
  }

  function getKindStatus(data, kid, id) {
    const m = data && data.kstatus && data.kstatus[kid];
    const e = m && m[id];
    return e ? e.s : NEUTRAL;
  }

  function setKindStatusMany(data, kids, id, s, now) {
    const kstatus = Object.assign({}, data.kstatus);
    kids.forEach(function (kid) {
      const m = Object.assign({}, kstatus[kid]);
      m[id] = { s: s, t: now };
      kstatus[kid] = m;
    });
    return Object.assign({}, data, { kstatus: kstatus, updated: now });
  }

  function setKindStatus(data, kid, id, s, now) { return setKindStatusMany(data, [kid], id, s, now); }

  function count(values) {
    const r = { neutral: 0, offen: 0, bearbeitet: 0, gefestigt: 0, total: values.length };
    values.forEach(function (s) {
      if (s === GEFESTIGT) r.gefestigt++; else if (s === BEARBEITET) r.bearbeitet++; else if (s === OFFEN) r.offen++; else r.neutral++;
    });
    return r;
  }

  function kindSummary(data, id) {
    return count(activeKinder(data).map(function (k) { return getKindStatus(data, k.id, id); }));
  }

  function progressKind(ids, data, kid) {
    return count(ids.map(function (id) { return getKindStatus(data, kid, id); }));
  }

  function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  /* Welche Namen (oder Namensteile) der Kinder stehen im Text? Nur ganze Wörter, Gross/klein egal. */
  function namesInText(text, kinder) {
    const found = [];
    const t = String(text || '');
    (kinder || []).forEach(function (k) {
      if (k.deleted || !k.name) return;
      k.name.split(/[\s,;]+/).forEach(function (part) {
        const w = part.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
        if (w.length < 2) return;
        const re = new RegExp('(^|[^\\p{L}])' + escapeRe(w) + '(?![\\p{L}])', 'iu');
        if (re.test(t) && found.indexOf(w) < 0) found.push(w);
      });
    });
    return found;
  }

  function progress(ids, data) {
    return count(ids.map(function (id) { return getStatus(data, id); }));
  }

  /* ---------- ZIP ---------- */
  let CRC_TABLE = null;
  function crc32(bytes) {
    if (!CRC_TABLE) {
      CRC_TABLE = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
        CRC_TABLE[n] = c >>> 0;
      }
    }
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function dosTime(d) {
    return {
      time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
      date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()
    };
  }

  function zipStore(files, when) {
    const enc = new TextEncoder();
    const dt = dosTime(when || new Date());
    const parts = [], central = [];
    let offset = 0;
    files.forEach(function (f) {
      const name = enc.encode(f.name);
      const crc = crc32(f.data);
      const local = new Uint8Array(30 + name.length);
      const v = new DataView(local.buffer);
      v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x0800, true);
      v.setUint16(8, 0, true); v.setUint16(10, dt.time, true); v.setUint16(12, dt.date, true);
      v.setUint32(14, crc, true); v.setUint32(18, f.data.length, true); v.setUint32(22, f.data.length, true);
      v.setUint16(26, name.length, true); v.setUint16(28, 0, true);
      local.set(name, 30);
      const cen = new Uint8Array(46 + name.length);
      const w = new DataView(cen.buffer);
      w.setUint32(0, 0x02014b50, true); w.setUint16(4, 20, true); w.setUint16(6, 20, true);
      w.setUint16(8, 0x0800, true); w.setUint16(10, 0, true); w.setUint16(12, dt.time, true);
      w.setUint16(14, dt.date, true); w.setUint32(16, crc, true); w.setUint32(20, f.data.length, true);
      w.setUint32(24, f.data.length, true); w.setUint16(28, name.length, true);
      w.setUint32(42, offset, true);
      cen.set(name, 46);
      parts.push(local, f.data); central.push(cen);
      offset += local.length + f.data.length;
    });
    const cenSize = central.reduce(function (n, c) { return n + c.length; }, 0);
    const end = new Uint8Array(22);
    const e = new DataView(end.buffer);
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, cenSize, true); e.setUint32(16, offset, true);
    const all = parts.concat(central, [end]);
    const out = new Uint8Array(all.reduce(function (n, c) { return n + c.length; }, 0));
    let p = 0;
    all.forEach(function (c) { out.set(c, p); p += c.length; });
    return out;
  }

  async function inflateRaw(bytes) {
    if (typeof DecompressionStream === 'undefined') throw new Error('Diese Datei ist gepackt und kann in diesem Browser nicht gelesen werden.');
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function unzip(bytes) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let eocd = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
      if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('kein ZIP');
    const count = v.getUint16(eocd + 10, true);
    let p = v.getUint32(eocd + 16, true);
    const dec = new TextDecoder();
    const files = [];
    for (let k = 0; k < count; k++) {
      if (v.getUint32(p, true) !== 0x02014b50) throw new Error('kein ZIP');
      const method = v.getUint16(p + 10, true);
      const csize = v.getUint32(p + 20, true);
      const nlen = v.getUint16(p + 28, true), xlen = v.getUint16(p + 30, true), clen = v.getUint16(p + 32, true);
      const lofs = v.getUint32(p + 42, true);
      const name = dec.decode(bytes.subarray(p + 46, p + 46 + nlen));
      const start = lofs + 30 + v.getUint16(lofs + 26, true) + v.getUint16(lofs + 28, true);
      const raw = bytes.subarray(start, start + csize);
      let data;
      if (method === 0) data = raw.slice();
      else if (method === 8) data = await inflateRaw(raw);
      else throw new Error('Packverfahren nicht unterstützt');
      files.push({ name: name, data: data });
      p += 46 + nlen + xlen + clen;
    }
    return files;
  }

  const LIESMICH = 'KPAL – KITS-Pass-Klassendatei\n\n' +
    'Diese Datei enthält den Stand einer Klasse im KITS-Pass.\n' +
    'Öffnen mit der KPAL-App: Zahnrad oben rechts > Klassendatei öffnen.\n';
  const SENSIBEL = '\nAchtung: Diese Datei enthält Namen von Kindern und ihren Stand im KITS-Pass. ' +
    'Bewahre sie nur an Orten der Schule auf, gib sie nur an Lehrpersonen weiter, die sie brauchen, ' +
    'und lösche sie, wenn sie nicht mehr gebraucht wird.\n';

  function encodeKpal(data) {
    const enc = new TextEncoder();
    const hatKinder = (data.kinder || []).some(function (k) { return !k.deleted; });
    const info = data.enc ? LIESMICH + '\nDiese Datei ist verschlüsselt. Ohne das Passwort der Klasse kann sie niemand öffnen. ' +
      'Wer das Passwort vergessen hat, öffnet sie mit dem Notfallschlüssel der Klasse.\n' : LIESMICH + (hatKinder ? SENSIBEL : '');
    return zipStore([
      { name: 'kpal.json', data: enc.encode(JSON.stringify(data, null, 1)) },
      { name: 'LIESMICH.txt', data: enc.encode(info) }
    ], new Date(data.updated || Date.now()));
  }

  /* ---------- Datei eines einzelnen Kindes (.kpalk) ---------- */
  const KIND_FORMAT = 'kpal-kind';

  function exportKind(data, kid, now) {
    const k = (data.kinder || []).find(function (x) { return x.id === kid && !x.deleted; });
    if (!k) throw new Error('Dieses Kind gibt es in der Klasse nicht.');
    return {
      format: KIND_FORMAT, version: VERSION, exportiert: now,
      kind: { id: k.id, name: k.name },
      herkunft: { klasse: data.klasse.name, schuljahr: data.klasse.schuljahr || '' },
      kstatus: JSON.parse(JSON.stringify((data.kstatus || {})[kid] || {}))
    };
  }

  function encodeKind(e) {
    const enc = new TextEncoder();
    const info = 'KPAL – Datei eines einzelnen Kindes\n\n' +
      (e.enc ? 'Diese Datei ist verschlüsselt. Zum Öffnen braucht es das Passwort, das die abgebende Lehrperson gesetzt hat.\n'
        : 'Diese Datei enthält den Namen von ' + e.kind.name + ' und den Stand im KITS-Pass.\n') +
      'Übernehmen mit der KPAL-App: oben auf die Klasse klicken > Kind aus Datei übernehmen.\n' + SENSIBEL;
    return zipStore([
      { name: 'kind.json', data: enc.encode(JSON.stringify(e, null, 1)) },
      { name: 'LIESMICH.txt', data: enc.encode(info) }
    ], new Date(e.exportiert || Date.now()));
  }

  async function readJsonFromZip(bytes) {
    let files;
    try { files = await unzip(bytes); } catch (e) { return null; }
    const out = {};
    for (const f of files) {
      if (f.name === 'kpal.json' || f.name === 'kind.json') {
        try { out[f.name] = JSON.parse(new TextDecoder().decode(f.data)); } catch (e) { out[f.name] = null; }
      }
    }
    return out;
  }

  async function decodeKind(bytes) {
    const j = await readJsonFromZip(bytes);
    if (j && j['kpal.json'] && !j['kind.json']) throw new Error('Das ist eine Klassendatei, keine Datei eines einzelnen Kindes. Öffne sie über das Zahnrad oben rechts > Klassendatei öffnen.');
    const e = j && j['kind.json'];
    if (e && e.format === KIND_FORMAT && e.enc && e.enc.ct) return e;
    if (!e || e.format !== KIND_FORMAT || !e.kind || !e.kind.id || !e.kind.name || typeof e.kstatus !== 'object') {
      throw new Error('Das ist keine KPAL-Datei eines Kindes.');
    }
    if (e.version > VERSION) throw new Error('Diese Datei stammt aus einer neueren KPAL-Version. Bitte die App aktualisieren.');
    return e;
  }

  function importKind(data, e, now) {
    const exists = (data.kinder || []).find(function (k) { return k.id === e.kind.id && !k.deleted; });
    let kinder = (data.kinder || []).filter(function (k) { return k.id !== e.kind.id; });
    kinder = kinder.concat([{ id: e.kind.id, name: exists ? exists.name : e.kind.name, t: now }]);
    const kstatus = Object.assign({}, data.kstatus);
    const mine = Object.assign({}, kstatus[e.kind.id]);
    Object.keys(e.kstatus).forEach(function (id) {
      const x = mine[id], y = e.kstatus[id];
      if (!x || y.s > x.s || (y.s === x.s && y.t < x.t)) mine[id] = y;
    });
    kstatus[e.kind.id] = mine;
    return { data: Object.assign({}, data, { kinder: kinder, kstatus: kstatus, updated: now }), mode: exists ? 'aktualisiert' : 'neu' };
  }

  function validate(d) {
    if (d && d.format === FORMAT && d.id && d.klasse && d.enc) {
      if (!d.enc.ct || !d.enc.iv) throw new Error('Die Klassendatei ist beschädigt.');
      if (d.enc.v === 2 ? !(d.enc.kid && d.enc.pw && d.enc.pw.ct && d.enc.pw.salt) : !d.enc.salt) throw new Error('Die Klassendatei ist beschädigt.');
      return d;
    }
    if (!d || d.format !== FORMAT || typeof d.status !== 'object' || !d.klasse || !d.id) {
      throw new Error('Das ist keine KPAL-Klassendatei.');
    }
    if (d.version > VERSION) throw new Error('Diese Klassendatei stammt aus einer neueren KPAL-Version. Bitte die App aktualisieren.');
    if (!Array.isArray(d.kinder)) d.kinder = [];
    if (!d.kstatus || typeof d.kstatus !== 'object') d.kstatus = {};
    if (!d.notizen || typeof d.notizen !== 'object' || Array.isArray(d.notizen)) d.notizen = {};
    Object.keys(d.notizen).forEach(function (id) {
      const list = Array.isArray(d.notizen[id]) ? d.notizen[id] : [];
      d.notizen[id] = list.filter(function (n) { return n && typeof n.id === 'string' && typeof n.t === 'string' && (n.del === true || typeof n.text === 'string'); })
        .map(function (n) { return n.del ? { id: n.id, t: n.t, del: true } : { id: n.id, t: n.t, text: String(n.text).slice(0, NOTIZ_MAX), quelle: n.quelle === 'ki' ? 'ki' : undefined }; });
    });
    return d;
  }


  /* ---------- Verschlüsselung (Web Crypto: PBKDF2-SHA256 + AES-GCM 256) ---------- */
  const KDF_ITER = 600000;
  const subtle = function () {
    const c = root.crypto;
    if (!c || !c.subtle) throw new Error('Dieser Browser kann nicht verschlüsseln. Nimm Edge oder Chrome.');
    return c.subtle;
  };
  function b64(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function unb64(str) {
    const s = atob(str); const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  function newSalt() { return root.crypto.getRandomValues(new Uint8Array(16)); }

  async function deriveKey(password, salt, iter) {
    const base = await subtle().importKey('raw', new TextEncoder().encode(String(password)), 'PBKDF2', false, ['deriveKey']);
    return subtle().deriveKey({ name: 'PBKDF2', salt: salt, iterations: iter || KDF_ITER, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }

  async function seal(obj, key, salt, iter, aad) {
    const iv = root.crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: iv, additionalData: new TextEncoder().encode(aad) },
      key, new TextEncoder().encode(JSON.stringify(obj))));
    return { v: 1, kdf: 'PBKDF2-SHA256', iter: iter || KDF_ITER, salt: b64(salt), iv: b64(iv), ct: b64(ct) };
  }

  async function unseal(enc, key, aad) {
    let pt;
    try {
      pt = await subtle().decrypt({ name: 'AES-GCM', iv: unb64(enc.iv), additionalData: new TextEncoder().encode(aad) }, key, unb64(enc.ct));
    } catch (e) { throw new Error('Das Passwort stimmt nicht, oder die Datei ist beschädigt.'); }
    return JSON.parse(new TextDecoder().decode(pt));
  }

  function isEncrypted(o) { return !!(o && o.enc && o.enc.ct); }
  function saltOf(env) { return unb64(env.enc.salt); }

  /* ---------- Klassen: Klassenschlüssel, doppelt eingepackt ----------
     Version 2: Die Klasse ist mit einem zufälligen Klassenschlüssel verschlüsselt (AES-GCM 256).
     Dieser Klassenschlüssel liegt in der Datei zweimal eingepackt: mit dem Passwort (pw) und mit dem
     Notfallschlüssel (nf). Beide werden mit PBKDF2-SHA256 (600 000 Runden) zu einem Schlüssel.
     Version 1 (bis Alpha 0.6): direkt mit dem Passwort verschlüsselt; öffnet weiter und wird beim Entsperren umgestellt. */
  const NF_ZEICHEN = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; /* Crockford Base32: ohne I, L, O, U */
  const NF_LAENGE = 24; /* 24 Zeichen zu 5 Bit = 120 Bit */
  const MERKHILFE_MAX = 80;

  function newNotfallCode() {
    const bytes = root.crypto.getRandomValues(new Uint8Array(NF_LAENGE));
    let s = '';
    for (let i = 0; i < NF_LAENGE; i++) s += NF_ZEICHEN[bytes[i] & 31];
    return s.match(/.{4}/g).join('-');
  }
  /* Tippfehler verzeihen: klein, Leerzeichen, Striche, O statt 0, I oder L statt 1 */
  function normNotfall(code) {
    const s = String(code || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V');
    return s.length === NF_LAENGE ? s : '';
  }

  async function importDek(dek) {
    return subtle().importKey('raw', dek, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  }
  async function wrapDek(dek, secret, kid, art, iter) {
    const salt = newSalt();
    const kek = await deriveKey(secret, salt, iter || KDF_ITER);
    const iv = root.crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: iv, additionalData: new TextEncoder().encode('kpal-' + art + ':' + kid) }, kek, dek));
    return { kdf: 'PBKDF2-SHA256', iter: iter || KDF_ITER, salt: b64(salt), iv: b64(iv), ct: b64(ct) };
  }
  async function unwrapDek(w, secret, kid, art, fehler) {
    const kek = await deriveKey(secret, unb64(w.salt), w.iter);
    try {
      return new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: unb64(w.iv), additionalData: new TextEncoder().encode('kpal-' + art + ':' + kid) }, kek, unb64(w.ct)));
    } catch (e) { throw new Error(fehler); }
  }

  function cleanMerkhilfe(t) { return String(t || '').replace(/\s+/g, ' ').trim().slice(0, MERKHILFE_MAX); }

  /* Neue Schlüssel für eine Klasse: Klassenschlüssel, mit dem Passwort eingepackt */
  async function createKeys(password, opts) {
    opts = opts || {};
    const dek = root.crypto.getRandomValues(new Uint8Array(32));
    const kid = b64(root.crypto.getRandomValues(new Uint8Array(12)));
    return { v: 2, kid: kid, dek: dek, key: await importDek(dek), iter: opts.iter || KDF_ITER,
      pw: await wrapDek(dek, password, kid, 'pw', opts.iter), nf: null, merkhilfe: cleanMerkhilfe(opts.merkhilfe) };
  }
  /* Neuer Notfallschlüssel: der alte wird damit ungültig */
  async function addNotfall(keys, datum) {
    const code = newNotfallCode();
    const nf = await wrapDek(keys.dek, normNotfall(code), keys.kid, 'nf', keys.iter);
    nf.erstellt = datum || new Date().toISOString();
    return { keys: Object.assign({}, keys, { nf: nf }), code: code };
  }
  async function setPassword(keys, password) {
    return Object.assign({}, keys, { pw: await wrapDek(keys.dek, password, keys.kid, 'pw', keys.iter) });
  }
  function setMerkhilfe(keys, text) { return Object.assign({}, keys, { merkhilfe: cleanMerkhilfe(text) }); }

  function keyIdOf(env) { return env.enc.v === 2 ? env.enc.kid : 'v1:' + env.enc.salt; }
  function hasNotfall(env) { return !!(env && env.enc && env.enc.v === 2 && env.enc.nf && env.enc.nf.ct); }
  function merkhilfeOf(env) { return env && typeof env.merkhilfe === 'string' ? cleanMerkhilfe(env.merkhilfe) : ''; }

  /* Nur Kennung, Klassenname, Daten und die Merkhilfe bleiben lesbar, alles andere (Kinder, Stand) ist verschlüsselt. */
  async function encryptClass(data, keys) {
    const iv = root.crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv: iv, additionalData: new TextEncoder().encode('kpal:' + data.id) },
      keys.key, new TextEncoder().encode(JSON.stringify(data))));
    const enc = { v: 2, kid: keys.kid, iv: b64(iv), ct: b64(ct), pw: keys.pw };
    if (keys.nf) enc.nf = keys.nf;
    /* Klassenname und Schuljahr stehen nur verschlüsselt drin; die Daten (erstellt, geändert) braucht der Abgleich */
    const env = {
      format: FORMAT, version: VERSION, id: data.id,
      klasse: { name: '', schuljahr: '' },
      created: data.created, updated: data.updated, enc: enc
    };
    if (keys.merkhilfe) env.merkhilfe = keys.merkhilfe;
    return env;
  }

  /* Version 1, nur noch zum Lesen alter Dateien (und für Tests) */
  async function encryptClassV1(data, key, salt, iter) {
    return {
      format: FORMAT, version: VERSION, id: data.id,
      klasse: { name: data.klasse.name, schuljahr: data.klasse.schuljahr || '' },
      created: data.created, updated: data.updated,
      enc: await seal(data, key, salt, iter, 'kpal:' + data.id)
    };
  }

  async function decryptClass(env, keys) {
    let d;
    if (env.enc.v === 2) {
      if (!keys || keys.kid !== env.enc.kid) throw new Error('Die Klassendatei hat ein anderes Passwort.');
      d = await unseal(env.enc, keys.key, 'kpal:' + env.id);
    } else {
      const alt = keys && keys.alt;
      if (!alt || alt.kid !== keyIdOf(env)) throw new Error('Die Klassendatei hat ein anderes Passwort.');
      d = await unseal(env.enc, alt.key, 'kpal:' + env.id);
    }
    if (!d || d.id !== env.id) throw new Error('Das Passwort stimmt nicht, oder die Datei ist beschädigt.');
    return validate(d);
  }

  function keysFromEnv(env, dek, key) {
    return { v: 2, kid: env.enc.kid, dek: dek, key: key, iter: env.enc.pw.iter, pw: env.enc.pw, nf: env.enc.nf || null, merkhilfe: merkhilfeOf(env) };
  }

  /* Mit Passwort öffnen. Alte Dateien (Version 1) bekommen dabei neue Schlüssel: migriert = true. */
  async function unlockClass(env, password, opts) {
    if (env.enc.v === 2) {
      const dek = await unwrapDek(env.enc.pw, password, env.enc.kid, 'pw', 'Das Passwort stimmt nicht, oder die Datei ist beschädigt.');
      const keys = keysFromEnv(env, dek, await importDek(dek));
      return { data: await decryptClass(env, keys), keys: keys, migriert: false };
    }
    const key = await deriveKey(password, saltOf(env), env.enc.iter);
    const d = await unseal(env.enc, key, 'kpal:' + env.id);
    if (!d || d.id !== env.id) throw new Error('Das Passwort stimmt nicht, oder die Datei ist beschädigt.');
    const keys = await createKeys(password, { iter: opts && opts.iter });
    keys.alt = { kid: keyIdOf(env), key: key };
    return { data: validate(d), keys: keys, migriert: true };
  }

  /* Mit dem Notfallschlüssel öffnen (danach ein neues Passwort setzen) */
  async function unlockWithNotfall(env, code) {
    if (!hasNotfall(env)) throw new Error('Für diese Klasse gibt es keinen Notfallschlüssel.');
    const norm = normNotfall(code);
    if (!norm) throw new Error('Der Notfallschlüssel hat 24 Zeichen, zum Beispiel ' + 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ12' + '.');
    const dek = await unwrapDek(env.enc.nf, norm, env.enc.kid, 'nf', 'Dieser Notfallschlüssel passt nicht zu dieser Klasse.');
    const keys = keysFromEnv(env, dek, await importDek(dek));
    return { data: await decryptClass(env, keys), keys: keys };
  }

  async function encryptKind(e, password, iter) {
    const salt = newSalt();
    const key = await deriveKey(password, salt, iter);
    return { format: KIND_FORMAT, version: VERSION, exportiert: e.exportiert, enc: await seal(e, key, salt, iter, 'kpal-kind') };
  }

  async function decryptKind(env, password) {
    const key = await deriveKey(password, saltOf(env), env.enc.iter);
    const e = await unseal(env.enc, key, 'kpal-kind');
    if (!e || e.format !== KIND_FORMAT || !e.kind) throw new Error('Das ist keine KPAL-Datei eines Kindes.');
    return e;
  }

  async function decodeKpal(bytes) {
    const j = await readJsonFromZip(bytes);
    if (j && j['kind.json'] && !j['kpal.json']) throw new Error('Das ist die Datei eines einzelnen Kindes. Übernimm sie so: oben auf die Klasse klicken > Kind aus Datei übernehmen.');
    if (!j || !('kpal.json' in j)) throw new Error('Das ist keine KPAL-Klassendatei.');
    if (!j['kpal.json']) throw new Error('Die Klassendatei ist beschädigt.');
    return validate(j['kpal.json']);
  }

  /* ---------- Stärke eines Passworts (grobe Schätzung, ohne fremde Bibliothek) ----------
     Mindestens 12 Zeichen. Bekannte Wörter (Klassenname, Schuljahr, Namen, häufige Wörter),
     Wiederholungen und Folgen (abc, 123, qwertz) zählen fast nichts. */
  const PW_MIN = 12, PW_BITS_OK = 40, PW_BITS_STARK = 60;
  const PW_HAEUFIG = ['passwort', 'password', 'kennwort', 'hallo', 'schule', 'schulhaus', 'klasse', 'lehrer', 'lehrerin', 'lehrperson',
    'kpal', 'kits', 'pass', 'zuerich', 'zurich', 'zürich', 'schweiz', 'altstetten', 'altstetterstrasse', 'sommer', 'winter', 'herbst',
    'fruehling', 'frühling', 'sonne', 'katze', 'hund', 'fussball', 'admin', 'test', 'geheim', 'qwertz', 'qwerty', 'asdf', 'willkommen',
    'januar', 'februar', 'maerz', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
  const PW_FOLGEN = ['abcdefghijklmnopqrstuvwxyz', '01234567890', 'qwertzuiopü', 'asdfghjklöä', 'yxcvbnm', 'qwertyuiop', 'zxcvbnm'];
  function passwortStaerke(pw, kontext) {
    pw = String(pw || '');
    const r = { ok: false, stufe: 0, bits: 0, grund: '' };
    if (!pw) { r.grund = 'leer'; return r; }
    let rest = pw.toLowerCase(), woerter = 0;
    const gefunden = [];
    const liste = (kontext || []).map(function (w) { return String(w || '').toLowerCase().trim(); })
      .reduce(function (a, w) { return a.concat([w], w.split(/[\s\/,.\-_]+/)); }, [])
      .filter(function (w) { return w.length >= 2; })
      .concat(PW_HAEUFIG)
      .sort(function (a, b) { return b.length - a.length; });
    liste.forEach(function (w) {
      if (rest.indexOf(w) < 0) return;
      rest = rest.split(w).join('\u0001');
      woerter++;
      if ((kontext || []).some(function (k) { return String(k || '').toLowerCase().indexOf(w) >= 0; })) gefunden.push(w);
    });
    /* Wiederholungen (aaaa, 1212) und Folgen (abcd, 4321, qwertz) */
    rest = rest.replace(/(.+?)\1+/g, '$1');
    PW_FOLGEN.forEach(function (f) {
      const rf = f.split('').reverse().join('');
      for (let n = f.length; n >= 3; n--) {
        for (let i = 0; i + n <= f.length; i++) {
          [f.slice(i, i + n), rf.slice(i, i + n)].forEach(function (t) { if (rest.indexOf(t) >= 0) rest = rest.split(t).join(t[0]); });
        }
      }
    });
    rest = rest.replace(/\u0001/g, '');
    let set = 0;
    if (/[a-z]/.test(pw)) set += 26;
    if (/[A-Z]/.test(pw)) set += 26;
    if (/[0-9]/.test(pw)) set += 10;
    if (/[^A-Za-z0-9]/.test(pw)) set += 33;
    r.bits = Math.round(Array.from(rest).length * Math.log2(Math.max(set, 10)) + woerter * 5);
    if (Array.from(pw).length < PW_MIN) { r.grund = 'kurz'; r.stufe = r.bits >= PW_BITS_OK ? 1 : 0; return r; }
    if (r.bits < PW_BITS_OK) { r.grund = gefunden.length ? 'kontext' : 'einfach'; r.stufe = 1; return r; }
    r.ok = true;
    r.stufe = r.bits >= PW_BITS_STARK ? 3 : 2;
    return r;
  }

  const api = {
    PW_MIN, passwortStaerke,
    NEUTRAL, OFFEN, BEARBEITET, GEFESTIGT, nextStatus, newClass, getStatus, setStatus,
    NOTIZ_MAX, notizenOf, addNotiz, putNotiz, removeNotiz,
    mergeNewest, mergeHigher, progress, crc32, zipStore, unzip, encodeKpal, decodeKpal, validate,
    activeKinder, addKinder, renameKind, removeKind, getKindStatus, setKindStatus, setKindStatusMany,
    kindSummary, progressKind, namesInText, exportKind, encodeKind, decodeKind, importKind,
    KDF_ITER, newSalt, deriveKey, encryptClass, decryptClass, unlockClass, encryptKind, decryptKind, isEncrypted, saltOf,
    createKeys, addNotfall, setPassword, setMerkhilfe, unlockWithNotfall, keyIdOf, hasNotfall, merkhilfeOf, normNotfall, MERKHILFE_MAX,
    _encryptClassV1: encryptClassV1
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KPAL = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
