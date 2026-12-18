/* KPAL PDF: kleines PDF ohne fremde Bibliothek, für das Notfallblatt (A4, Schriften Helvetica und Courier, die jeder PDF-Leser hat). */
(function (root) {
  'use strict';

  /* Zeichen in WinAnsi (die Kodierung der Standardschriften) */
  const EXTRA = { '–': 0x96, '—': 0x97, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '„': 0x84, '…': 0x85, '•': 0x95, '€': 0x80 };
  function codeOf(ch) {
    if (EXTRA[ch] !== undefined) return EXTRA[ch];
    const c = ch.charCodeAt(0);
    if ((c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff)) return c;
    return 0x3f; /* ? */
  }
  /* Text als PDF-Zeichenkette: Sonderzeichen als Oktalzahl, damit die Datei reines ASCII bleibt */
  function pdfString(text) {
    let out = '(';
    for (const ch of String(text)) {
      const c = codeOf(ch);
      if (c === 0x28 || c === 0x29 || c === 0x5c) out += '\\' + String.fromCharCode(c);
      else if (c < 0x20 || c > 0x7e) out += '\\' + c.toString(8).padStart(3, '0');
      else out += String.fromCharCode(c);
    }
    return out + ')';
  }

  /* Breiten der Zeichen (Tausendstel der Schriftgrösse) für den Zeilenumbruch */
  const W_REG = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,
    1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,
    333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  const W_BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,
    975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,
    333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
  const W_EXTRA = { 'ä': 556, 'ö': 556, 'ü': 556, 'Ä': 667, 'Ö': 778, 'Ü': 722, '«': 556, '»': 556, 'é': 556, 'è': 556, 'à': 556, 'ß': 611, '–': 556 };
  function widthOf(text, font, size) {
    const tab = font === 'F2' ? W_BOLD : W_REG;
    let w = 0;
    for (const ch of String(text)) {
      const c = ch.charCodeAt(0);
      if (font === 'F3') w += 600;
      else if (c >= 32 && c <= 126) w += tab[c - 32];
      else w += W_EXTRA[ch] || 556;
    }
    return w * size / 1000;
  }
  function wrap(text, font, size, maxW) {
    const words = String(text).split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = '';
    words.forEach(function (wd) {
      const t = cur ? cur + ' ' + wd : wd;
      if (widthOf(t, font, size) <= maxW || !cur) cur = t;
      else { lines.push(cur); cur = wd; }
    });
    if (cur) lines.push(cur);
    return lines;
  }

  /* Ein einfacher Zeichner für eine A4-Seite */
  function Seite() {
    this.ops = [];
  }
  Seite.prototype.text = function (x, y, text, font, size, rgb) {
    this.ops.push('BT /' + font + ' ' + size + ' Tf ' + (rgb || '0.102 0.122 0.212') + ' rg ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' Td ' + pdfString(text) + ' Tj ET');
  };
  Seite.prototype.rect = function (x, y, w, h, fill, stroke, lw) {
    this.ops.push('q ' + (fill ? fill + ' rg ' : '') + (stroke ? stroke + ' RG ' + (lw || 1) + ' w ' : '') +
      x.toFixed(2) + ' ' + y.toFixed(2) + ' ' + w.toFixed(2) + ' ' + h.toFixed(2) + ' re ' + (fill && stroke ? 'B' : fill ? 'f' : 'S') + ' Q');
  };
  Seite.prototype.line = function (x1, y1, x2, y2, stroke, lw, dash) {
    this.ops.push('q ' + stroke + ' RG ' + lw + ' w ' + (dash ? '[' + dash + '] 0 d ' : '') + x1.toFixed(2) + ' ' + y1.toFixed(2) + ' m ' + x2.toFixed(2) + ' ' + y2.toFixed(2) + ' l S Q');
  };

  function datei(seite, titel) {
    const content = seite.ops.join('\n');
    const objs = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> >> /Contents 7 0 R >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>',
      '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream',
      '<< /Title ' + pdfString(titel) + ' /Producer (KPAL) >>'
    ];
    let out = '%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n';
    const offs = [];
    objs.forEach(function (o, i) { offs.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    const xref = out.length;
    out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n';
    offs.forEach(function (o) { out += String(o).padStart(10, '0') + ' 00000 n \n'; });
    out += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R /Info 8 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
    return bytes;
  }

  const BLAU = '0.122 0.247 0.659', TINTE = '0.102 0.122 0.212', GRAU = '0.290 0.318 0.439', HELL = '0.910 0.925 0.980';

  /* Notfallblatt einer Klasse. o = { klasse, schuljahr, code, datum } */
  function notfallblatt(o) {
    const s = new Seite();
    const L = 62, R = 595.28 - 62, B = R - L;
    let y = 841.89 - 70;
    /* Wortzeichen wie in der App: K its P ass AL */
    let x = L;
    [['K', 'F2', 26, 0], ['its', 'F2', 10, 11], ['P', 'F2', 26, 0], ['ass', 'F2', 10, 11], ['AL', 'F2', 26, 0]].forEach(function (p) {
      s.text(x, y + p[3], p[0], p[1], p[2], BLAU);
      x += widthOf(p[0], p[1], p[2]) + (p[2] < 20 ? 3 : 1);
    });
    s.text(R - widthOf('Vertraulich', 'F2', 11), y + 6, 'Vertraulich', 'F2', 11, '0.725 0.227 0.200');
    y -= 58;
    s.text(L, y, 'Notfallschlüssel', 'F2', 28, TINTE);
    y -= 26;
    s.text(L, y, 'für die Klasse «' + o.klasse + '»' + (o.schuljahr ? ', Schuljahr ' + o.schuljahr : ''), 'F1', 14, TINTE);
    y -= 19;
    s.text(L, y, 'Erstellt am ' + o.datum, 'F1', 11, GRAU);
    /* Kasten mit dem Schlüssel */
    y -= 34;
    const kh = 92;
    s.rect(L, y - kh, B, kh, HELL, BLAU, 2);
    s.text(L + 18, y - 24, 'Notfallschlüssel', 'F1', 10, GRAU);
    const cs = 24, cw = widthOf(o.code, 'F3', cs);
    s.text(L + (B - cw) / 2, y - 62, o.code, 'F3', cs, TINTE);
    y -= kh + 34;

    function absatz(titel, zeilen, nummern) {
      s.text(L, y, titel, 'F2', 13, TINTE);
      y -= 20;
      zeilen.forEach(function (t, i) {
        const vor = nummern === null ? '' : nummern ? (i + 1) + '.' : '–';
        const ein = nummern === null ? 0 : 22;
        const lines = wrap(t, 'F1', 11.5, B - ein);
        lines.forEach(function (ln, k) {
          if (k === 0 && vor) s.text(L + 2, y, vor, nummern ? 'F2' : 'F1', 11.5, nummern ? BLAU : GRAU);
          s.text(L + ein, y, ln, 'F1', 11.5, TINTE);
          y -= 16;
        });
        y -= 3;
      });
      y -= 12;
    }
    absatz('Wofür ist dieser Schlüssel?', [
      'Mit dem Notfallschlüssel öffnest du die Klasse in KPAL, wenn du das Passwort vergessen hast. Er gilt nur für diese Klasse.'
    ], null);
    absatz('So gehts', [
      'KPAL öffnen und die Klasse wählen.',
      'Im Sperrbildschirm auf «Passwort vergessen?» klicken.',
      'Den Notfallschlüssel eingeben. Gross- und Kleinschreibung und die Striche sind egal.',
      'Ein neues Passwort setzen.'
    ], true);
    absatz('Gut aufbewahren', [
      'Nicht beim Computer und nicht zusammen mit dem Passwort aufbewahren.',
      'Zum Beispiel im Ordner im Schulzimmer, bei der Schulleitung oder im Schultresor.',
      'Wer diesen Schlüssel und die Klassendatei hat, kann die Klasse öffnen, mit den Namen der Kinder.',
      'Erstellst du in KPAL einen neuen Notfallschlüssel, gilt dieser hier nicht mehr. Dann dieses Blatt vernichten.'
    ], false);
    y -= 6;
    s.text(L, y, 'Aufbewahrt bei:', 'F1', 11.5, TINTE);
    s.line(L + widthOf('Aufbewahrt bei:', 'F1', 11.5) + 8, y - 2, R, y - 2, GRAU, 0.8);
    /* Fusszeile */
    s.line(L, 70, R, 70, '0.855 0.867 0.902', 0.8);
    s.text(L, 54, 'KPAL, der KITS-Pass für die Klasse. Entwickelt am Schulhaus Altstetterstrasse, Zürich.', 'F1', 9, GRAU);
    return datei(s, 'KPAL Notfallschlüssel ' + o.klasse);
  }

  const api = { notfallblatt: notfallblatt, _pdfString: pdfString, _widthOf: widthOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KPALPDF = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
