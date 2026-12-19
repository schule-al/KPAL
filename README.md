# KPAL – KITS-Pass AL

Eine App für Lehrpersonen: Die fünf KITS-Pässe der Stadt Zürich (Kindergarten bis Sekundarschule) wörtlich, mit Tipps und Links. Lehrpersonen markieren, woran die Klasse und einzelne Kinder gearbeitet haben, speichern das als Klassendatei und lassen sich von einer KI passende Kompetenzen vorschlagen.

- **App:** https://schule-al.github.io/KPAL/dist/KPAL.html
- **Infoseite:** https://schule-al.github.io/KPAL/
- Eine einzige Datei (`dist/KPAL.html`), läuft in Edge oder Chrome, auch heruntergeladen per Doppelklick.

## Daten und Sicherheit

- Alles bleibt im Browser und in der Klassendatei (`.kpal`, zum Beispiel in OneDrive). GitHub liefert nur die leere App aus.
- Sobald Kinder erfasst sind, ist die Klasse verschlüsselt (Web Crypto: PBKDF2-SHA256 mit 600 000 Durchgängen, AES-GCM 256). Vergisst man das Passwort, öffnet der Notfallschlüssel die Klasse (24 Zeichen, KPAL erstellt ihn als PDF zum Ausdrucken). Ohne Passwort und ohne Notfallschlüssel lässt sich die Klasse nicht öffnen. Eine freiwillige Merkhilfe zum Passwort steht unverschlüsselt in der Datei. Klassenname und Schuljahr stehen nur verschlüsselt drin; unverschlüsselt bleiben nur die Kennung der Klasse und die Daten «erstellt» und «geändert» (für den Abgleich).
- Passwörter brauchen mindestens 12 Zeichen; KPAL zeigt die Stärke an und lehnt Passwörter ab, die den Klassennamen, das Schuljahr, Namen aus der Klasse, häufige Wörter oder einfache Folgen enthalten.
- Eine offene, verschlüsselte Klasse sperrt sich nach 15 Minuten ohne Eingabe von selbst (einstellbar 5 bis 60 Minuten).
- Die Seite hat eine strenge Content-Security-Policy: Sie darf nur mit dem KI-Zugang der Schule (Adresse in `ki.json`) Verbindung aufnehmen.
- Namen von Kindern gehen nie an eine KI. KPAL prüft jeden Text vor dem Senden, Kopieren oder Speichern als Auftrag.
- Notizen zu den Kompetenzen gehören zur Klasse: Sie sind verschlüsselt wie der Stand, gehen nie an die KI und nicht in die Datei eines einzelnen Kindes.
- Der **Schulcode** für die KI steht nirgends auf GitHub. Lehrpersonen geben ihn einmal ein; KPAL speichert ihn nur verschlüsselt in der Klassendatei (bei einer Klasse ohne Passwort nur, solange die App offen ist). Heruntergeladene Kopien enthalten ihn nicht.

## KI-Zugang der Schule

`worker/kpal-ki.js` ist ein kleiner Cloudflare Worker zwischen der App und 1min.ai (Modell `claude-sonnet-5-5`), gebaut aus `worker/quelle.js` mit denselben Regeln und Kompetenzen wie die App. Er baut den Auftrag an die KI selbst (die App schickt nur Nachricht, Gespräch und Pässe), begrenzt Anfragen schon vor der Prüfung des Schulcodes, lässt nur die Schul-Webseite (und die heruntergeladene Datei) zu, erlaubt 2 Fragen pro Minute und Gerät und speichert nichts. Veröffentlicht wird er am besten mit dem Workflow «KI-Zugang veröffentlichen» (mit der Begrenzung durch Cloudflare). Der 1min.ai-Schlüssel und der Schulcode liegen nur in Cloudflare als Secrets. Einrichtung: [worker/README.md](worker/README.md).

## Aufbau

| Ordner / Datei | Inhalt |
|---|---|
| `app/index.html` | Gerüst und Gestaltung (CSS) |
| `app/core.js` | Daten, Zusammenführen, Klassendatei (ZIP), Kinder, Verschlüsselung |
| `app/ki.js` | KI-Auftrag bauen und Antwort auslesen |
| `app/ui.js` | Oberfläche |
| `app/fonts/` | Schrift Atkinson Hyperlegible Next (SIL Open Font License) |
| `app/schullogo.svg` | Schulhaus Altstetterstrasse, wird links vor dem K eingefügt |
| `data/passes.json` | Inhalt der fünf Pässe, aus `src/` erzeugt |
| `src/` | gespeicherte Seiten der Stadt Zürich (Quelle) |
| `ki.json` | Adresse des KI-Zugangs (nicht geheim) |
| `worker/` | KI-Zugang (Cloudflare Worker) |
| `tools/` | Bauen, Inhalt prüfen, Browser-Tests, Bildschirmfotos (`infoseite_bild.py` für die Infoseite) |
| `tests/` | Tests für Kern, KI-Auftrag und Worker |
| `dist/KPAL.html` | die fertige App |

## Bauen und prüfen

```bash
python3 tools/extract.py        # nur wenn sich die Seiten in src/ geändert haben
python3 tools/check_text.py     # jeder Text und jeder Link der Quelle ist drin
python3 tools/build.py          # baut dist/KPAL.html
node --test tests/core.test.js tests/ki.test.js tests/worker.test.mjs tests/pdf.test.js
python3 tools/ui_test.py        # ... bis ui_test13.py, Browser-Tests (Playwright, Chrome)
```

Neue Version: Eintrag in `CHANGELOG.md`, bauen, alle Tests, dann `dist/KPAL.html` und `CHANGELOG.md` auch in den Ordner `KPAL/` des Repositorys `schule-al/schule-al.github.io` kopieren (dort wird die App ausgeliefert).

## Lizenzen

- Programmcode: CC BY-NC 4.0, wie die anderen Apps des Schulhauses Altstetterstrasse. Name und Logo des Schulhauses sind ausgenommen. Das Schulhaus-Logo (`app/schullogo.svg`) stammt aus dem Logo des AL-Podcast-Studios.
- Texte, Tipps und Links der KITS-Pässe: Stadt Zürich (KITS-Pass, stadt-zuerich.ch). Sie fallen nicht unter die Lizenz oben.
- Schrift: Atkinson Hyperlegible Next, SIL Open Font License 1.1 (`app/fonts/OFL-LICENSE.txt`).
