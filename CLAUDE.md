# KPAL – Arbeitsregeln für Claude

- **Name:** KPAL (Kits-Pass AL). Im Logo: K mit kleinem «its», P mit kleinem «ass», dann AL.
- **Für Lehrpersonen** (Erwachsene), nicht für Kinder. Schweizer Rechtschreibung (ss statt ß), Deutsch. **Keine Emojis**, nirgends.
- **Eine einzige Datei:** `dist/KPAL.html`, gebaut mit `python3 tools/build.py` aus `app/`, `data/passes.json`, `ki.json`.
- **Inhalte 1:1:** Texte, Tipps und Links der fünf KITS-Pässe stehen wörtlich in `data/passes.json` (aus `src/` mit `tools/extract.py`). `tools/check_text.py` muss «fehlend: 0» melden. Nummern (`Z2.1-1.1-3`) nie ändern: Sie stecken in den Klassendateien.
- **Datenschutz, nicht verhandelbar:**
  - Namen von Kindern gehen nie an eine KI, auch nicht in einen Auftrag als Datei oder zum Kopieren (`K.namesInText`).
  - Sobald Kinder erfasst sind, ist die Klasse verschlüsselt. Ein Zufallsschlüssel verschlüsselt die Daten; er ist mit dem Passwort und mit dem Notfallschlüssel eingepackt (`createKeys`, `addNotfall`). Kein anderer Weg zurück (keine Mail, kein Generalschlüssel der Schule). Den Notfallschlüssel nie speichern, nur einmal anzeigen und als PDF ausgeben.
  - Die Merkhilfe ist ohne Passwort lesbar: nie das Passwort, nie Namen von Kindern.
  - Kind exportieren nur mit deutlichem Warnhinweis zu sensiblen Daten.
  - Nichts geht nach aussen ausser Anfragen an den KI-Zugang der Schule. Die CSP in `tools/build.py` erlaubt nur genau die Adresse aus `ki.json`. Keine externen Schriften, Skripte, Bilder.
  - Der **Schulcode** und der **1min.ai-Schlüssel** stehen nie in einer Datei auf GitHub. Der Schulcode liegt nie in `S.data`, nur verschlüsselt (`withKi` beim Verschlüsseln); Kopien zum Herunterladen enthalten ihn nicht.
- **GitHub:** nur das Schul-Konto (Organisation `schule-al`). Nie Befehle oder Einstellungen vom privaten Konto übernehmen.
- **Jede ausgelieferte Version:** nächste Nummer (Alpha 0.x) in `CHANGELOG.md` (Neu / Geändert / Behoben), bauen, `node --test tests/core.test.js tests/ki.test.js tests/worker.test.mjs tests/pdf.test.js`, `python3 tools/check_text.py`, Browser-Tests `tools/ui_test*.py`, dann `dist/KPAL.html` und `CHANGELOG.md` nach `schule-al.github.io/KPAL/` kopieren und beide Repositories hochladen.
- Wird der Worker geändert: Nic muss den neuen Inhalt von `worker/kpal-ki.js` im Cloudflare-Dashboard einfügen (siehe `worker/README.md`). Das in der Antwort sagen.
