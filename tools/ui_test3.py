import asyncio, re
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
        ctx = await b.new_context(viewport={'width': 1360, 'height': 900}, accept_downloads=True)
        await ctx.add_init_script("delete window.showSaveFilePicker; delete window.showOpenFilePicker;")
        pg = await ctx.new_page()
        pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
        pg.on('pageerror', lambda e: errors.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(400)
        await pg.click('.actions [data-act="new"]')
        await pg.fill('#nk-name', '3b'); await pg.select_option('#nk-pass', 'z21')
        await pg.fill('#nk-kids', 'Lena Muster\nBen\n\nÖmer')
        await pg.screenshot(path='shots/30-neue-klasse-kinder.png')
        await pg.click('#nk-ok'); await set_pw(pg); await pg.wait_for_timeout(300)
        print('Text eingeklappt:', await pg.is_hidden('#phMore'))
        await pg.screenshot(path='shots/31-pass-eingeklappt.png')
        await pg.click('#headMore'); print('nach mehr sichtbar:', await pg.is_visible('#phMore')); await pg.click('#headMore')
        # Raster über Klick auf den Text
        await pg.click('.ktext[data-open="Z2.1-1.1-1"]'); await pg.wait_for_timeout(200)
        names = await pg.locator('#kg-Z2\\.1-1\\.1-1 .kn').all_inner_texts(); print('Raster:', names)
        lena = await pg.get_attribute('#kg-Z2\\.1-1\\.1-1 .kr:has-text("Lena")', 'data-kcycle')
        await pg.focus('#kg-Z2\\.1-1\\.1-1 .kr:has-text("Lena")'); await pg.keyboard.press('3')
        await pg.focus('#kg-Z2\\.1-1\\.1-1 .kr:has-text("Ben")'); await pg.keyboard.press('2')
        print('Fokus bleibt auf:', await pg.evaluate("document.activeElement.getAttribute('aria-label')"))
        print('Zusammenfassung:', await pg.inner_text('.k[data-id="Z2.1-1.1-1"] .ksum'))
        await pg.screenshot(path='shots/32-raster.png')
        # Menschen-Knopf + Alle Kinder
        await pg.click('.person[data-open="Z2.1-1.1-2"]'); await pg.click('[data-kall="Z2.1-1.1-2"][data-s="1"]')
        print('Alle bearbeitet:', await pg.inner_text('#kg-Z2\\.1-1\\.1-2 .kg-sum'))
        print('Klasse 1.1.1 unverändert:', await pg.get_attribute('.k[data-id="Z2.1-1.1-1"]', 'class'))
        # Sicht eines Kindes
        await pg.click('.kv:has-text("Lena")'); await pg.wait_for_timeout(200)
        print('Kind-Sicht 1.1.1:', await pg.get_attribute('.k[data-id="Z2.1-1.1-1"]', 'class'), '|', await pg.inner_text('#counts'))
        await pg.click('[data-cycle="Z2.1-1.1-3"]')
        print('Lena 1.1.3:', await pg.get_attribute('.k[data-id="Z2.1-1.1-3"]', 'class'))
        await pg.screenshot(path='shots/33-kind-sicht.png')
        await pg.emulate_media(media='print'); await pg.screenshot(path='shots/34-druck-kind.png'); await pg.emulate_media(media='screen')
        await pg.click('.kidnote [data-kview=""]'); await pg.wait_for_timeout(200)
        print('Klasse 1.1.3:', await pg.get_attribute('.k[data-id="Z2.1-1.1-3"]', 'class'))
        # KI: Name wird blockiert
        await pg.click('#fab'); await pg.fill('#kiText', 'Heute hat lena mit der Kamera fotografiert.')
        await pg.evaluate("document.getElementById('kiOhne').open = true"); await pg.click('#kiMd'); await pg.wait_for_timeout(200)
        print('Sperre:', await pg.inner_text('.dlg h2'), '|', await pg.inner_text('.dlg p'))
        await pg.screenshot(path='shots/35-name-gesperrt.png')
        await pg.click('.dlg .btn.primary')
        await pg.fill('#kiText', 'Heute haben die Kinder mit der Kamera fotografiert und die Fotos am Computer sortiert.')
        async with pg.expect_download() as dl:
            await pg.evaluate("document.getElementById('kiOhne').open = true"); await pg.click('#kiMd'); await pg.click('#pvOk')
        d = await dl.value; await d.save_as('/tmp/auftrag2.md')
        md = open('/tmp/auftrag2.md', encoding='utf-8').read()
        leaks = [w for w in ['Lena', 'Muster', 'Ömer', 'Klasse 3b'] if w in md] + (['Ben'] if re.search(r'\bBen\b', md) else [])
        print('Namen im Auftrag:', leaks or 'keine', '| Dateiname:', d.suggested_filename)
        await pg.evaluate("document.getElementById('kiOhne').open = true"); await pg.fill('#kiAnswer', 'KPAL-ANTWORT\nZ2.1-3.2-1 | Die Kinder haben fotografiert.\nKPAL-ENDE')
        await pg.click('#kiParse'); await pg.wait_for_timeout(200)
        await pg.click('.sugcard [data-kids-open="Z2.1-3.2-1"]'); await pg.wait_for_timeout(700)
        print('Raster nach KI offen:', await pg.is_visible('#kg-Z2\\.1-3\\.2-1'))
        await pg.screenshot(path='shots/36-ki-kinder.png')
        await pg.screenshot(path='shots/45-ki-breit.png')
        await pg.click('#kiClose')
        print('FEHLER:', errors)
        await b.close()
asyncio.run(main())
