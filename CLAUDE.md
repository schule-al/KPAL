# KPAL – Arbeitsregeln für Claude

- **Name:** KPAL (Kits-Pass AL). Im Logo: K mit kleinem «its», P mit kleinem «ass», dann AL.
- **Für Lehrpersonen** (Erwachsene), nicht für Kinder. Schweizer Rechtschreibung (ss statt ß), Deutsch. **Keine Emojis**, nirgends.
- **Eine einzige Datei:** `dist/KPAL.html`, gebaut mit `python3 tools/build.py` aus `app/`, `data/passes.json`, `ki.json`.
- **Inhalte 1:1:** Texte, Tipps und Links der fünf KITS-Pässe stehen wörtlich in `data/passes.json` (aus `src/` mit `tools/extract.py`). `tools/check_text.py` muss «fehlend: 0» melden. Nummern (`Z2.1-1.1-3`) nie ändern: Sie stecken in den Klassendateien.
- **Datenschutz, nicht verhandelbar:**
  - Namen von Kindern gehen nie an eine KI, auch nicht in einen Auftrag als Datei oder zum Kopieren (`K.namesInText`).
  - Notizen (`data.notizen`) gehen nie an eine KI und nicht in `exportKind`.
  - Sobald Kinder erfasst sind, ist die Klasse verschlüsselt. Ein Zufallsschlüssel verschlüsselt die Daten; er ist mit dem Passwort und mit dem Notfallschlüssel eingepackt (`createKeys`, `addNotfall`). Kein anderer Weg zurück (keine Mail, kein Generalschlüssel der Schule). Den Notfallschlüssel nie speichern, nur einmal anzeigen und als PDF ausgeben.
  - Die Merkhilfe ist ohne Passwort lesbar: nie das Passwort, nie Namen von Kindern.
  - Kind exportieren nur mit deutlichem Warnhinweis zu sensiblen Daten.
  - Nichts geht nach aussen ausser Anfragen an den KI-Zugang der Schule. Die CSP in `tools/build.py` erlaubt nur genau die Adresse aus `ki.json`. Keine externen Schriften, Skripte, Bilder.
  - Der **Schulcode** und der **1min.ai-Schlüssel** stehen nie in einer Datei auf GitHub. Der Schulcode liegt nie in `S.data`, nur verschlüsselt (`withKi` beim Verschlüsseln); Kopien zum Herunterladen enthalten ihn nicht.
- **GitHub:** nur das Schul-Konto (Organisation `schule-al`). Nie Befehle oder Einstellungen vom privaten Konto übernehmen.
- **Jede ausgelieferte Version:** nächste Nummer (Alpha 0.x) in `CHANGELOG.md` (Neu / Geändert / Behoben), bauen, `node --test tests/core.test.js tests/ki.test.js tests/worker.test.mjs tests/pdf.test.js`, `python3 tools/check_text.py`, Browser-Tests `tools/ui_test*.py`, dann `dist/KPAL.html` und `CHANGELOG.md` nach `schule-al.github.io/KPAL/` kopieren und beide Repositories hochladen.
- **Worker:** Quelle ist `worker/quelle.js`; `worker/kpal-ki.js` wird gebaut (`python3 tools/build.py` baut beides). Der Worker baut den Auftrag an die KI selbst und nimmt nie einen Systemauftrag aus dem Browser an. Die öffentliche Statusseite zeigt nur «läuft» und die Version.
- Wird der Worker geändert: Nic veröffentlicht ihn mit GitHub > Actions > «KI-Zugang veröffentlichen» (oder fügt `worker/kpal-ki.js` im Cloudflare-Dashboard ein, siehe `worker/README.md`). Das in der Antwort sagen.
- **Passwörter:** mindestens 12 Zeichen, geprüft mit `K.passwortStaerke`. Verschlüsselte Klassen tragen Klassenname und Schuljahr nur verschlüsselt (auch nicht in der Liste im Browser). Automatische Sperre nach Zeit ohne Eingabe (Standard 15 Minuten).
