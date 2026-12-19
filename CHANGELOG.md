# Änderungen

## Alpha 0.9 – 19.12.2026
Bedienung, nach dem Vorschlag vom 19.12.2026.

**Neu**
- **Raster der Klasse:** Oben rechts schaltet «Liste | Raster» um. Im Raster stehen die Kinder als Spalten und die Kompetenzen als Zeilen. Ein Klick in ein Feld schaltet den Stand des Kindes weiter, ein Klick auf einen Namen öffnet seinen Pass. Kopfzeile und Kompetenzen bleiben beim Scrollen stehen.
- **Tastatur:** In der Liste wählen die Pfeiltasten hoch und runter eine Kompetenz, 0 bis 3 setzen den Stand (0 leer, 1 Kreuz, 2 Welle, 3 Haken). Bei den Kindern wechseln die Pfeiltasten links und rechts von Kind zu Kind. Im Raster gehen die Pfeiltasten in alle Richtungen.
- **Notizen zu jeder Kompetenz:** Mit «Notiz» hält man fest, was die Klasse gemacht hat. Übernimmt man einen Vorschlag der KI, wird die Beschreibung als Notiz gespeichert. Notizen stehen im Ausdruck, sind verschlüsselt wie der Rest der Klasse, werden beim Zusammenführen vereint und gehen nie an die KI. Die Suche findet auch Notizen.
- **Alle Kinder drucken:** Das Druckersymbol bietet an: diese Ansicht, alle Kinder (eine Übersichtsseite und eine Seite pro Kind) oder das Raster (quer).
- **Erste Schritte:** Drei kurze Hinweise über einer neuen Klasse. «Verstanden, ausblenden» blendet sie aus, im Menü «Erste Schritte zeigen» wieder ein.
- **Kind-Ansicht:** Ein Band zeigt, wessen Pass offen ist, mit «Voriges Kind», «Nächstes Kind» und «Zurück zur Klasse».
- **KI-Beispiele:** Im leeren KI-Fenster stehen vier Beispiele zum Antippen.

**Geändert**
- Bei den Kindern hat jedes Kind einen einzigen, grösseren Knopf mit seinem Stand. Ein Klick schaltet weiter: leer, Kreuz, Welle, Haken. Danach erscheint unten «Rückgängig», wie schon bei der ganzen Klasse.
- Übersicht links: kleine Balken statt «0/7». Das Kapitel, in dem man gerade ist, ist hervorgehoben.
- Fortschritt, Filter und Suche bleiben beim Scrollen oben stehen.
- Auf breiten Bildschirmen tragen die Knöpfe einer Kompetenz ihre Namen (Kinder, Notiz, Tipps), und das KI-Fenster steht neben dem Pass statt darüber.
- Ein Klick auf den Speicherstand oben rechts erklärt, wo die Klasse liegt und was zu tun ist.
- Neue Klasse in Firefox, Safari und anderen Browsern: KPAL erinnert gleich daran, eine erste Kopie herunterzuladen. In Edge und Chrome wählt man die Klassendatei wie bisher beim Anlegen.
- «Klasse verwalten» aufgeräumt: Kinder zuerst (alphabetisch, Exportieren und Entfernen im Menü beim Kind), Klassenname und Schuljahr speichern sich selbst, Seltenes steht unter «Weitere Möglichkeiten».
- «Ohne Schulcode: mit einer eigenen KI» ist im KI-Fenster zugeklappt.

## Alpha 0.8 – 19.12.2026
Sicherheit, nach der Durchsicht vom 18.12.2026.

**Neu**
- **Stärkere Passwörter:** mindestens 12 Zeichen. Eine Anzeige zeigt die Stärke. KPAL lehnt Passwörter ab, die den Klassennamen, das Schuljahr, einen Namen aus der Klasse, häufige Wörter oder einfache Folgen wie 123 enthalten. Gilt für neue und geänderte Passwörter der Klasse und für die Datei eines Kindes; bestehende Passwörter funktionieren weiter.
- **Automatisch sperren:** Eine verschlüsselte Klasse sperrt sich, wenn 15 Minuten lang niemand klickt, tippt oder scrollt. Einstellbar unter Einstellungen > Sperre (5, 10, 15, 30 oder 60 Minuten).
- **Einstellungen > KI** zeigt nach dem Schulcode, wie der KI-Zugang eingerichtet ist (Version, Begrenzung, ob der Schulcode lang genug ist), mit einem Hinweis für die KITS-Verantwortung.
- **KI-Zugang mit GitHub veröffentlichen:** Workflow «KI-Zugang veröffentlichen» mit der Begrenzung durch Cloudflare. Kopieren ins Dashboard ist damit nicht mehr nötig.

**Geändert**
- Klassenname und Schuljahr stehen bei verschlüsselten Klassen nur noch verschlüsselt in der Datei und im Browser. Vor dem Entsperren heisst es «Gesperrte Klasse», mit Dateiname und Datum der letzten Änderung.
- Der KI-Zugang baut den Auftrag an die KI selbst. Die App schickt nur die Nachricht, das bisherige Gespräch und die Pässe. Einen eigenen Auftrag nimmt der KI-Zugang nicht mehr an; so lässt er sich nicht als allgemeiner Chatbot benutzen. Mit einem noch nicht aktualisierten KI-Zugang funktioniert die App weiter.
- Der KI-Zugang begrenzt Anfragen pro Anschluss schon vor der Prüfung des Schulcodes.
- Die öffentliche Statusseite des KI-Zugangs zeigt nur noch, dass er läuft, und die Version.

**Behoben**
- Nach dem Fenster mit dem Notfallschlüssel löste Esc in späteren Fenstern einen Fehler aus.

## Alpha 0.7 – 18.12.2026
**Neu**
- **Notfallschlüssel:** Beim Setzen des Passworts erstellt KPAL einen Notfallschlüssel (24 Zeichen, zum Beispiel 7F3K-9QX2-M4TD-8WRA-J6PN-Q0Z1) und gibt ihn als PDF zum Ausdrucken aus. Hat man das Passwort vergessen, öffnet der Schlüssel die Klasse im Sperrbildschirm («Passwort vergessen?») oder beim Öffnen einer Klassendatei. Danach setzt man ein neues Passwort. KPAL zeigt den Schlüssel nur einmal und speichert ihn nirgends. Unter «Klasse verwalten» lässt sich ein neuer erstellen; der alte gilt dann nicht mehr.
- **Merkhilfe zum Passwort (freiwillig):** Sie steht im Sperrbildschirm und beim Öffnen einer Datei. Sie ist ohne Passwort lesbar, darum lehnt KPAL eine Merkhilfe ab, die das Passwort oder einen Namen aus der Klasse enthält.
- **Noch nicht markiert:** Kompetenzen, an denen noch niemand etwas eingetragen hat, zeigen einen leeren Kreis statt eines Kreuzes. Klicken schaltet: leer, Kreuz, Welle, Haken, wieder leer. Bei den Kindern hebt ein zweiter Klick auf den gedrückten Knopf die Markierung auf. Zähler, Balken und Filter kennen «nicht markiert».

**Geändert**
- Klassen aus älteren Versionen öffnen wie bisher mit dem Passwort. Beim ersten Entsperren stellt KPAL sie auf die neue Verschlüsselung um und bietet den Notfallschlüssel an.
- Bisher gesetzte Kreuze bleiben Kreuze. Was nie markiert wurde, ist jetzt «nicht markiert».
- Unter dem Titel des Passes steht der Satz «Im KITS-Pass können die Schüler*innen …» nicht mehr, auch nicht aufgeklappt. Der Knopf zum Aufklappen ist nur noch ein Pfeil.

## Alpha 0.6 – 18.12.2026
**Neu**
- Das Schulhaus Altstetterstrasse steht als kleines Logo links vor dem K. Es passt sich hell, dunkel und hohem Kontrast an.

## Alpha 0.5 – 18.12.2026
**Neu**
- **Dialog mit der KI:** Das bisherige Gespräch geht jedes Mal mit. Man kann ergänzen, auf Rückfragen antworten oder fragen «Was passt noch?». Übernommene und verworfene Vorschläge kennt die KI und schlägt sie nicht nochmals vor.
- **Kurze Recherche:** Nennt man ein Programm, eine App, eine Website oder ein Gerät, schlägt die KI kurz im Internet nach, wofür es in der Schule benutzt wird. Was sie gefunden hat, steht aufklappbar über ihrer Antwort.
- **Rückfragen:** Ist etwas unklar oder findet die Recherche nichts, fragt die KI nach, zum Beispiel was die Kinder mit dem Programm genau gemacht haben.
- **Neues Gespräch** (oben im KI-Fenster): Die KI vergisst das bisherige Gespräch. Steht im bisherigen Gespräch ein Name aus der Klasse, sendet KPAL nichts und schlägt ein neues Gespräch vor.
- Für alles ausser Kompetenzen und Fragen zum KITS-Pass weist die KI weiterhin darauf hin, dass sie nur dafür da ist.
- **Speicherstand oben rechts:** Neben dem neuen Disketten-Knopf (Kopie herunterladen) steht, wo die Klasse gespeichert ist und wann zuletzt eine Kopie heruntergeladen wurde.

**KI-Zugang (Worker, neu einfügen bei Cloudflare, Code-Version 2026-12-18c)**
- Erkennt genannte Programme, schlägt höchstens drei pro Frage mit der Websuche von 1min.ai nach und gibt der KI die Ergebnisse mit. Ausschalten mit der Einstellung `RECHERCHE` = `aus`.
- Probiert zuerst das Modell, das zuletzt geantwortet hat.

## Alpha 0.4 – 18.12.2026
**Behoben**
- Pass ohne Klasse ansehen: Der Text jeder Kompetenz stand in einer Spalte ohne Breite (ein Wort pro Zeile), der Plus-Knopf lag über der Nummer, KI-Vorschläge waren schmal wie ein Strich. Jetzt sind Text und Vorschläge wieder breit und die Knöpfe rechts.
- Ohne Klasse zeigt der linke Rand der Zeilen keinen roten Strich mehr (es gibt dort keinen Stand).

## Alpha 0.3 – 18.12.2026
**Geändert**
- Das KI-Fenster nutzt die ganze Höhe neben den runden Knöpfen. Die Vorschläge haben doppelt so viel Platz (auf einem Laptop mit 1536 × 864 Punkten vorher rund 200, jetzt rund 400 Pixel). Das Guthaben steht in der Kopfzeile, das Textfeld ist kleiner.
- Kommt eine neue Antwort der KI, springt das Fenster an ihren Anfang. Klickt man bei einem Vorschlag auf «Klasse: bearbeitet», bleibt das Fenster an derselben Stelle.
- Bei einem Fehler der KI zeigt KPAL eine kurze technische Angabe (Status und Meldung von 1min.ai) für die Fehlersuche.

**KI-Zugang (Worker, neu einfügen bei Cloudflare)**
- Fragt 1min.ai genau im Format der Dokumentation an.
- Lehnt 1min.ai einen Modellnamen ab, probiert er den nächsten: `claude-sonnet-5-5`, `us.anthropic.claude-sonnet-5-5`, `claude-sonnet-4-6`. Welches Modell geantwortet hat, steht in den App-Einstellungen unter KI.
- Gibt die Fehlermeldung von 1min.ai weiter. Die Statusseite zeigt die Code-Version.

## Alpha 0.2 – 18.12.2026
**Behoben**
- Die KI-Hilfe ruft jetzt den eingerichteten KI-Zugang der Schule auf (`kpal-ki.chule-al.workers.dev`). Vorher suchte die App ihn unter einer anderen Adresse und meldete «nicht erreichbar».

**Geändert**
- Antwortet der KI-Zugang nicht, sagt KPAL das so und verweist an die KITS-Verantwortung, statt nur nach der Internetverbindung zu fragen.

## Alpha 0.1 – 18.12.2026
Erste Version für die Lehrpersonen des Schulhauses.

**Neu**
- **Die fünf KITS-Pässe der Stadt Zürich** (Kindergarten, 1./2., 3./4., 5./6. Klasse, Sekundarschule) wörtlich, mit allen Tipps, Ideen, Links und PDF-Links. 209 Kompetenzen, Stand der Texte 18.12.2026.
- **Markieren** pro Kompetenz: offen (rot schraffiert, Kreuz), bearbeitet (gelb, Welle), gefestigt (grün, Haken). Für die ganze Klasse und für einzelne Kinder, auch für alle Kinder auf einmal.
- **Klassendatei** (.kpal): speichert jede Änderung automatisch, zum Beispiel in OneDrive. Zu zweit an derselben Datei arbeiten; «Zusammenführen» übernimmt aus einer zweiten Datei die jeweils höhere Stufe.
- **Kinder** erfassen, umbenennen, entfernen, einzeln als Datei an eine andere Lehrperson weitergeben (mit Warnhinweis zu sensiblen Daten).
- **Verschlüsselung:** Sobald Kinder erfasst sind, verschlüsselt KPAL alle Daten der Klasse mit einem Passwort (AES-256, PBKDF2 mit 600 000 Durchgängen). Das Passwort lässt sich nicht zurücksetzen. Sperren, Passwort ändern.
- **KI-Hilfe:** Beschreiben, was die Klasse gemacht hat; die KI schlägt passende Kompetenzen vor. Direkt über den KI-Zugang der Schule (1min.ai, Claude Sonnet), nur mit dem **Schulcode**. KPAL merkt sich den Schulcode verschlüsselt in der Klassendatei. Höchstens 2 Fragen pro Minute, Guthaben-Anzeige. Ohne Verbindung: Auftrag als Datei oder zum Kopieren für eine eigene KI, Antwort einfügen.
- Namen von Kindern gehen nie an eine KI: KPAL prüft jeden Text vorher.
- **Hilfe-Modus** (Fragezeichen), Drucken, Darstellung hell, dunkel oder wie das Betriebssystem, hoher Kontrast, Töne bei Warnungen.
- Die Seite darf nur mit dem KI-Zugang der Schule Verbindung aufnehmen (Content-Security-Policy), sonst mit nichts im Internet.
