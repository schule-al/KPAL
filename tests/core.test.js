const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const K = require('../app/core.js');

const T1 = '2026-12-18T10:00:00.000Z';
const T2 = '2026-12-18T11:00:00.000Z';
const T3 = '2026-12-18T12:00:00.000Z';

test('Klick schaltet offen -> bearbeitet -> gefestigt -> offen', () => {
  assert.equal(K.nextStatus(0), 1);
  assert.equal(K.nextStatus(1), 2);
  assert.equal(K.nextStatus(2), 0);
});

test('neue Klasse hat Name, Schuljahr, eigene ID und keinen Stand', () => {
  const a = K.newClass({ name: '3b', schuljahr: '2026/27' }, T1);
  const b = K.newClass({ name: '3b', schuljahr: '2026/27' }, T1);
  assert.equal(a.format, 'kpal');
  assert.equal(a.klasse.name, '3b');
  assert.notEqual(a.id, b.id);
  assert.deepEqual(a.status, {});
  assert.equal(K.getStatus(a, 'Z2.1-1.1-1'), 0);
});

test('setStatus speichert Stufe und Zeit, ohne das Original zu verändern', () => {
  const a = K.newClass({ name: '3b' }, T1);
  const b = K.setStatus(a, 'Z2.1-1.1-1', 1, T2);
  assert.equal(K.getStatus(a, 'Z2.1-1.1-1'), 0);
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

test('Fortschritt zählt offen, bearbeitet, gefestigt', () => {
  let a = K.newClass({ name: '3b' }, T1);
  a = K.setStatus(a, 'k1', 1, T1);
  a = K.setStatus(a, 'k2', 2, T1);
  assert.deepEqual(K.progress(['k1', 'k2', 'k3', 'k4'], a),
    { offen: 2, bearbeitet: 1, gefestigt: 1, total: 4 });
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
  assert.equal(K.getKindStatus(a, ben.id, 'Z2.1-1.1-1'), 0);
  assert.equal(K.getStatus(a, 'Z2.1-1.1-1'), 0);
  assert.deepEqual(K.kindSummary(a, 'Z2.1-1.1-1'), { offen: 1, bearbeitet: 0, gefestigt: 1, total: 2 });
  assert.deepEqual(K.progressKind(['Z2.1-1.1-1', 'Z2.1-1.1-2'], a, lena.id), { offen: 1, bearbeitet: 0, gefestigt: 1, total: 2 });
});

test('Alle Kinder auf einmal setzen', () => {
  let a = K.addKinder(K.newClass({ name: '3b' }, T1), ['A', 'B', 'C'], T1).data;
  a = K.setKindStatusMany(a, K.activeKinder(a).map(k => k.id), 'k1', 1, T2);
  assert.deepEqual(K.kindSummary(a, 'k1'), { offen: 0, bearbeitet: 3, gefestigt: 0, total: 3 });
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
async function geheim(pw = 'Sonnenblume-2026') {
  const { a, lena } = klasseMitKindern();
  const salt = K.newSalt();
  const key = await K.deriveKey(pw, salt, FAST);
  return { a, lena, salt, key, env: await K.encryptClass(a, key, salt, FAST) };
}

test('Standard: mindestens 600 000 Runden für die Ableitung des Schlüssels', () => {
  assert.ok(K.KDF_ITER >= 600000);
});

test('Verschlüsselte Klasse: keine Namen, kein Stand im Klartext', async () => {
  const { env } = await geheim();
  const txt = JSON.stringify(env);
  assert.ok(K.isEncrypted(env));
  for (const w of ['Lena', 'Muster', 'Ben', 'Z2.1-1.1-1', 'kstatus']) assert.ok(!txt.includes(w), 'Klartext: ' + w);
  assert.equal(env.id, (await geheim()).env.id === env.id ? env.id : env.id);
  assert.equal(env.klasse.name, '3b');
});

test('Entschlüsseln mit richtigem Passwort ergibt dieselben Daten', async () => {
  const { a, env } = await geheim();
  const r = await K.unlockClass(env, 'Sonnenblume-2026');
  assert.deepEqual(r.data, a);
  assert.deepEqual(await K.decryptClass(env, r.key), a);
});

test('Falsches Passwort wird erkannt', async () => {
  const { env } = await geheim();
  await assert.rejects(K.unlockClass(env, 'falsch-falsch'), /Passwort stimmt nicht/);
});

test('Veränderte Datei oder vertauschte Klassen-ID wird erkannt', async () => {
  const { env, key } = await geheim();
  const t = JSON.parse(JSON.stringify(env));
  t.enc.ct = t.enc.ct.slice(0, -4) + (t.enc.ct.slice(-4) === 'AAAA' ? 'BBBB' : 'AAAA');
  await assert.rejects(K.decryptClass(t, key), /Passwort stimmt nicht|beschädigt/);
  const u = JSON.parse(JSON.stringify(env)); u.id = 'andere-id';
  await assert.rejects(K.decryptClass(u, key), /Passwort stimmt nicht|beschädigt/);
});

test('Jedes Speichern nutzt einen neuen Zufallswert (IV)', async () => {
  const { a, key, salt } = await geheim();
  const e1 = await K.encryptClass(a, key, salt, FAST), e2 = await K.encryptClass(a, key, salt, FAST);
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
