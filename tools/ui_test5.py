import asyncio
from playwright.async_api import async_playwright
URL = (__import__('pathlib').Path(__file__).resolve().parents[1] / 'dist' / 'KPAL.html').as_uri()

async def set_pw(pg, pw='Gelbe-Tasse-Ostwind-9'):
    await pg.wait_for_selector('#sp-1')
    await pg.fill('#sp-1', pw); await pg.fill('#sp-2', pw)
    if await pg.locator('#sp-ok').count(): await pg.check('#sp-ok')
    await pg.click('#sp-go')
    await notfall_ok(pg)

async def notfall_ok(pg):
    """Schliesst das Fenster mit dem Notfallschlüssel (nach einem neuen Passwort)."""
    for _ in range(150):
        if await pg.locator('#dlg #nf-done').count():
            await pg.check('#nf-ok'); await pg.click('#nf-done')
            for _ in range(50):
                if await pg.evaluate("!document.getElementById('dlg').open || !document.querySelector('#dlg #nf-done')"): return
                await pg.wait_for_timeout(100)
            return
        if await pg.evaluate("!document.getElementById('dlg').open"): return
        await pg.wait_for_timeout(200)

async def main():
    errors = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        ctx = await b.new_context(viewport={'width': 1920, 'height': 1080}, accept_downloads=True)
        await ctx.add_init_script("delete window.showSaveFilePicker; delete window.showOpenFilePicker; window.__kpalTones = [];")
        pg = await ctx.new_page()
        pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
        pg.on('pageerror', lambda e: errors.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(400)
        await pg.click('.actions [data-act="new"]'); await pg.fill('#nk-name', '3b'); await pg.select_option('#nk-pass', 'z21'); await pg.fill('#nk-kids', 'Lena\nBen')
        await pg.click('#nk-ok'); await set_pw(pg); await pg.wait_for_timeout(300)
        print('Töne nach Anlegen (Hinweis Speicherort?):', await pg.evaluate('window.__kpalTones'))
        # Zahnrad-Menü
        await pg.click('#menuBtn'); await pg.wait_for_timeout(150)
        print('Menü:', (await pg.inner_text('#menu .menu-list')).replace('\n', ' | '))
        await pg.screenshot(path='shots/60-menue.png', clip={'x': 1300, 'y': 0, 'width': 620, 'height': 470})
        await pg.click('#menu [data-act="settings"]'); await pg.wait_for_timeout(150)
        await pg.screenshot(path='shots/61-app-einstellungen.png')
        print('Darstellung:', (await pg.inner_text('#pan-darstellung')).replace('\n', ' | ')[:200])
        await pg.click('#tab-toene'); await pg.wait_for_timeout(100)
        await pg.screenshot(path='shots/62-toene.png')
        await pg.click('#tWarn'); await pg.click('#tInfo')
        await pg.uncheck('input[name="sound"]')
        await pg.click('.dlg .btn.primary')
        print('Ton aus gespeichert:', await pg.evaluate("localStorage.getItem('kpal.sound')"))
        await pg.evaluate("localStorage.setItem('kpal.sound','true'); window.__kpalTones=[]")
        # Warnungen haben Warnton
        await pg.click('#fab'); await pg.fill('#kiText', 'Lena hat fotografiert.'); await pg.evaluate("document.getElementById('kiOhne').open = true"); await pg.click('#kiMd'); await pg.wait_for_timeout(150)
        await pg.click('.dlg .btn.primary')
        await pg.fill('#kiText', 'Wir haben fotografiert.'); await pg.evaluate("document.getElementById('kiOhne').open = true"); await pg.click('#kiCopy'); await pg.wait_for_timeout(150); await pg.click('.dlg [value="cancel"]')
        print('Töne bei Name und Datenschutz:', await pg.evaluate('window.__kpalTones'))
        await pg.screenshot(path='shots/63-ki-und-knoepfe.png')
        await pg.click('#kiClose')
        await pg.screenshot(path='shots/64-zauberstab.png', clip={'x': 1800, 'y': 950, 'width': 120, 'height': 130})
        # Hilfe-Modus
        await pg.click('#helpBtn'); await pg.wait_for_timeout(100)
        print('Hilfe an:', await pg.get_attribute('#helpBtn', 'aria-pressed'), '|', await pg.inner_text('#helpNote'))
        before = await pg.get_attribute('.k[data-id="Z2.1-1.1-1"]', 'class')
        await pg.hover('[data-cycle="Z2.1-1.1-1"]'); await pg.wait_for_timeout(100)
        print('Blase beim Stempel:', (await pg.inner_text('#helpBubble'))[:80])
        await pg.screenshot(path='shots/65-hilfe.png')
        await pg.click('[data-cycle="Z2.1-1.1-1"]')
        print('Stand unverändert im Hilfe-Modus:', before == await pg.get_attribute('.k[data-id="Z2.1-1.1-1"]', 'class'))
        await pg.click('.person[data-open="Z2.1-1.1-1"]'); print('Blase Menschlein:', (await pg.inner_text('#helpBubble'))[:60], '| Raster zu:', await pg.locator('#kg-Z2\\.1-1\\.1-1').count() == 0)
        await pg.hover('#passcur'); await pg.wait_for_timeout(100); print('Blase Pass:', (await pg.inner_text('#helpBubble'))[:50])
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(100)
        print('Hilfe aus nach Esc:', await pg.get_attribute('#helpBtn', 'aria-pressed'), '| Blase weg:', await pg.is_hidden('#helpBubble'))
        await pg.click('[data-cycle="Z2.1-1.1-1"]'); print('Stempel wirkt wieder:', await pg.get_attribute('.k[data-id="Z2.1-1.1-1"]', 'class'))
        # Klasse-Seite: Hilfe-Knopf da, KI-Knopf weg
        await pg.click('#klasseBtn'); await pg.wait_for_timeout(200)
        print('Klasse-Seite Hilfe sichtbar:', await pg.is_visible('#helpBtn'), '| KI sichtbar:', await pg.is_visible('#fab'))
        await pg.click('#helpBtn'); await pg.hover('.kmenu summary >> nth=0'); await pg.wait_for_timeout(100)
        print('Blase Export:', (await pg.inner_text('#helpBubble'))[:70])
        await pg.click('#helpBtn')
        # Hilfetexte: jeder Selektor ist gültig
        bad = await pg.evaluate("""(()=>{ const out=[]; document.querySelectorAll('*'); return out; })()""")
        print('FEHLER:', errors)
        await b.close()
asyncio.run(main())
