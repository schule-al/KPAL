"""KI als Dialog: Recherche zu Programmen, Rückfrage, Verlauf mitschicken, «Was passt noch?», nur Kompetenzen, Neues Gespräch, Namen im Verlauf."""
import asyncio, json
from pathlib import Path
from playwright.async_api import async_playwright
ROOT = Path(__file__).resolve().parents[1]
URL = (ROOT / 'dist' / 'KPAL.html').as_uri()
KI = json.load(open(ROOT / 'ki.json', encoding='utf-8'))['url'].rstrip('/')
OFFTOPIC = 'Ich helfe nur beim Zuordnen von Unterricht zu den Kompetenzen des KITS-Passes.'

async def warte(pg, js, ms=20000):
    for _ in range(ms // 100):
        if await pg.evaluate(js): return
        await pg.wait_for_timeout(100)
    raise AssertionError('Zeitüberschreitung: ' + js)

def vt(f):
    return '\n'.join(m['rolle'] + ': ' + m['text'] for m in f.get('verlauf', []))

async def main():
    fehler, fragen = [], []
    cors = {'Access-Control-Allow-Origin': 'null', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Content-Type': 'application/json'}
    async def worker(route, request):
        if request.method == 'OPTIONS': await route.fulfill(status=204, headers=cors); return
        if request.url.endswith('/pruefen'): await route.fulfill(status=200, headers=cors, body='{"ok":true}'); return
        b = json.loads(request.post_data); fragen.append(b)
        n = b.get('nachricht', '')
        rech = []
        if 'Book Creator' in n and not any(r['name'] == 'Book Creator' for r in b.get('recherche', [])):
            rech = [{'name': 'Book Creator', 'text': 'App, mit der Kinder eigene E-Books mit Text, Bild und Ton gestalten.'}]
        if 'gearbeitet' in n: t = 'KPAL-ANTWORT\nFRAGE: Was haben die Kinder mit Book Creator genau gemacht?\nKPAL-ENDE'
        elif 'Gedicht' in n: t = 'KPAL-ANTWORT\nKEINE\nHINWEIS: ' + OFFTOPIC + '\nKPAL-ENDE'
        elif 'noch' in n: t = 'KPAL-ANTWORT\nZ2.1-3.5-1 | Sie haben das E-Book vorgestellt.\nKPAL-ENDE'
        else: t = 'KPAL-ANTWORT\nZ2.1-3.1-1 | Text gestaltet.\nZ2.1-3.2-1 | Fotos eingefügt.\nKPAL-ENDE'
        await route.fulfill(status=200, headers=cors, body=json.dumps({'text': t, 'recherche': rech, 'modell': 'claude-sonnet-5-5'}))

    async def senden(pg, text):
        await pg.evaluate("localStorage.setItem('kpal.kiZeiten', '[]')")
        n = len(fragen)
        await pg.fill('#kiText', text); await pg.click('#kiSend'); await pg.click('#pvOk')
        if await pg.locator('#kc-code').count():
            await pg.fill('#kc-code', 'x'); await pg.click('#kc-ok')
        for _ in range(100):
            if len(fragen) > n: break
            await pg.wait_for_timeout(100)
        await warte(pg, "!document.querySelector('#kiLog .msg.wait')")
        return fragen[-1]

    def pruefe(name, ok):
        print(name, 'OK' if ok else 'FALSCH')
        if not ok: fehler.append(name)

    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        ctx = await b.new_context(viewport={'width': 1512, 'height': 982})
        await ctx.add_init_script("delete window.showSaveFilePicker; delete window.showOpenFilePicker;")
        await ctx.route(KI + '/**', worker)
        pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.click('.actions [data-act="new"]'); await pg.fill('#nk-name', '4a'); await pg.select_option('#nk-pass', 'z21'); await pg.click('#nk-ok')
        await pg.wait_for_timeout(300)
        await pg.click('#fab')

        f1 = await senden(pg, 'Wir haben mit Book Creator gearbeitet.')
        log = await pg.inner_text('#kiLog')
        pruefe('1. Frage ohne Verlauf', f1['verlauf'] == [] and f1['recherche'] == [] and f1['nachricht'] == 'Wir haben mit Book Creator gearbeitet.' and 'system' not in f1)
        pruefe('Rückfrage angezeigt', 'Rückfrage: Was haben die Kinder mit Book Creator genau gemacht?' in log and 'Keine Kompetenz passt' not in log)
        pruefe('Recherche angezeigt', 'Kurz nachgeschlagen: Book Creator' in log)
        pruefe('Feld lädt zur Antwort ein', 'Antwort auf die Rückfrage' in (await pg.get_attribute('#kiText', 'placeholder')))
        pruefe('Knopf Neues Gespräch sichtbar', await pg.is_visible('#kiNew'))
        await pg.screenshot(path='shots/96-rueckfrage.png')

        f2 = await senden(pg, 'Sie haben ein E-Book mit Fotos und eigenem Text gestaltet.')
        u = vt(f2)
        pruefe('2. Frage mit Verlauf', u.index('Lehrperson: Wir haben mit Book Creator gearbeitet') < u.index('KI: Rückfrage: Was haben') and 'E-Book mit Fotos' in f2['nachricht'] and 'E-Book mit Fotos' not in u)
        pruefe('Recherche wird mitgeschickt', [r['name'] for r in f2['recherche']] == ['Book Creator'])
        pruefe('Vorschläge nach der Antwort', await pg.locator('#kiLog .sugcard').count() == 2)
        await pg.click('#kiLog [data-sug-set="Z2.1-3.1-1"][data-s="1"]')
        await pg.click('#kiLog [data-sug-no="Z2.1-3.2-1"]')

        f3 = await senden(pg, 'Was passt noch?')
        pruefe('Übernommen und verworfen stehen im Verlauf', 'Z2.1-3.1-1 (übernommen)' in vt(f3) and 'Z2.1-3.2-1 (passt nicht)' in vt(f3))
        pruefe('Ergänzung angezeigt', await pg.locator('#kiLog .sugcard').count() == 3)

        await senden(pg, 'Schreib mir ein Gedicht über den Winter.')
        log = await pg.inner_text('#kiLog')
        pruefe('Anderes Thema: Hinweis, nur Kompetenzen', OFFTOPIC in log)

        await pg.click('#kiNew'); await pg.wait_for_timeout(200)
        pruefe('Neues Gespräch leert den Verlauf', await pg.locator('#kiLog .msg').count() == 0 and not await pg.is_visible('#kiNew'))
        f5 = await senden(pg, 'Wir haben Fotos sortiert.')
        pruefe('Nach Neues Gespräch kein Verlauf, keine Recherche', f5['verlauf'] == [] and f5['recherche'] == [])

        # Name im bisherigen Gespräch: Kind heisst wie ein Wort aus einer früheren Nachricht
        await senden(pg, 'Wir haben mit Book Creator gearbeitet.')
        await pg.click('#kiClose')
        await pg.click('#klasseBtn'); await pg.wait_for_timeout(200)
        await pg.fill('#kadd', 'Tamara Creator'); await pg.click('#kaddBtn')
        if await pg.locator('#sp-1').count():
            await pg.fill('#sp-1', 'Sonnenblume-4a-2026'); await pg.fill('#sp-2', 'Sonnenblume-4a-2026'); await pg.check('#sp-ok'); await pg.click('#sp-go')
            await pg.wait_for_selector('#nf-done', timeout=30000); await pg.check('#nf-ok'); await pg.click('#nf-done')
            await warte(pg, "!document.getElementById('dlg').open")
        await pg.evaluate("location.hash = '#z21'"); await pg.wait_for_timeout(300)
        await pg.click('#fab')
        n = len(fragen)
        await pg.evaluate("localStorage.setItem('kpal.kiZeiten', '[]')")
        await pg.fill('#kiText', 'Und was passt noch?'); await pg.click('#kiSend')
        await pg.wait_for_timeout(300)
        h2 = await pg.inner_text('.dlg h2') if await pg.locator('.dlg h2').count() else ''
        pruefe('Name im Verlauf: nichts gesendet, neues Gespräch vorgeschlagen', 'bisherigen Gespräch steht ein Name' in h2 and len(fragen) == n)
        await pg.click('#bnNew'); await pg.wait_for_timeout(200)
        pruefe('Danach leeres Gespräch', await pg.locator('#kiLog .msg').count() == 0)
        print('Seitenfehler:', errs)
        if errs: fehler.append('Seitenfehler')
        await b.close()
    print('FEHLER:', fehler)
asyncio.run(main())
