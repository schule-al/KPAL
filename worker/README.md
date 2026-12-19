# KI-Zugang der Schule (Cloudflare Worker)

`kpal-ki.js` steht zwischen der KPAL-App und 1min.ai. **Die Datei wird gebaut** (`python3 tools/build.py` oder `node tools/build_worker.mjs`) aus `quelle.js`, den Regeln in `app/ki.js` und den Kompetenzen in `data/passes.json`. Änderungen gehören in `quelle.js`.

- erlaubt höchstens 20 Anfragen pro Minute und Internet-Anschluss, **schon bevor er den Schulcode prüft**,
- prüft den **Schulcode** (falscher Code: keine Anfrage an 1min.ai; nach 20 falschen Codes in 10 Minuten wird der Anschluss kurz gesperrt),
- nimmt nur Anfragen von `https://schule-al.github.io` und von der heruntergeladenen Datei an,
- erlaubt höchstens **2 Fragen pro Minute und Gerät**,
- **baut den Auftrag an die KI selbst** (Regeln und Kompetenzen sind eingebaut). Die App schickt nur die neue Nachricht, das bisherige Gespräch und welche Pässe gemeint sind. Einen eigenen Auftrag nimmt der Worker nicht an, so lässt er sich nicht als allgemeiner Chatbot missbrauchen,
- erkennt in der neuen Nachricht genannte Programme, Apps, Websites und Geräte und schlägt höchstens drei pro Frage mit der Websuche von 1min.ai kurz nach (wofür sie in der Schule benutzt werden); schon Nachgeschlagenes schickt die App wieder mit,
- schickt den Auftrag mit dem bisherigen Gespräch an 1min.ai und gibt Text, Guthaben, das genutzte Modell und die neue Recherche zurück. Modelle der Reihe nach, bis eines angenommen wird: `claude-sonnet-5-5`, `us.anthropic.claude-sonnet-5-5`, `claude-sonnet-4-6`,
- gibt bei Fehlern die Meldung von 1min.ai weiter (ohne Inhalte),
- speichert nichts und schreibt keine Texte ins Protokoll.

Die App kennt nur die Adresse (`ki.json` im Hauptordner). Schlüssel und Schulcode liegen **nur in Cloudflare**.

## Empfohlen: Veröffentlichen mit GitHub (mit Cloudflare-Begrenzung)

Die Begrenzung durch Cloudflare lässt sich im Dashboard nicht einrichten, nur beim Veröffentlichen mit Wrangler. Das erledigt der Workflow `.github/workflows/worker.yml`. Einmal einrichten:

1. Cloudflare: **My Profile > API Tokens > Create Token**, Vorlage **Edit Cloudflare Workers**, Konto der Schule wählen, **Create Token**. Den Token kopieren (er wird nur einmal angezeigt).
2. Cloudflare: Die **Account ID** steht unter **Workers & Pages** rechts (oder in der Adresszeile nach `dash.cloudflare.com/`).
3. GitHub, Repository `schule-al/KPAL`: **Settings > Secrets and variables > Actions > New repository secret**:
   - `CLOUDFLARE_API_TOKEN` = der Token aus Schritt 1
   - `CLOUDFLARE_ACCOUNT_ID` = die Account ID aus Schritt 2
4. GitHub: **Actions > KI-Zugang veröffentlichen > Run workflow**. Der Workflow testet den Worker und veröffentlicht ihn als `kpal-ki`, mit den zwei Begrenzungen aus `wrangler.toml`. Der 1min.ai-Schlüssel und der Schulcode bleiben in Cloudflare unverändert.

Bei jeder neuen Version des Workers genügt danach Schritt 4. Kopieren ins Dashboard ist nicht mehr nötig.

Prüfen: In KPAL unter **Einstellungen > KI** steht nach dem Schulcode «Begrenzung: durch Cloudflare».

## Einrichten im Cloudflare-Dashboard (ohne GitHub)

1. Bei https://dash.cloudflare.com ein Konto anlegen (gratis reicht: 100 000 Anfragen pro Tag).
2. **Workers & Pages** öffnen. Beim ersten Mal fragt Cloudflare nach einer workers.dev-Subdomain. Die Schule hat `chule-al` (so eingerichtet am 18.12.2026). **Die Subdomain nicht ändern:** Die App erreicht nur genau die Adresse in `ki.json` (`https://kpal-ki.chule-al.workers.dev`). Bei einer neuen Adresse muss sie in `ki.json` eingetragen und die App neu gebaut und hochgeladen werden.
3. **Create** > Worker > «Hello World» > Name `kpal-ki` > Deploy.
4. **Edit code**: alles löschen, den ganzen Inhalt von `kpal-ki.js` einfügen, **Deploy**.
5. **Settings > Variables and Secrets > Add**, Typ **Secret**:
   - `ONEMIN_API_KEY` = API-Schlüssel von 1min.ai (bei 1min.ai unter API Keys erstellen)
   - `KPAL_SCHULCODE` = der Schulcode, **mindestens 20 Zeichen**, zufällig (zum Beispiel aus einem Passwortmanager oder fünf zufällige Wörter mit Bindestrichen). Kürzere Codes meldet KPAL in den Einstellungen als zu kurz. Zum Wechseln vorübergehend alt und neu mit Komma: `alter-code, neuer-code`.
   Danach **Deploy**.
6. Prüfen: `https://kpal-ki.chule-al.workers.dev/` im Browser öffnen. Dort steht nur «KPAL-KI läuft» und die «Code-Version» der Datei `kpal-ki.js`. Ob Schlüssel, Schulcode und Begrenzung stimmen, zeigt KPAL unter **Einstellungen > KI**, nachdem der Schulcode eingegeben ist.

Ohne Wrangler zählt der Worker selbst im Speicher («Begrenzung: einfach»). Diese Zählung gilt nur pro Server von Cloudflare. Darum dann unbedingt einen langen, zufälligen Schulcode wählen und bei 1min.ai ein Ausgabenlimit setzen.

## Einrichten mit Wrangler auf dem eigenen Computer

```bash
python3 tools/build.py                 # baut auch worker/kpal-ki.js
cd worker
npx wrangler login
npx wrangler deploy                    # nimmt wrangler.toml mit den zwei Begrenzungen
npx wrangler secret put ONEMIN_API_KEY
npx wrangler secret put KPAL_SCHULCODE
```

## Freiwillige Einstellungen (Typ «Text»)

- `MODELL`: genau dieses 1min.ai-Modell nehmen statt der Liste oben
- `RECHERCHE`: `aus` schaltet das Nachschlagen von Programmen aus (spart Guthaben)
- `ERLAUBTE_URSPRUENGE`: erlaubte Webseiten, mit Komma getrennt. Standard `https://schule-al.github.io,null` (`null` ist die heruntergeladene Datei).

## Antworten des Workers

| Weg | Antwort |
|---|---|
| `GET /` | «KPAL-KI läuft» und die Code-Version, sonst nichts |
| `POST /pruefen` `{code}` | 200 `{ok:true, kpal:2, einrichtung:{version, begrenzung, schulcodeKurz, recherche}}` oder 401 `{fehler:"schulcode"}` |
| `POST /frage` `{code, geraet, paesse:["z21"], nachricht, verlauf:[{rolle:"KI"/"Lehrperson", text}], recherche}` | 200 `{text, credits:{limit, used}, modell, recherche}` |
| Fehler (mit `kiStatus`, `kiMeldung`, `versucht`, wo vorhanden) | 400 `format`, 403 `herkunft`, 413 `zu-gross`, 429 `limit` / `zu-viele-versuche` (mit `warten` in Sekunden), 502 `ki` / `ki-schluessel` / `ki-ausgelastet` / `leer`, 503 `einrichtung`, 504 `zeit` / `verbindung` |

Tests: `node --test tests/worker.test.mjs` (im Hauptordner).
