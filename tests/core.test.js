const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const K = require('../app/core.js');

const T1 = '2026-12-18T10:00:00.000Z';
const T2 = '2026-12-18T11:00:00.000Z';
const T3 = '2026-12-18T12:00:00.000Z';

test('Klick schaltet nicht markiert -> Kreuz -> Welle -> Haken -> nicht markiert', () => {
  assert.equal(K.NEUTRAL, -1);
  assert.equal(K.nextStatus(K.NEUTRAL), 0);
  assert.equal(K.nextStatus(0), 1);
  assert.equal(K.nextStatus(1), 2);
  assert.equal(K.nextStatus(2), K.NEUTRAL);
});

test('neue Klasse hat Name, Schuljahr, eigene ID und keinen Stand', () => {
  const a = K.newClass({ name: '3b', schuljahr: '2026/27' }, T1);
  const b = K.newClass({ name: '3b', schuljahr: '2026/27' }, T1);
  assert.equal(a.format, 'kpal');
  assert.equal(a.klasse.name, '3b');
  assert.notEqual(a.id, b.id);
  assert.deepEqual(a.status, {});
  assert.equal(K.getStatus(a, 'Z2.1-1.1-1'), K.NEUTRAL);
});

test('setStatus speichert Stufe und Zeit, ohne das Original zu verändern', () => {
  const a = K.newClass({ name: '3b' }, T1);
  const b = K.setStatus(a, 'Z2.1-1.1-1', 1, T2);
  assert.equal(K.getStatus(a, 'Z2.1-1.1-1'), K.NEUTRAL);
  assert.equal(K.getStatus(b, 'Z2.1-1.1-1'), 1);
  assert.equal(b.status['Z2.1-1.1-1'].t, T2);
  assert.equal(b.updated, T2);
});

test('Zusammenführen: höhere Stufe gewinnt (Beispiel aus dem Gespräch)', () => {
  let a = K.newClass({ name: '3b' }, T1);
  a = K.setStatus(a, 'k3', 2, T1);
  a = K.setStatus(a, 'k4', 2, T1);
  let b = { ...K.newClass({ name: '3b' }, T1), id: a.id };
  b = K.setStatus(b, 'k4', 1, T2);
  b = K.setStatus(b, 'k5', 2, T2);
  const m = K.mergeHigher(a, b);
  assert.equal(K.getStatus(m, 'k3'), 2);
  assert.equal(K.getStatus(m, 'k4'), 2);
  assert.equal(K.getStatus(m, 'k5'), 2);
  assert.equal(m.id, a.id);
});

test('Zusammenführen höhere Stufe: zurückgestellt (offen) verliert gegen gelb', () => {
  let a = K.newClass({ name: '3b' }, T1);
  a = K.setStatus(a, 'k1', 0, T3);
  let b = K.setStatus(a, 'k1', 1, T1);
  b = { ...b, status: { k1: { s: 1, t: T1 } } };
  assert.equal(K.getStatus(K.mergeHigher(a, b), 'k1'), 1);
});

test('Gemeinsame Datei: neueste Änderung gewinnt, auch beim Zurückstellen', () => {
  let a = K.newClass({ name: '3b' }, T1);
  a = K.setStatus(a, 'k1', 2, T1);
  let b = K.setStatus(a, 'k1', 0, T2);
  b = K.setStatus(b, 'k2', 1, T2);
  let c = K.setStatus(a, 'k3', 1, T3);
  const m = K.mergeNewest(c, b);
  assert.equal(K.getStatus(m, 'k1'), 0);
  assert.equal(K.getStatus(m, 'k2'), 1);
  assert.equal(K.getStatus(m, 'k3'), 1);
});

test('Fortschritt zählt nicht markiert, offen, bearbeitet, gefestigt', () => {
  let a = K.newClass({ name: '3b' }, T1);
  a = K.setStatus(a, 'k1', 1, T1);
  a = K.setStatus(a, 'k2', 2, T1);
  a = K.setStatus(a, 'k3', 0, T1);
  a = K.setStatus(a, 'k5', K.NEUTRAL, T1);
  assert.deepEqual(K.progress(['k1', 'k2', 'k3', 'k4', 'k5'], a),
    { neutral: 2, offen: 1, bearbeitet: 1, gefestigt: 1, total: 5 });
});

test('Zurück auf nicht markiert: gemeinsame Datei übernimmt das Zurückstellen, Zusammenführen nicht', () => {
  let a = K.newClass({ name: '3b' }, T1);
  a = K.setStatus(a, 'k1', 2, T1);
  const b = K.setStatus(a, 'k1', K.NEUTRAL, T2);
  assert.equal(b.status.k1.s, K.NEUTRAL);
  assert.equal(K.getStatus(K.mergeNewest(a, b), 'k1'), K.NEUTRAL);
  assert.equal(K.getStatus(K.mergeNewest(b, a), 'k1'), K.NEUTRAL);
  assert.equal(K.getStatus(K.mergeHigher(b, a), 'k1'), 2);
  /* Kreuz gewinnt beim Zusammenführen gegen nicht markiert */
  const c = K.setStatus(K.newClass({ name: '3b' }, T1), 'k2', 0, T1);
  assert.equal(K.getStatus(K.mergeHigher(b, c), 'k2'), 0);
});

test('crc32 stimmt mit bekanntem Wert', () => {
  assert.equal(K.crc32(new TextEncoder().encode('123456789')), 0xCBF43926);
});

test('.kpal-Datei: schreiben und wieder lesen ergibt dieselben Daten', async () => {
  let a = K.newClass({ name: 'Kindergarten Sonne', schuljahr: '2026/27' }, T1);
  a = K.setStatus(a, 'Z1.1-1.1-1', 2, T2);
  const bytes = K.encodeKpal(a);
  const back = await K.decodeKpal(bytes);
  assert.deepEqual(back, a);
});

test('.kpal-Datei ist ein gültiges ZIP mit kpal.json', () => {
  const a = K.newClass({ name: '5a', schuljahr: '2026/27' }, T1);
  const p = '/tmp/kpal-test.kpal';
  fs.writeFileSync(p, K.encodeKpal(a));
  const out = execFileSync('python3', ['-I', '-c',
    'import zipfile,json,sys;z=zipfile.ZipFile(sys.argv[1]);print(z.testzip());print(json.loads(z.read("kpal.json"))["klasse"]["name"])', p]).toString();
  assert.equal(out.trim().split('\n')[0], 'None');
  assert.equal(out.trim().split('\n')[1], '5a');
});

test('.kpal-Datei, die mit einem normalen ZIP-Programm gepackt wurde, wird gelesen', async () => {
  const a = K.newClass({ name: '6c' }, T1);
  const p = '/tmp/kpal-deflate.kpal';
  execFileSync('python3', ['-I', '-c',
    'import zipfile,sys;z=zipfile.ZipFile(sys.argv[1],"w",zipfile.ZIP_DEFLATED);z.writestr("kpal.json",sys.argv[2]);z.close()',
    p, JSON.stringify(a)]);
  const back = await K.decodeKpal(new Uint8Array(fs.readFileSync(p)));
  assert.equal(back.klasse.name, '6c');
});

test('falsche Datei gibt eine verständliche Fehlermeldung', async () => {
  await assert.rejects(K.decodeKpal(new TextEncoder().encode('hallo')), /keine KPAL-Klassendatei/);
});

/* ---------- Kinder ---------- */
test('Kinder hinzufügen: leere Zeilen weg, sortiert nach Name, eigene IDs', () => {
  let a = K.newClass({ name: '3b' }, T1);
  const r = K.addKinder(a, ['  Lena ', '', 'Ömer', 'Ben'], T2);
  a = r.data;
  assert.deepEqual(K.activeKinder(a).map(k => k.name), ['Ben', 'Lena', 'Ömer']);
  assert.equal(r.added.length, 3);
  assert.equal(new Set(a.kinder.map(k => k.id)).size, 3);
});

test('Stand pro Kind ist unabhängig vom Stand der Klasse', () => {
  let a = K.addKinder(K.newClass({ name: '3b' }, T1), ['Lena', 'Ben'], T1).data;
  const [ben, lena] = K.activeKinder(a);
  a = K.setKindStatus(a, lena.id, 'Z2.1-1.1-1', 2, T2);
  assert.equal(K.getKindStatus(a, lena.id, 'Z2.1-1.1-1'), 2);
  assert.equal(K.getKindStatus(a, ben.id, 'Z2.1-1.1-1'), K.NEUTRAL);
  assert.equal(K.getStatus(a, 'Z2.1-1.1-1'), K.NEUTRAL);
  assert.deepEqual(K.kindSummary(a, 'Z2.1-1.1-1'), { neutral: 1, offen: 0, bearbeitet: 0, gefestigt: 1, total: 2 });
  assert.deepEqual(K.progressKind(['Z2.1-1.1-1', 'Z2.1-1.1-2'], a, lena.id), { neutral: 1, offen: 0, bearbeitet: 0, gefestigt: 1, total: 2 });
});

test('Alle Kinder auf einmal setzen', () => {
  let a = K.addKinder(K.newClass({ name: '3b' }, T1), ['A', 'B', 'C'], T1).data;
  a = K.setKindStatusMany(a, K.activeKinder(a).map(k => k.id), 'k1', 1, T2);
  assert.deepEqual(K.kindSummary(a, 'k1'), { neutral: 0, offen: 0, bearbeitet: 3, gefestigt: 0, total: 3 });
});

test('Kind entfernen löscht Name und Stand, Umbenennen ändert nur den Namen', () => {
  let a = K.addKinder(K.newClass({ name: '3b' }, T1), ['Lena', 'Ben'], T1).data;
  const lena = K.activeKinder(a).find(k => k.name === 'Lena');
  a = K.setKindStatus(a, lena.id, 'k1', 2, T1);
  a = K.renameKind(a, lena.id, 'Lena M.', T2);
  assert.equal(K.activeKinder(a).find(k => k.id === lena.id).name, 'Lena M.');
  a = K.removeKind(a, lena.id, T3);
  assert.deepEqual(K.activeKinder(a).map(k => k.name), ['Ben']);
  assert.ok(!JSON.stringify(a).includes('Lena'));
  assert.equal(a.kstatus[lena.id], undefined);
});

test('Zusammenführen höhere Stufe gilt auch pro Kind; neue Kinder kommen dazu', () => {
  let a = K.addKinder(K.newClass({ name: '3b' }, T1), ['Lena'], T1).data;
  const lena = a.kinder[0];
  a = K.setKindStatus(a, lena.id, 'k1', 2, T1);
  let b = JSON.parse(JSON.stringify(a));
  b = K.setKindStatus(b, lena.id, 'k1', 1, T2);
  b = K.setKindStatus(b, lena.id, 'k2', 2, T2);
  b = K.addKinder(b, ['Ben'], T2).data;
  const m = K.mergeHigher(a, b);
  assert.equal(K.getKindStatus(m, lena.id, 'k1'), 2);
  assert.equal(K.getKindStatus(m, lena.id, 'k2'), 2);
  assert.deepEqual(K.activeKinder(m).map(k => k.name), ['Ben', 'Lena']);
});

test('Gemeinsame Datei: entferntes Kind bleibt entfernt, neueste Änderung pro Kind gewinnt', () => {
  let a = K.addKinder(K.newClass({ name: '3b' }, T1), ['Lena', 'Ben'], T1).data;
  const lena = a.kinder.find(k => k.name === 'Lena'), ben = a.kinder.find(k => k.name === 'Ben');
  let other = K.setKindStatus(a, lena.id, 'k1', 2, T2);
  other = K.setKindStatus(other, ben.id, 'k1', 2, T2);
  let mine = K.removeKind(a, lena.id, T3);
  mine = K.setKindStatus(mine, ben.id, 'k1', 0, T3);
  const m = K.mergeNewest(mine, other);
  assert.deepEqual(K.activeKinder(m).map(k => k.name), ['Ben']);
  assert.equal(K.getKindStatus(m, ben.id, 'k1'), 0);
  assert.equal(m.kstatus[lena.id], undefined);
  assert.ok(!JSON.stringify(m).includes('Lena'));
});

test('Namen der Kinder im Text werden gefunden, auch klein geschrieben, nur ganze Wörter', () => {
  let a = K.addKinder(K.newClass({ name: '3b' }, T1), ['Lena Muster', 'Ben', 'Ömer'], T1).data;
  assert.deepEqual(K.namesInText('Heute hat lena mit ömer sortiert.', a.kinder), ['Lena', 'Ömer']);
  assert.deepEqual(K.namesInText('Wir haben Benzin und Gelenke besprochen.', a.kinder), []);
  assert.deepEqual(K.namesInText('Familie Muster war da.', a.kinder), ['Muster']);
  assert.deepEqual(K.namesInText('Ohne Namen.', a.kinder), []);
});

test('Klassendatei mit Kindern: schreiben und lesen', async () => {
  let a = K.addKinder(K.newClass({ name: '3b' }, T1), ['Lena'], T1).data;
  a = K.setKindStatus(a, a.kinder[0].id, 'Z2.1-1.1-1', 1, T2);
  const back = await K.decodeKpal(K.encodeKpal(a));
  assert.deepEqual(back, a);
});

test('Alte Klassendatei ohne Kinder wird ergänzt', () => {
  const d = K.validate({ format: 'kpal', version: 1, id: 'x', klasse: { name: 'a' }, status: {} });
  assert.deepEqual(d.kinder, []);
  assert.deepEqual(d.kstatus, {});
});

/* ---------- Einzelnes Kind exportieren und übernehmen ---------- */
function klasseMitKindern() {
  let a = K.newClass({ name: '3b', schuljahr: '2026/27' }, T1);
  a = K.addKinder(a, ['Lena Muster', 'Ben'], T1).data;
  const lena = a.kinder.find(k => k.name === 'Lena Muster'), ben = a.kinder.find(k => k.name === 'Ben');
  a = K.setKindStatus(a, lena.id, 'Z2.1-1.1-1', 2, T2);
  a = K.setKindStatus(a, ben.id, 'Z2.1-1.1-2', 1, T2);
  a = K.setStatus(a, 'Z2.1-1.1-3', 2, T2);
  return { a, lena, ben };
}

test('Export eines Kindes enthält nur dieses Kind, nichts von den anderen', () => {
  const { a, lena } = klasseMitKindern();
  const e = K.exportKind(a, lena.id, T3);
  assert.equal(e.format, 'kpal-kind');
  assert.equal(e.kind.name, 'Lena Muster');
  assert.deepEqual(e.herkunft, { klasse: '3b', schuljahr: '2026/27' });
  assert.equal(e.kstatus['Z2.1-1.1-1'].s, 2);
  const txt = JSON.stringify(e);
  assert.ok(!txt.includes('Ben'));
  assert.ok(!txt.includes('Z2.1-1.1-3'), 'Stand der Klasse gehört nicht hinein');
});

test('Kinderdatei: schreiben und lesen', async () => {
  const { a, lena } = klasseMitKindern();
  const e = K.exportKind(a, lena.id, T3);
  assert.deepEqual(await K.decodeKind(K.encodeKind(e)), e);
});

test('Kinderdatei und Klassendatei werden nicht verwechselt', async () => {
  const { a, lena } = klasseMitKindern();
  await assert.rejects(K.decodeKpal(K.encodeKind(K.exportKind(a, lena.id, T3))), /einzelnen Kindes/);
  await assert.rejects(K.decodeKind(K.encodeKpal(a)), /Klassendatei/);
  await assert.rejects(K.decodeKind(new TextEncoder().encode('x')), /keine KPAL-Datei eines Kindes/);
});

test('Kind in eine andere Klasse übernehmen: neu, mit Stand', () => {
  const { a, lena } = klasseMitKindern();
  const e = K.exportKind(a, lena.id, T3);
  let b = K.addKinder(K.newClass({ name: '4a' }, T1), ['Mia'], T1).data;
  const r = K.importKind(b, e, T3);
  assert.equal(r.mode, 'neu');
  b = r.data;
  assert.deepEqual(K.activeKinder(b).map(k => k.name), ['Lena Muster', 'Mia']);
  assert.equal(K.getKindStatus(b, lena.id, 'Z2.1-1.1-1'), 2);
});

test('Gleiches Kind nochmals übernehmen: höhere Stufe gewinnt, kein Doppel', () => {
  const { a, lena } = klasseMitKindern();
  let b = K.importKind(K.newClass({ name: '4a' }, T1), K.exportKind(a, lena.id, T2), T2).data;
  b = K.setKindStatus(b, lena.id, 'Z2.2-1.1-1', 1, T3);
  const a2 = K.setKindStatus(a, lena.id, 'Z2.1-1.1-4', 2, T3);
  const r = K.importKind(b, K.exportKind(a2, lena.id, T3), T3);
  assert.equal(r.mode, 'aktualisiert');
  assert.equal(K.activeKinder(r.data).length, 1);
  assert.equal(K.getKindStatus(r.data, lena.id, 'Z2.1-1.1-4'), 2);
  assert.equal(K.getKindStatus(r.data, lena.id, 'Z2.2-1.1-1'), 1);
});

test('Liesmich der Klassendatei warnt, wenn Kinder drin sind', async () => {
  const { a } = klasseMitKindern();
  const files = await K.unzip(K.encodeKpal(a));
  const txt = new TextDecoder().decode(files.find(f => f.name === 'LIESMICH.txt').data);
  assert.match(txt, /Namen von Kindern/);
});

/* ---------- Verschlüsselung ---------- */
const FAST = 1000; /* schnelle Ableitung nur für Tests */
async function geheim(pw = 'Sonnenblume-2026', opts = {}) {
  const { a, lena } = klasseMitKindern();
  let keys = await K.createKeys(pw, Object.assign({ iter: FAST }, opts));
  let code = null;
  if (opts.notfall !== false) { const r = await K.addNotfall(keys); keys = r.keys; code = r.code; }
  return { a, lena, keys, code, env: await K.encryptClass(a, keys) };
}

test('Standard: mindestens 600 000 Runden für die Ableitung des Schlüssels', async () => {
  assert.ok(K.KDF_ITER >= 600000);
  const k = await K.createKeys('x'.repeat(8));
  assert.equal(k.pw.iter, K.KDF_ITER);
});

test('Verschlüsselte Klasse: keine Namen, kein Stand im Klartext, kein Schlüssel im Klartext', async () => {
  const { env, keys, code } = await geheim();
  const txt = JSON.stringify(env);
  assert.ok(K.isEncrypted(env));
  for (const w of ['Lena', 'Muster', 'Ben', 'Z2.1-1.1-1', 'kstatus', 'Sonnenblume', code, code.replace(/-/g, '')]) assert.ok(!txt.includes(w), 'Klartext: ' + w);
  /* auch Klassenname und Schuljahr nur verschlüsselt */
  assert.equal(env.klasse.name, '');
  assert.equal(env.klasse.schuljahr, '');
  assert.ok(!txt.includes('"3b"'));
  assert.equal(env.enc.v, 2);
  assert.equal(env.enc.kid, keys.kid);
  assert.ok(env.enc.pw.ct && env.enc.nf.ct);
});

test('Entschlüsseln mit richtigem Passwort ergibt dieselben Daten und dieselben Schlüssel', async () => {
  const { a, env, keys } = await geheim();
  const r = await K.unlockClass(env, 'Sonnenblume-2026');
  assert.deepEqual(r.data, a);
  assert.equal(r.migriert, false);
  assert.equal(r.keys.kid, keys.kid);
  assert.deepEqual(await K.decryptClass(env, r.keys), a);
});

test('Falsches Passwort wird erkannt', async () => {
  const { env } = await geheim();
  await assert.rejects(K.unlockClass(env, 'falsch-falsch'), /Passwort stimmt nicht/);
});

test('Veränderte Datei oder vertauschte Klassen-ID wird erkannt', async () => {
  const { env, keys } = await geheim();
  const t = JSON.parse(JSON.stringify(env));
  t.enc.ct = t.enc.ct.slice(0, -4) + (t.enc.ct.slice(-4) === 'AAAA' ? 'BBBB' : 'AAAA');
  await assert.rejects(K.decryptClass(t, keys), /Passwort stimmt nicht|beschädigt/);
  const u = JSON.parse(JSON.stringify(env)); u.id = 'andere-id';
  await assert.rejects(K.decryptClass(u, keys), /Passwort stimmt nicht|beschädigt/);
});

test('Jedes Speichern nutzt einen neuen Zufallswert (IV)', async () => {
  const { a, keys } = await geheim();
  const e1 = await K.encryptClass(a, keys), e2 = await K.encryptClass(a, keys);
  assert.notEqual(e1.enc.iv, e2.enc.iv);
  assert.notEqual(e1.enc.ct, e2.enc.ct);
});

test('Verschlüsselte Klassendatei: ZIP schreiben, lesen, Liesmich ohne Namen', async () => {
  const { a, env } = await geheim();
  const bytes = K.encodeKpal(env);
  const back = await K.decodeKpal(bytes);
  assert.ok(K.isEncrypted(back));
  assert.deepEqual((await K.unlockClass(back, 'Sonnenblume-2026')).data, a);
  const raw = new TextDecoder().decode(bytes);
  assert.ok(!raw.includes('Lena') && !raw.includes('Ben'));
  assert.match(raw, /verschlüsselt/);
});

/* ---------- Notfallschlüssel ---------- */
test('Notfallschlüssel: 24 Zeichen in 6 Vierergruppen, ohne verwechselbare Zeichen, jedes Mal anders', async () => {
  const { code } = await geheim();
  assert.match(code, /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){5}$/);
  const { code: c2 } = await geheim();
  assert.notEqual(code, c2);
});

test('Mit dem Notfallschlüssel öffnen, auch klein geschrieben, mit Leerzeichen und O statt 0', async () => {
  const { a, env, code } = await geheim();
  assert.ok(K.hasNotfall(env));
  assert.deepEqual((await K.unlockWithNotfall(env, code)).data, a);
  const locker = ' ' + code.toLowerCase().replace(/-/g, ' ').replace(/0/g, 'o') + ' ';
  assert.deepEqual((await K.unlockWithNotfall(env, locker)).data, a);
  await assert.rejects(K.unlockWithNotfall(env, 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ12'), /passt nicht/);
  await assert.rejects(K.unlockWithNotfall(env, 'zu-kurz'), /24 Zeichen/);
});

test('Nach dem Notfallschlüssel ein neues Passwort setzen: altes gilt nicht mehr, Notfallschlüssel weiter', async () => {
  const { a, env, code } = await geheim();
  const r = await K.unlockWithNotfall(env, code);
  const keys = await K.setPassword(r.keys, 'Neues-Passwort-77');
  const env2 = await K.encryptClass(r.data, keys);
  assert.deepEqual((await K.unlockClass(env2, 'Neues-Passwort-77')).data, a);
  await assert.rejects(K.unlockClass(env2, 'Sonnenblume-2026'), /Passwort stimmt nicht/);
  assert.deepEqual((await K.unlockWithNotfall(env2, code)).data, a);
  assert.equal(env2.enc.kid, env.enc.kid, 'gleicher Klassenschlüssel, darum passt die gemeinsame Datei weiter');
});

test('Neuer Notfallschlüssel: der alte gilt nicht mehr', async () => {
  const { a, env, keys, code } = await geheim();
  const r = await K.addNotfall(keys);
  const env2 = await K.encryptClass(a, r.keys);
  assert.deepEqual((await K.unlockWithNotfall(env2, r.code)).data, a);
  await assert.rejects(K.unlockWithNotfall(env2, code), /passt nicht/);
  assert.ok(r.keys.nf.erstellt);
  void env;
});

test('Ohne Notfallschlüssel: klare Meldung', async () => {
  const { env } = await geheim('Sonnenblume-2026', { notfall: false });
  assert.equal(K.hasNotfall(env), false);
  await assert.rejects(K.unlockWithNotfall(env, 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ12'), /keinen Notfallschlüssel/);
});

/* ---------- Merkhilfe ---------- */
test('Merkhilfe steht lesbar in der Datei, gekürzt, und bleibt beim Passwortwechsel', async () => {
  const { env, keys, a } = await geheim('Sonnenblume-2026', { merkhilfe: '  Name   meines ersten Velos  ' });
  assert.equal(env.merkhilfe, 'Name meines ersten Velos');
  assert.equal(K.merkhilfeOf(env), 'Name meines ersten Velos');
  const k2 = await K.setPassword(keys, 'Anderes-Passwort-1');
  assert.equal((await K.encryptClass(a, k2)).merkhilfe, 'Name meines ersten Velos');
  const k3 = K.setMerkhilfe(k2, 'x'.repeat(200));
  assert.equal(k3.merkhilfe.length, K.MERKHILFE_MAX);
  const k4 = K.setMerkhilfe(k2, '');
  assert.ok(!('merkhilfe' in (await K.encryptClass(a, k4))));
  assert.equal((await K.unlockClass(env, 'Sonnenblume-2026')).keys.merkhilfe, 'Name meines ersten Velos');
});

/* ---------- alte Dateien (Version 1) ---------- */
async function geheimV1(pw = 'Alt-Passwort-1') {
  const { a } = klasseMitKindern();
  const salt = K.newSalt();
  const key = await K.deriveKey(pw, salt, FAST);
  return { a, env: await K._encryptClassV1(a, key, salt, FAST) };
}

test('Alte Klassendatei (Version 1) öffnet mit dem Passwort und wird umgestellt', async () => {
  const { a, env } = await geheimV1();
  assert.equal(env.enc.v, 1);
  assert.equal(K.hasNotfall(env), false);
  const r = await K.unlockClass(env, 'Alt-Passwort-1', { iter: FAST });
  assert.deepEqual(r.data, a);
  assert.equal(r.migriert, true);
  /* die alte Datei lässt sich mit den neuen Schlüsseln noch lesen (gemeinsame Datei im OneDrive) */
  assert.deepEqual(await K.decryptClass(env, r.keys), a);
  const env2 = await K.encryptClass(a, r.keys);
  assert.equal(env2.enc.v, 2);
  assert.deepEqual((await K.unlockClass(env2, 'Alt-Passwort-1')).data, a);
  await assert.rejects(K.unlockClass(env, 'falsch-falsch'), /Passwort stimmt nicht/);
});

test('Andere Klasse oder anderer Schlüssel: decryptClass meldet es', async () => {
  const x = await geheim(), y = await geheim();
  await assert.rejects(K.decryptClass(x.env, y.keys), /anderes Passwort/);
  assert.notEqual(K.keyIdOf(x.env), K.keyIdOf(y.env));
});

test('Datei eines Kindes mit eigenem Passwort: kein Name im Klartext, falsches Passwort scheitert', async () => {
  const { a, lena } = klasseMitKindern();
  const env = await K.encryptKind(K.exportKind(a, lena.id, T3), 'Weitergabe-123', FAST);
  const bytes = K.encodeKind(env);
  assert.ok(!new TextDecoder().decode(bytes).includes('Lena'));
  const dec = await K.decodeKind(bytes);
  assert.ok(K.isEncrypted(dec));
  const e = await K.decryptKind(dec, 'Weitergabe-123');
  assert.equal(e.kind.name, 'Lena Muster');
  assert.equal(e.kstatus['Z2.1-1.1-1'].s, 2);
  await assert.rejects(K.decryptKind(dec, 'falsch-123'), /Passwort stimmt nicht/);
});

test('Passwort: mindestens 12 Zeichen, nichts aus der Klasse, keine einfachen Muster', () => {
  const ctx = ['4a', '2026/27', 'Lena Muster'];
  assert.equal(K.PW_MIN, 12);
  assert.equal(K.passwortStaerke('', ctx).grund, 'leer');
  assert.equal(K.passwortStaerke('Kurz-1!', ctx).grund, 'kurz');
  assert.equal(K.passwortStaerke('Passwort1234', ctx).ok, false);
  assert.equal(K.passwortStaerke('aaaaaaaaaaaaaaaa', ctx).ok, false);
  assert.equal(K.passwortStaerke('123456789012', ctx).ok, false);
  assert.equal(K.passwortStaerke('qwertz123456', ctx).ok, false);
  const lena = K.passwortStaerke('LenaMuster2026!', ctx);
  assert.equal(lena.ok, false); assert.equal(lena.grund, 'kontext');
  assert.equal(K.passwortStaerke('Klasse4a-2026/27', ctx).ok, false);
  const gut = K.passwortStaerke('Velo-Rot-Stern-Bach', ctx);
  assert.equal(gut.ok, true); assert.equal(gut.stufe, 3);
  assert.equal(K.passwortStaerke('korrekt Pferd Batterie Heftklammer', ctx).ok, true);
});

test('Notizen: hinzufügen, keine doppelten, löschen, zusammenführen', () => {
  let a = K.newClass({ name: '3b' }, T1);
  a = K.addNotiz(a, 'Z2.1-3.1-1', '  Mit Book Creator   ein E-Book gestaltet. ', T1, 'ki');
  assert.equal(K.notizenOf(a, 'Z2.1-3.1-1').length, 1);
  assert.equal(K.notizenOf(a, 'Z2.1-3.1-1')[0].text, 'Mit Book Creator ein E-Book gestaltet.');
  assert.equal(K.notizenOf(a, 'Z2.1-3.1-1')[0].quelle, 'ki');
  assert.equal(K.addNotiz(a, 'Z2.1-3.1-1', 'Mit Book Creator ein E-Book gestaltet.', T2), a, 'gleiche Notiz nicht doppelt');
  assert.equal(K.addNotiz(a, 'Z2.1-3.1-1', '   ', T2), a);
  assert.equal(K.addNotiz(a, 'x', 'y'.repeat(900), T2).notizen.x[0].text.length, K.NOTIZ_MAX);
  const b = K.addNotiz(a, 'Z2.1-3.1-1', 'Fotos bearbeitet.', T2);
  const n1 = K.notizenOf(b, 'Z2.1-3.1-1')[0];
  const c = K.removeNotiz(b, 'Z2.1-3.1-1', n1.id, T2);
  assert.deepEqual(K.notizenOf(c, 'Z2.1-3.1-1').map(n => n.text), ['Fotos bearbeitet.']);
  assert.ok(!JSON.stringify(c).includes('Book Creator'), 'gelöschter Text bleibt nicht in der Datei');
  /* Zusammenführen: beide Notizen; gelöscht bleibt gelöscht, in beide Richtungen */
  const andere = K.addNotiz(a, 'Z2.1-3.1-1', 'Präsentation gehalten.', T2);
  for (const m of [K.mergeNewest(c, andere), K.mergeNewest(andere, c), K.mergeHigher(c, andere)]) {
    assert.deepEqual(K.notizenOf(m, 'Z2.1-3.1-1').map(n => n.text).sort(), ['Fotos bearbeitet.', 'Präsentation gehalten.']);
  }
  /* wiederherstellen (Rückgängig) */
  assert.equal(K.notizenOf(K.putNotiz(c, 'Z2.1-3.1-1', n1, T2), 'Z2.1-3.1-1').length, 2);
  /* alte Dateien ohne Notizen und kaputte Einträge */
  const v = K.validate(Object.assign({}, a, { notizen: { x: [{ id: 'n1', t: T1, text: 'ok' }, { kaputt: 1 }, 'x'] } }));
  assert.deepEqual(v.notizen.x.map(n => n.text), ['ok']);
});
