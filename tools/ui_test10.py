"""Notfallschlüssel und Merkhilfe: anlegen, PDF, sperren, mit Schlüssel öffnen, neues Passwort,
neuer Schlüssel macht den alten ungültig, Kopie mit Schlüssel öffnen, alte Klassen (v1) übernehmen."""
import asyncio, re, subprocess
from playwright.async_api import async_playwright
URL = (__import__('pathlib').Path(__file__).resolve().parents[1] / 'dist' / 'KPAL.html').as_uri()
PW = 'Klasse-Notfall-2026'
CODE_RE = re.compile(r'^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){5}$')
FEHLER = []

def ok(bed, text):
    print(('OK   ' if bed else 'FEHLT') + ' ' + text)
    if not bed: FEHLER.append(text)

async def warte(pg, js, ms=30000):
    for _ in range(ms // 100):
        if await pg.evaluate(js): return
        await pg.wait_for_timeout(100)
    raise AssertionError('Zeitüberschreitung: ' + js)

async def notfall_fertig(pg):
    await pg.wait_for_selector('#nf-done', timeout=30000)
    code = (await pg.inner_text('.nfcode')).strip()
    await pg.check('#nf-ok'); await pg.click('#nf-done')
    await warte(pg, "!document.getElementById('dlg').open")
    return code

async def sperren(pg):
    await pg.click('#klasseBtn'); await pg.wait_for_selector('#lockBtn'); await pg.click('#lockBtn')
    await pg.wait_for_selector('#unlockPw')

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        ctx = await b.new_context(accept_downloads=True, viewport={'width': 1440, 'height': 900})
        await ctx.add_init_script("delete window.showSaveFilePicker; delete window.showOpenFilePicker;")
        pg = await ctx.new_page()
        seitenfehler = []
        pg.on('pageerror', lambda e: seitenfehler.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.click('.actions [data-act="new"]'); await pg.fill('#nk-name', '5c'); await pg.select_option('#nk-pass', 'z22')
        await pg.fill('#nk-kids', 'Lena Muster\nÖmer Yilmaz'); await pg.click('#nk-ok')
        await pg.wait_for_selector('#sp-1')
        ok('nur noch mit dem Notfallschlüssel' in await pg.inner_text('.dlg'), 'Hinweis zum Notfallschlüssel beim Passwort')
        await pg.fill('#sp-1', PW); await pg.fill('#sp-2', PW); await pg.check('#sp-ok')
        await pg.fill('#sp-mh', 'Tipp: ' + PW); await pg.click('#sp-go')
        ok('darf das Passwort nicht' in await pg.inner_text('#sp-err'), 'Merkhilfe mit Passwort abgelehnt')
        await pg.fill('#sp-mh', 'Velo von Lena'); await pg.click('#sp-go')
        ok('Name aus der Klasse' in await pg.inner_text('#sp-err'), 'Merkhilfe mit Kindername abgelehnt')
        await pg.fill('#sp-mh', 'Name meines ersten Velos'); await pg.click('#sp-go')
        await pg.wait_for_selector('#nf-done', timeout=30000)
        code = (await pg.inner_text('.nfcode')).strip()
        ok(bool(CODE_RE.match(code)), 'Notfallschlüssel im Format XXXX-…: ' + code)
        await pg.screenshot(path='shots/90-notfall.png')
        await pg.click('#nf-done')
        ok(not await pg.is_hidden('#nf-err'), 'Fertig erst nach dem Häkchen')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("document.getElementById('dlg').open && !!document.querySelector('#nf-done')"), 'Esc schliesst das Fenster nicht ohne Häkchen')
        async with pg.expect_download() as dl:
            await pg.click('#nf-save')
        d = await dl.value
        pdf = open(await d.path(), 'rb').read()
        ok(pdf.startswith(b'%PDF-1.4') and code.encode() in pdf, 'PDF gespeichert mit Schlüssel: ' + d.suggested_filename)
        open('/tmp/notfall.pdf', 'wb').write(pdf)
        txt = subprocess.run(['pdftotext', '-layout', '/tmp/notfall.pdf', '-'], capture_output=True, text=True).stdout
        ok('«5c»' in txt and code in txt and 'Passwort vergessen?' in txt, 'PDF-Text: Klasse, Schlüssel, Anleitung')
        ok(not any(n in txt for n in ('Lena', 'Ömer', 'Muster', 'Yilmaz')), 'keine Kindernamen im PDF')
        await pg.check('#nf-ok'); await pg.click('#nf-done')
        await warte(pg, "!document.getElementById('dlg').open")
        store = await pg.evaluate("JSON.stringify(localStorage)")
        ok(code not in store and code.replace('-', '') not in store, 'Schlüssel nicht im Klartext im Browser gespeichert')
        # Klasse verwalten
        await pg.click('#klasseBtn'); await pg.wait_for_selector('.encdl')
        enc = await pg.inner_text('.encdl')
        ok('Name meines ersten Velos' in enc and 'erstellt am' in enc, 'Klasse verwalten zeigt Merkhilfe und Notfallschlüssel')
        await pg.screenshot(path='shots/91-verschluesselung.png')
        await pg.click('#mhEdit'); await pg.fill('#mh-in', 'Ömer weiss es'); await pg.click('#mh-ok')
        ok('Name aus der Klasse' in await pg.inner_text('#mh-err'), 'Merkhilfe ändern: Kindername abgelehnt')
        await pg.fill('#mh-in', 'Erstes Velo, Farbe und Jahr'); await pg.click('#mh-ok')
        await warte(pg, "!document.getElementById('dlg').open")
        ok('Erstes Velo, Farbe und Jahr' in await pg.inner_text('.encdl'), 'Merkhilfe geändert')
        # Sperren, neu laden: Merkhilfe sichtbar, Notfallschlüssel
        await pg.click('#lockBtn'); await pg.wait_for_selector('#unlockPw')
        await pg.reload(); await pg.wait_for_selector('#unlockPw')
        ok('Erstes Velo, Farbe und Jahr' in await pg.inner_text('.merk'), 'Sperrbildschirm zeigt die Merkhilfe')
        await pg.screenshot(path='shots/92-gesperrt-notfall.png')
        await pg.fill('#nfCode', '1234'); await pg.click('#nfBtn')
        await pg.wait_for_selector('#nfErr:not([hidden])')
        ok('24 Zeichen' in await pg.inner_text('#nfErr'), 'zu kurzer Schlüssel: ' + await pg.inner_text('#nfErr'))
        await pg.fill('#nfCode', 'AAAA-BBBB-CCCC-DDDD-EEEE-FFFF'); await pg.press('#nfCode', 'Enter')
        await warte(pg, "document.getElementById('nfErr').textContent.indexOf('passt nicht') >= 0")
        ok(True, 'falscher Schlüssel abgelehnt')
        await pg.fill('#nfCode', code.lower().replace('-', ' ')); await pg.click('#nfBtn')
        await pg.wait_for_selector('#sp-1', timeout=30000)
        h2 = await pg.inner_text('.dlg h2')
        ok('Neues Passwort' in h2 and not await pg.locator('#sp-ok').count(), 'nach dem Schlüssel: neues Passwort setzen')
        ok(await pg.locator('.toc-kd .kv').count() == 2, 'Klasse ist offen (2 Kinder)')
        await pg.fill('#sp-1', 'Neues-Notfall-77'); await pg.fill('#sp-2', 'Neues-Notfall-77'); await pg.click('#sp-go')
        await warte(pg, "!document.getElementById('dlg').open")
        await sperren(pg)
        await pg.fill('#unlockPw', PW); await pg.click('#unlockBtn'); await pg.wait_for_selector('#unlockErr:not([hidden])', timeout=20000)
        await pg.fill('#unlockPw', 'Neues-Notfall-77'); await pg.click('#unlockBtn'); await pg.wait_for_selector('.k', timeout=20000)
        ok(True, 'altes Passwort abgelehnt, neues angenommen')
        # Schlüssel gilt weiter; «Später» lässt das Passwort
        await sperren(pg)
        await pg.fill('#nfCode', code); await pg.click('#nfBtn'); await pg.wait_for_selector('#sp-1', timeout=30000)
        await pg.click('.dlg button[value="cancel"]'); await pg.wait_for_timeout(300)
        ok('alte Passwort gilt weiter' in await pg.inner_text('#toast'), 'Später: ' + await pg.inner_text('#toast'))
        # Neuer Schlüssel: alter gilt nicht mehr
        await pg.click('#klasseBtn'); await pg.click('#nfNew'); await pg.click('#okBtn')
        code2 = await notfall_fertig(pg)
        ok(code2 != code and bool(CODE_RE.match(code2)), 'neuer Notfallschlüssel erstellt')
        # Kopie herunterladen (für später)
        async with pg.expect_download() as dl2:
            await pg.click('.manage [data-act="export"]'); await pg.click('#ccOk')
        kopie = await (await dl2.value).path()
        open('/tmp/kopie5c.kpal', 'wb').write(open(kopie, 'rb').read())
        await pg.click('#klasseBtn'); await pg.click('#lockBtn'); await pg.wait_for_selector('#nfCode')
        await pg.fill('#nfCode', code); await pg.click('#nfBtn')
        await warte(pg, "document.getElementById('nfErr').textContent.indexOf('passt nicht') >= 0")
        await pg.fill('#nfCode', code2); await pg.click('#nfBtn'); await pg.wait_for_selector('#sp-1', timeout=30000)
        ok(True, 'alter Schlüssel abgelehnt, neuer angenommen')
        await pg.click('.dlg button[value="cancel"]')

        # Kopie in einem anderen Browser öffnen: Merkhilfe und Notfallschlüssel
        ctx2 = await b.new_context(accept_downloads=True, viewport={'width': 1440, 'height': 900})
        await ctx2.add_init_script("delete window.showSaveFilePicker; delete window.showOpenFilePicker;")
        pg2 = await ctx2.new_page(); pg2.on('pageerror', lambda e: seitenfehler.append(str(e)))
        await pg2.goto(URL); await pg2.wait_for_timeout(300)
        async with pg2.expect_file_chooser() as fc:
            await pg2.click('.actions [data-act="open"]')
        await (await fc.value).set_files('/tmp/kopie5c.kpal')
        await pg2.wait_for_selector('#pp-pw')
        ok('Erstes Velo' in await pg2.inner_text('.dlg .merk'), 'Datei öffnen zeigt die Merkhilfe')
        await pg2.click('#pp-nf'); await pg2.fill('#pp-pw', 'ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ-ZZZZ'); await pg2.click('#pp-ok')
        await pg2.wait_for_selector('#pp-err:not([hidden])', timeout=20000)
        ok('passt nicht' in await pg2.inner_text('#pp-err'), 'Datei: falscher Schlüssel abgelehnt')
        await pg2.fill('#pp-pw', code2); await pg2.click('#pp-ok')
        await pg2.wait_for_selector('#sp-1', timeout=30000)
        ok(await pg2.locator('.toc-kd .kv').count() == 2, 'Kopie mit Notfallschlüssel geöffnet, neues Passwort gefragt')
        await pg2.fill('#sp-1', 'Drittes-Passwort-88'); await pg2.fill('#sp-2', 'Drittes-Passwort-88'); await pg2.click('#sp-go')
        await warte(pg2, "!document.getElementById('dlg').open")
        await sperren(pg2)
        await pg2.fill('#unlockPw', 'Drittes-Passwort-88'); await pg2.click('#unlockBtn'); await pg2.wait_for_selector('.k', timeout=20000)
        ok(True, 'im anderen Browser mit neuem Passwort entsperrt')

        # Alte Klasse (Version vor dem Notfallschlüssel) wird übernommen
        ctx3 = await b.new_context(viewport={'width': 1440, 'height': 900})
        pg3 = await ctx3.new_page(); pg3.on('pageerror', lambda e: seitenfehler.append(str(e)))
        await pg3.goto(URL); await pg3.wait_for_timeout(300)
        await pg3.evaluate("""async () => {
            const now = new Date().toISOString();
            let d = KPAL.newClass({ name: '6a', schuljahr: '2026/27', activePass: 'z22' }, now);
            d = KPAL.addKinder(d, ['Mia Beispiel'], now).data;
            const salt = KPAL.newSalt(); const key = await KPAL.deriveKey('Altes-Passwort-1', salt, KPAL.KDF_ITER);
            const env = await KPAL._encryptClassV1(d, key, salt, KPAL.KDF_ITER);
            localStorage.setItem('kpal.class.' + d.id, JSON.stringify(env));
            localStorage.setItem('kpal.classes', JSON.stringify([{ id: d.id, name: '6a', schuljahr: '2026/27', updated: d.updated, fileName: '', lastExport: null, enc: true }]));
            localStorage.setItem('kpal.current', JSON.stringify(d.id));
        }""")
        await pg3.reload(); await pg3.wait_for_selector('#unlockPw')
        ok('noch keinen Notfallschlüssel' in await pg3.inner_text('.manage'), 'alte Klasse: Hinweis ohne Notfallschlüssel')
        await pg3.fill('#unlockPw', 'Altes-Passwort-1'); await pg3.click('#unlockBtn')
        await pg3.wait_for_selector('#okBtn', timeout=30000)
        ok('Neu: der Notfallschlüssel' in await pg3.inner_text('.dlg h2'), 'nach dem Entsperren: Notfallschlüssel angeboten')
        v = await pg3.evaluate("(() => { const id = JSON.parse(localStorage.getItem('kpal.current')); return JSON.parse(localStorage.getItem('kpal.class.' + id)).enc.v; })()")
        ok(v == 2, 'alte Klasse auf neues Format umgestellt')
        await pg3.click('#okBtn')
        code3 = await notfall_fertig(pg3)
        nf = await pg3.evaluate("(() => { const id = JSON.parse(localStorage.getItem('kpal.current')); return !!JSON.parse(localStorage.getItem('kpal.class.' + id)).enc.nf; })()")
        ok(nf and bool(CODE_RE.match(code3)), 'Notfallschlüssel für alte Klasse gespeichert')
        await sperren(pg3)
        await pg3.fill('#unlockPw', 'Altes-Passwort-1'); await pg3.click('#unlockBtn'); await pg3.wait_for_selector('.k', timeout=20000)
        ok(not await pg3.locator('#dlg[open]').count(), 'kein zweites Angebot nach dem Entsperren')
        await sperren(pg3)
        await pg3.fill('#nfCode', code3); await pg3.click('#nfBtn'); await pg3.wait_for_selector('#sp-1', timeout=30000)
        ok(True, 'alte Klasse mit neuem Notfallschlüssel geöffnet')
        ok(not seitenfehler, 'keine Seitenfehler ' + str(seitenfehler))
        await b.close()
    print('FEHLER:', FEHLER)

asyncio.run(main())
