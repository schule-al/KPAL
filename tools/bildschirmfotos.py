"""Bildschirmfotos für die Webseite (ohne echte Daten): eine Demo-Klasse ohne Kinder, ein paar Markierungen, KI-Vorschläge.
Ergebnis: shots/web-kpal.png (Kachel und Infoseite) und shots/web-ki.png."""
import asyncio, json, re
from pathlib import Path
from playwright.async_api import async_playwright
URL = (Path(__file__).resolve().parents[1] / 'dist' / 'KPAL.html').as_uri()
KI = __import__('json').load(open(__import__('pathlib').Path(__file__).resolve().parents[1] / 'ki.json', encoding='utf-8'))['url'].rstrip('/')

async def main():
    cors = {'Access-Control-Allow-Origin': 'null', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST, OPTIONS'}
    async def worker(route, request):
        if request.method == 'OPTIONS':
            await route.fulfill(status=204, headers=cors); return
        body = json.loads(request.post_data or '{}')
        if request.url.endswith('/pruefen'):
            await route.fulfill(status=200, headers=dict(cors, **{'Content-Type': 'application/json'}), body='{"ok":true}'); return
        text = ('KPAL-ANTWORT\nZ2.1-3.2-1 | Die Kinder haben selbst Fotos gemacht und ausgewählt.\n'
                'Z2.1-1.1-4 | Sie haben Kamera und Laptop als Geräte benutzt.\n'
                'HINWEIS: Wenn ihr die Bilder auch zugeschnitten habt, passt zusätzlich die Bildbearbeitung.\nKPAL-ENDE')
        await route.fulfill(status=200, headers=dict(cors, **{'Content-Type': 'application/json'}),
                            body=json.dumps({'text': text, 'credits': {'limit': 500000, 'used': 140000}}))
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        ctx = await b.new_context(viewport={'width': 1600, 'height': 900}, device_scale_factor=1)
        await ctx.add_init_script("delete window.showSaveFilePicker; delete window.showOpenFilePicker;")
        await ctx.route(KI + '/**', worker)
        pg = await ctx.new_page()
        await pg.goto(URL); await pg.wait_for_timeout(400)
        await pg.click('.actions [data-act="new"]'); await pg.fill('#nk-name', '4a'); await pg.select_option('#nk-pass', 'z21'); await pg.click('#nk-ok')
        await pg.wait_for_timeout(400)
        for cid, n in (('Z2.1-1.1-1', 2), ('Z2.1-1.1-2', 2), ('Z2.1-1.1-3', 1), ('Z2.1-1.2-1', 1), ('Z2.1-1.1-5', 2)):
            for _ in range(n):
                await pg.click('[data-cycle="%s"]' % cid)
        await pg.wait_for_timeout(5200)  # Hinweise verschwinden lassen
        await pg.evaluate("window.scrollTo(0, 0); document.getElementById('toast').hidden = true")
        await pg.screenshot(path='shots/web-kpal.png')
        await pg.click('#fab')
        await pg.fill('#kiText', 'Wir haben auf dem Pausenplatz mit der Kamera fotografiert und die besten Bilder am Laptop ausgewählt.')
        await pg.click('#kiSend'); await pg.click('#pvOk')
        await pg.wait_for_selector('#kc-code'); await pg.fill('#kc-code', 'Demo'); await pg.click('#kc-ok')
        for _ in range(100):
            if await pg.evaluate("document.querySelectorAll('#kiLog .sugcard').length > 0"): break
            await pg.wait_for_timeout(100)
        await pg.evaluate("document.getElementById('toast').hidden = true; const L = document.getElementById('kiLog'); const c = L.querySelector('.msg.ki'); L.scrollTop = c.offsetTop - L.offsetTop - 8")
        await pg.screenshot(path='shots/web-ki.png')
        await b.close()
asyncio.run(main())
