const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../app/pdf.js');

const O = { klasse: '4a', schuljahr: '2026/27', code: '7F3K-9QX2-M4TD-8WRA-J6PN-Q0Z1', datum: '18.12.2026' };

test('Notfallblatt ist ein gültiges PDF: Kopf, Ende, Querverweise zeigen auf die Objekte', () => {
  const b = P.notfallblatt(O);
  const s = Buffer.from(b).toString('latin1');
  assert.ok(s.startsWith('%PDF-1.4'));
  assert.ok(s.trimEnd().endsWith('%%EOF'));
  const xref = Number(s.match(/startxref\n(\d+)/)[1]);
  assert.equal(s.slice(xref, xref + 4), 'xref');
  const offs = [...s.slice(xref).matchAll(/^(\d{10}) 00000 n $/gm)].map(m => Number(m[1]));
  assert.equal(offs.length, 8);
  offs.forEach((o, i) => assert.equal(s.slice(o, o + String(i + 1).length + 6), (i + 1) + ' 0 obj'));
  const len = Number(s.match(/<< \/Length (\d+) >>\nstream\n/)[1]);
  const start = s.indexOf('stream\n') + 7;
  assert.equal(s.slice(start + len, start + len + 10), '\nendstream');
});

test('Notfallblatt enthält Klasse, Datum und Schlüssel, Umlaute in WinAnsi', () => {
  const s = Buffer.from(P.notfallblatt(O)).toString('latin1');
  assert.ok(s.includes('(' + O.code + ')'));
  assert.ok(s.includes('Klasse \\2534a\\273'), 'Klasse in «»');
  assert.ok(s.includes('Notfallschl\\374ssel'));
  assert.ok(s.includes('18.12.2026'));
});

test('Klammern und Backslash werden maskiert, unbekannte Zeichen werden zu ?', () => {
  assert.equal(P._pdfString('a(b)c\\d'), '(a\\(b\\)c\\\\d)');
  assert.equal(P._pdfString('ä–'), '(\\344\\226)');
  assert.equal(P._pdfString('漢'), '(?)');
});
