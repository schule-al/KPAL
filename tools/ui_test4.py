import asyncio, re, zipfile, json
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
        await pg.fill('#nk-name', '3b'); await pg.select_option('#nk-pass', 'z21'); await pg.fill('#nk-kids', 'Lena Muster\nBen\nÖmer')
        await pg.click('#nk-ok'); await set_pw(pg); await pg.wait_for_timeout(300)
        # Raster: Alle-Knöpfe in Reihenfolge offen, bearbeitet, gefestigt
        await pg.click('.person[data-open="Z2.1-1.1-1"]')
        print('Alle-Knöpfe:', await pg.locator('#kg-Z2\\.1-1\\.1-1 .kg-all button').all_inner_texts())
        await pg.focus('#kg-Z2\\.1-1\\.1-1 .kr:has-text("Lena")'); await pg.keyboard.press('3')
        await pg.focus('#kg-Z2\\.1-1\\.1-1 .kr:has-text("Ben")'); await pg.keyboard.press('2')
        await pg.screenshot(path='shots/40-raster-alle.png', clip={'x': 380, 'y': 360, 'width': 900, 'height': 300})
        # Einstellungen -> Klasse verwalten
        await pg.click('#klasseBtn'); await pg.wait_for_timeout(300)
        print('Seite:', await pg.inner_text('.manage h1'), '| KI-Knopf sichtbar:', await pg.is_visible('#fab'), '| Kompetenzen auf Seite:', await pg.locator('.k').count())
        await pg.fill('#kadd', 'Mia\nNoah'); await pg.click('#kaddBtn'); await pg.wait_for_timeout(200)
        await pg.fill('input[data-kren]:near(:text("Ömer"))', 'Ömer Y.') if False else None
        ren = pg.locator('.kidrows input').nth(3)
        await ren.fill('Noah K.'); await ren.press('Tab'); await pg.wait_for_timeout(150)
        print('Kinder:', [await x.input_value() for x in await pg.locator('.kidrows input').all()])
        await pg.screenshot(path='shots/42-klasse-verwalten.png', full_page=True)
        # Kind exportieren mit Warnung
        await pg.click('.kidrows li:has(input[value="Lena Muster"]) .kmenu summary'); await pg.click('.kidrows li:has(input[value="Lena Muster"]) [data-kexp]'); await pg.wait_for_timeout(150)
        print('Warnung:', await pg.inner_text('.dlg h2'), '| Knopf gesperrt:', await pg.is_disabled('#kxGo'))
        await pg.screenshot(path='shots/43-warnung-export.png')
        await pg.fill('#kx-1', 'Weitergabe-42'); await pg.fill('#kx-2', 'Weitergabe-42'); await pg.check('#kxOk')
        async with pg.expect_download() as dl:
            await pg.click('#kxGo')
        d = await dl.value; await d.save_as('/tmp/lena.kpalk'); print('Datei:', d.suggested_filename)
        raw = open('/tmp/lena.kpalk','rb').read()
        print('Kinderdatei verschlüsselt, ohne Namen:', b'Lena' not in raw and b'Muster' not in raw and b'Ben' not in raw)
        # Kopie der Klasse mit Warnung
        async with pg.expect_download() as dl2:
            await pg.click('.manage [data-act="export"]'); await pg.wait_for_timeout(150)
            print('Warnung Klassenkopie:', await pg.inner_text('.dlg h2'))
            await pg.click('#ccOk')
        print('Klassenkopie:', (await dl2.value).suggested_filename)
        # Zweite Klasse, Kind übernehmen
        await pg.click('.manage .more > summary'); await pg.click('.manage [data-act="new"]'); await pg.fill('#nk-name', '4a'); await pg.select_option('#nk-pass', 'z22'); await pg.fill('#nk-kids', 'Sara')
        await pg.click('#nk-ok'); await set_pw(pg); await pg.wait_for_timeout(300)
        print('Nach Anlegen auf Seite:', await pg.inner_text('.manage h1'), await pg.inner_text('#mc-h'))
        async with pg.expect_file_chooser() as fc:
            await pg.click('#kImport')
        await (await fc.value).set_files('/tmp/lena.kpalk'); await pg.wait_for_selector('#pp-pw')
        await pg.fill('#pp-pw', 'falsch-falsch'); await pg.click('#pp-ok'); await pg.wait_for_selector('#pp-err:not([hidden])', timeout=15000)
        print('Falsches Passwort:', await pg.inner_text('#pp-err'))
        await pg.fill('#pp-pw', 'Weitergabe-42'); await pg.click('#pp-ok'); await pg.wait_for_selector('#okBtn', timeout=15000)
        print('Frage:', await pg.inner_text('.dlg p'))
        await pg.click('#okBtn'); await pg.wait_for_timeout(300)
        print('Kinder 4a:', [await x.input_value() for x in await pg.locator('.kidrows input').all()])
        # Stand kommt mit: 3./4.-Pass, Sicht Lena
        await pg.evaluate("location.hash='#z21'"); await pg.wait_for_timeout(500)
        print('Ansicht:', await pg.evaluate('location.hash'), '| Kinder links:', await pg.locator('.kv').all_inner_texts())
        await pg.screenshot(path='shots/44-debug.png')
        await pg.click('.kv:has-text("Lena")', timeout=3000); await pg.wait_for_timeout(200)
        print('Lena in 4a, 3./4. 1.1.1:', await pg.get_attribute('.k[data-id="Z2.1-1.1-1"]', 'class'))
        # Klassendatei als Kind übernehmen -> Fehler
        await pg.evaluate("location.hash='#klasse'"); await pg.wait_for_timeout(400)
        await dl2.value
        await (await dl2.value).save_as('/tmp/klasse.kpal')
        async with pg.expect_file_chooser() as fc2:
            await pg.click('#kImport')
        await (await fc2.value).set_files('/tmp/klasse.kpal'); await pg.wait_for_timeout(300)
        print('Falsche Datei:', await pg.inner_text('#toast'))
        # Entfernen mit zwei Klicks
        await pg.click('.kidrows li:has(input[value="Sara"]) .kmenu summary')
        btn = pg.locator('.kidrows li:has(input[value="Sara"]) [data-kdel]')
        await btn.click(); print('Erster Klick:', await btn.inner_text()); await btn.click(); await pg.wait_for_timeout(200)
        print('Nach Entfernen:', [await x.input_value() for x in await pg.locator('.kidrows input').all()])
        print('FEHLER:', errors)
        await b.close()
asyncio.run(main())
