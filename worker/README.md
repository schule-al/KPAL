# KI-Zugang der Schule (Cloudflare Worker)

`kpal-ki.js` steht zwischen der KPAL-App und 1min.ai:

- prüft den **Schulcode** (falscher Code: keine Anfrage an 1min.ai; nach 20 falschen Codes in 10 Minuten wird der Anschluss kurz gesperrt),
- nimmt nur Anfragen von `https://schule-al.github.io` und von der heruntergeladenen Datei an,
- erlaubt höchstens **2 Fragen pro Minute und Gerät** und 20 pro Minute und Internet-Anschluss,
- erkennt in der neuen Nachricht genannte Programme, Apps, Websites und Geräte und schlägt höchstens drei pro Frage mit der Websuche von 1min.ai kurz nach (wofür sie in der Schule benutzt werden); schon Nachgeschlagenes schickt die App wieder mit,
- schickt den Auftrag mit dem bisherigen Gespräch an 1min.ai und gibt Text, Guthaben, das genutzte Modell und die neue Recherche zurück. Modelle der Reihe nach, bis eines angenommen wird: `claude-sonnet-5-5`, `us.anthropic.claude-sonnet-5-5`, `claude-sonnet-4-6`,
- gibt bei Fehlern die Meldung von 1min.ai weiter (ohne Inhalte),
- speichert nichts und schreibt keine Texte ins Protokoll.

Die App kennt nur die Adresse (`ki.json` im Hauptordner). Schlüssel und Schulcode liegen **nur in Cloudflare**.

## Einrichten im Cloudflare-Dashboard (ohne Kommandozeile)

1. Bei https://dash.cloudflare.com ein Konto anlegen (gratis reicht: 100 000 Anfragen pro Tag).
2. **Workers & Pages** öffnen. Beim ersten Mal fragt Cloudflare nach einer workers.dev-Subdomain. Die Schule hat `chule-al` (so eingerichtet am 18.12.2026). **Die Subdomain nicht ändern:** Die App erreicht nur genau die Adresse in `ki.json` (`https://kpal-ki.chule-al.workers.dev`). Bei einer neuen Adresse muss sie in `ki.json` eingetragen und die App neu gebaut und hochgeladen werden.
3. **Create** > Worker > «Hello World» > Name `kpal-ki` > Deploy.
4. **Edit code**: alles löschen, den ganzen Inhalt von `kpal-ki.js` einfügen, **Deploy**.
5. **Settings > Variables and Secrets > Add**, Typ **Secret**:
   - `ONEMIN_API_KEY` = API-Schlüssel von 1min.ai (bei 1min.ai unter API Keys erstellen)
   - `KPAL_SCHULCODE` = der Schulcode (mindestens 12 Zeichen, zum Beispiel drei Wörter und eine Zahl). Zum Wechseln vorübergehend alt und neu mit Komma: `alter-code, neuer-code`.
   Danach **Deploy**.
6. Prüfen: `https://kpal-ki.chule-al.workers.dev/` im Browser öffnen. Dort muss stehen: «KPAL-KI läuft», «1min.ai-Schlüssel: gesetzt», «Schulcode: gesetzt» und die «Code-Version» der Datei `kpal-ki.js`. Die Werte selbst zeigt die Seite nie.

Im Dashboard gibt es keine Cloudflare-Ratenbegrenzung für Worker. Der Worker zählt dann selbst im Speicher (Zeile «Begrenzung: einfach»). Das reicht zusammen mit dem Schulcode und der Abklingzeit in der App.

## Einrichten mit Wrangler (genauere Begrenzung)

```bash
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
| `GET /` | Status als Text (ohne Geheimnisse) |
| `POST /pruefen` `{code}` | 200 `{ok:true}` oder 401 `{fehler:"schulcode"}` |
| `POST /frage` `{code, geraet, system, user, nachricht, recherche}` | 200 `{text, credits:{limit, used}, modell, recherche}` |
| Fehler (mit `kiStatus`, `kiMeldung`, `versucht`, wo vorhanden) | 400 `format`, 403 `herkunft`, 413 `zu-gross`, 429 `limit` / `zu-viele-versuche` (mit `warten` in Sekunden), 502 `ki` / `ki-schluessel` / `ki-ausgelastet` / `leer`, 503 `einrichtung`, 504 `zeit` / `verbindung` |

Tests: `node --test tests/worker.test.mjs` (im Hauptordner).
