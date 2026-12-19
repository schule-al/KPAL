"""Alpha 0.8: Passwortstärke, automatische Sperre, verschlüsselter Klassenname,
Einrichtung des KI-Zugangs in den Einstellungen, Rückfall auf einen älteren KI-Zugang."""
import asyncio, json, zipfile, io
from playwright.async_api import async_playwright
URL = (__import__('pathlib').Path(__file__).resolve().parents[1] / 'dist' / 'KPAL.html').as_uri()
KI = 'https://kpal-ki.chule-al.workers.dev'
CODE = 'Ein-langer-Schulcode-fuer-Tests'
PW = 'Wolke-Kompass-Bergbach-7'
FEHLER = []

def ok(bed, text):
    print(('OK   ' if bed else 'FEHLT') + ' ' + text)
    if not bed: FEHLER.append(text)

async def warte(pg, js, ms=30000):
    for _ in range(ms // 100):
        if await pg.evaluate(js): return
        await pg.wait_for_timeout(100)
    raise AssertionError('Zeitüberschreitung: ' + js)

async def main():
    fragen = []
    zustand = {'alt': False}
    cors = {'Access-Control-Allow-Origin': 'null', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Content-Type': 'application/json'}

    async def worker(route, request):
        if request.method == 'OPTIONS': await route.fulfill(status=204, headers=cors); return
        b = json.loads(request.post_data or '{}')
        if request.url.endswith('/pruefen'):
            body = {'ok': True} if zustand['alt'] else {'ok': True, 'kpal': 2, 'einrichtung': {'version': '2026-12-19a', 'begrenzung': 'einfach', 'schulcodeKurz': True, 'recherche': 'an'}}
            await route.fulfill(status=200, headers=cors, body=json.dumps(body)); return
        fragen.append(b)
        if zustand['alt'] and 'system' not in b:
            await route.fulfill(status=400, headers=cors, body='{"fehler":"format"}'); return
        await route.fulfill(status=200, headers=cors, body=json.dumps({'text': 'KPAL-ANTWORT\nZ2.1-3.1-1 | Text gestaltet.\nKPAL-ENDE', 'recherche': []}))

    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        ctx = await b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
        await ctx.add_init_script("delete window.showSaveFilePicker; delete window.showOpenFilePicker;")
        await ctx.route(KI + '/**', worker)
        pg = await ctx.new_page()
        seitenfehler = []
        pg.on('pageerror', lambda e: seitenfehler.append(str(e)))
        await pg.clock.install()
        await pg.goto(URL); await pg.wait_for_timeout(300)

        # 1. Passwortstärke
        await pg.click('.actions [data-act="new"]'); await pg.fill('#nk-name', '5c'); await pg.fill('#nk-jahr', '2026/27') if await pg.locator('#nk-jahr').count() else None
        await pg.select_option('#nk-pass', 'z21'); await pg.fill('#nk-kids', 'Lena Muster\nÖmer Yilmaz'); await pg.click('#nk-ok')
        await pg.wait_for_selector('#sp-1')
        info = lambda: pg.inner_text('#sp-meter .pwinfo')
        ok('Mindestens 12' in await info(), 'Hinweis vor der Eingabe: ' + await info())
        await pg.fill('#sp-1', 'Kurz-7!')
        ok('zu kurz' in (await info()).lower(), 'zu kurz: ' + await info())
        await pg.fill('#sp-1', 'LenaMuster2026!')
        ok('Namen aus der Klasse' in await info(), 'Name eines Kindes erkannt (Kind kommt erst noch dazu)')
        await pg.fill('#sp-1', 'Passwort123456')
        ok('leicht zu erraten' in await info(), 'häufiges Wort: ' + await info())
        await pg.fill('#sp-2', 'Passwort123456'); await pg.check('#sp-ok'); await pg.click('#sp-go')
        ok('leicht zu erraten' in await pg.inner_text('#sp-err'), 'schwaches Passwort abgelehnt')
        await pg.fill('#sp-1', PW)
        ok(await info() == 'Stark.' and await pg.get_attribute('#sp-meter .pwmeter', 'data-stufe') == '3', 'starkes Passwort: Stark.')
        await pg.fill('#sp-2', PW); await pg.click('#sp-go')
        await pg.wait_for_selector('#nf-done', timeout=30000); await pg.check('#nf-ok'); await pg.click('#nf-done')
        await warte(pg, "!document.getElementById('dlg').open")

        # 2. Klassenname nur verschlüsselt
        store = await pg.evaluate("JSON.stringify(localStorage)")
        idx = await pg.evaluate("localStorage.getItem('kpal.classes')")
        env = await pg.evaluate("(() => { const id = JSON.parse(localStorage.getItem('kpal.current')); return localStorage.getItem('kpal.class.' + id); })()")
        ok('"5c"' not in idx and '"5c"' not in env and 'Lena' not in store, 'Klassenname weder in der Liste noch in der gespeicherten Klasse')
        await pg.click('#klasseBtn'); await pg.wait_for_selector('.manage [data-act="export"]')
        async with pg.expect_download() as dl:
            await pg.click('.manage [data-act="export"]'); await pg.click('#ccOk')
        data = open(await (await dl.value).path(), 'rb').read()
        kpal = zipfile.ZipFile(io.BytesIO(data)).read('kpal.json').decode('utf-8')
        ok('"5c"' not in kpal and json.loads(kpal)['klasse']['name'] == '', 'Klassenname nicht im Klartext in der Datei')

        # 3. Automatische Sperre: Standard 15 Minuten, Einstellung 5 Minuten
        await pg.click('#menuBtn'); await pg.click('#menu [data-act="settings"]')
        await pg.click('#tab-sperre')
        ok(await pg.is_checked('input[name="autolock"][value="15"]'), 'Standard: nach 15 Minuten')
        await pg.check('input[name="autolock"][value="5"]')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        await pg.clock.fast_forward('04:00')
        await pg.wait_for_timeout(300)
        ok(not await pg.locator('#unlockPw').count(), 'nach 4 Minuten noch offen')
        await pg.clock.fast_forward('02:00')
        await pg.wait_for_selector('#unlockPw', timeout=10000)
        ok('automatisch gesperrt' in await pg.inner_text('#toast'), 'nach 6 Minuten gesperrt: ' + await pg.inner_text('#toast'))
        ok(await pg.inner_text('.lockpage h1') == 'Die Klasse ist gesperrt', 'Sperrseite ohne Klassennamen')
        await pg.click('.lockpage [data-act="home"]'); await pg.wait_for_selector('.classes')
        ok('Gesperrte Klasse' in await pg.inner_text('.classes'), 'Liste: Gesperrte Klasse')
        await pg.goto(URL); await pg.wait_for_selector('#unlockPw')
        await pg.fill('#unlockPw', PW); await pg.click('#unlockBtn'); await pg.wait_for_selector('.k', timeout=20000)
        await pg.click('#menuBtn'); await pg.click('#menu [data-act="home"]'); await pg.wait_for_selector('.classes .cur')
        ok('5c' in await pg.inner_text('.classes .cur'), 'offene Klasse zeigt ihren Namen')
        await pg.evaluate("location.hash = '#z21'"); await pg.wait_for_timeout(300)

        # 4. KI: Einrichtung anzeigen, älterer KI-Zugang
        await pg.click('#fab'); await pg.fill('#kiText', 'Wir haben mit Book Creator ein E-Book gestaltet.')
        await pg.click('#kiSend'); await pg.click('#pvOk')
        await pg.wait_for_selector('#kc-code'); await pg.fill('#kc-code', CODE); await pg.click('#kc-ok')
        await warte(pg, "document.querySelectorAll('#kiLog .sugcard').length > 0")
        f = fragen[-1]
        ok(f.get('paesse') == ['z21'] and 'system' not in f and f.get('verlauf') == [], 'neues Format: nur Pässe, Nachricht, Gespräch')
        await pg.click('#kiClose') if await pg.locator('#kiClose').count() else None
        await pg.click('#menuBtn'); await pg.click('#menu [data-act="settings"]')
        await pg.click('#tab-ki')
        t = await pg.inner_text('#pan-ki')
        ok('zu kurz' in t and 'einfach' in t and 'Für die KITS-Verantwortung' in t, 'Einstellungen zeigen Begrenzung und zu kurzen Schulcode')
        await pg.screenshot(path='shots/97-ki-einrichtung.png')
        await pg.keyboard.press('Escape')
        zustand['alt'] = True
        n = len(fragen)
        await pg.evaluate("localStorage.setItem('kpal.kiZeiten', '[]')")
        await pg.click('#fab'); await pg.fill('#kiText', 'Was passt noch?'); await pg.click('#kiSend'); await pg.click('#pvOk')
        await warte(pg, "document.querySelectorAll('#kiLog .sugcard').length > 1")
        neu = fragen[n:]
        ok(len(neu) == 2 and 'system' not in neu[0] and neu[1].get('system', '').startswith('## Deine Rolle'), 'älterer KI-Zugang: zweiter Versuch mit ganzem Auftrag')
        ok(not seitenfehler, 'keine Seitenfehler ' + str(seitenfehler))
        await b.close()
    print('FEHLER:', FEHLER)

asyncio.run(main())
