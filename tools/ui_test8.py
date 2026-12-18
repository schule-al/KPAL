"""Layout der Kompetenz-Zeilen: Text breit, Knöpfe rechts daneben. Mit und ohne Klasse, mit KI-Vorschlag, auf MacBook- und Laptop-Breite."""
import asyncio, json
from pathlib import Path
from playwright.async_api import async_playwright
ROOT = Path(__file__).resolve().parents[1]
URL = (ROOT / 'dist' / 'KPAL.html').as_uri()
KI = json.load(open(ROOT / 'ki.json', encoding='utf-8'))['url'].rstrip('/')

MESSUNG = """(id) => {
  const k = document.querySelector('.k[data-id="' + id + '"]');
  const kt = k.querySelector('.kt').getBoundingClientRect();
  const btn = k.querySelector('.kbtns').getBoundingClientRect();
  const row = k.getBoundingClientRect();
  const sug = k.querySelector('.sugnote');
  return { row: Math.round(row.width), kt: Math.round(kt.width), ktRight: Math.round(kt.right), btnLeft: Math.round(btn.left),
           sameLine: Math.abs(kt.top - btn.top) < 12, sug: sug ? Math.round(sug.getBoundingClientRect().width) : null };
}"""

def pruefe(name, m, fehler):
    ok = m['kt'] > m['row'] * 0.5 and m['btnLeft'] >= m['ktRight'] - 1 and m['sameLine'] and (m['sug'] is None or m['sug'] > m['row'] * 0.4)
    print(name, 'OK' if ok else 'FALSCH', m)
    if not ok: fehler.append(name)

async def main():
    fehler = []
    cors = {'Access-Control-Allow-Origin': 'null', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Content-Type': 'application/json'}
    async def worker(route, request):
        if request.method == 'OPTIONS': await route.fulfill(status=204, headers=cors); return
        if request.url.endswith('/pruefen'): await route.fulfill(status=200, headers=cors, body='{"ok":true}'); return
        t = 'KPAL-ANTWORT\nZ2.1-1.1-2 | Die Klasse hat die Helligkeit des Bildschirms angepasst, was eine Grundeinstellung ist.\nKPAL-ENDE'
        await route.fulfill(status=200, headers=cors, body=json.dumps({'text': t}))
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        for w, h in ((1512, 982), (1280, 800)):
            ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2)
            await ctx.add_init_script("delete window.showSaveFilePicker; delete window.showOpenFilePicker;")
            await ctx.route(KI + '/**', worker)
            pg = await ctx.new_page()
            await pg.goto(URL); await pg.wait_for_timeout(300)
            # ohne Klasse: Pass nur ansehen
            await pg.click('.passbtn[data-open-pass="z21"]')
            await pg.wait_for_selector('.k[data-id="Z2.1-1.1-2"]')
            pruefe(f'{w}px ohne Klasse', await pg.evaluate(MESSUNG, 'Z2.1-1.1-2'), fehler)
            await pg.click('#fab'); await pg.fill('#kiText', 'Wir haben die Helligkeit eingestellt.')
            await pg.click('#kiSend'); await pg.click('#pvOk'); await pg.wait_for_selector('#kc-code'); await pg.fill('#kc-code', 'x'); await pg.click('#kc-ok')
            await pg.wait_for_selector('.k[data-id="Z2.1-1.1-2"] .sugnote')
            await pg.click('#kiClose')
            pruefe(f'{w}px ohne Klasse mit KI-Vorschlag', await pg.evaluate(MESSUNG, 'Z2.1-1.1-2'), fehler)
            await pg.evaluate("document.getElementById('toast').hidden = true")
            await pg.locator('.k[data-id="Z2.1-1.1-2"]').scroll_into_view_if_needed()
            await pg.screenshot(path=f'shots/95-ohne-klasse-{w}.png')
            # mit Klasse
            await pg.goto(URL); await pg.wait_for_timeout(300)
            await pg.click('.actions [data-act="new"]'); await pg.fill('#nk-name', '4a'); await pg.select_option('#nk-pass', 'z21'); await pg.click('#nk-ok')
            await pg.wait_for_selector('.k[data-id="Z2.1-1.1-2"]')
            pruefe(f'{w}px mit Klasse', await pg.evaluate(MESSUNG, 'Z2.1-1.1-2'), fehler)
            await ctx.close()
        await b.close()
    print('FEHLER:', fehler)
asyncio.run(main())
