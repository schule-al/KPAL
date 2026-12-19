"""Ganzer Ablauf mit Kindern und Passwort. Schneidet jede Anfrage der Seite mit und prüft Speicher und Dateien auf Namen."""
import asyncio, re, json
from playwright.async_api import async_playwright
URL = (__import__('pathlib').Path(__file__).resolve().parents[1] / 'dist' / 'KPAL.html').as_uri()
NAMES = ['Lena', 'Muster', 'Ömer', 'Yilmaz']
PW = 'Sonnenblume-3b-2026'

async def set_pw(pg, pw=PW):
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
    reqs, errors, csp = [], [], []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        ctx = await b.new_context(viewport={'width': 1920, 'height': 1080}, accept_downloads=True)
        await ctx.add_init_script("delete window.showSaveFilePicker; delete window.showOpenFilePicker;")
        pg = await ctx.new_page()
        pg.on('request', lambda r: reqs.append(r.url[:80]))
        pg.on('console', lambda m: (csp if 'Content Security Policy' in m.text else errors).append(m.text[:200]) if m.type in ('error', 'warning') else None)
        pg.on('pageerror', lambda e: errors.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(400)
        await pg.click('.actions [data-act="new"]'); await pg.fill('#nk-name', '3b'); await pg.select_option('#nk-pass', 'z21')
        await pg.fill('#nk-kids', 'Lena Muster\nÖmer Yilmaz'); await pg.click('#nk-ok')
        await pg.wait_for_selector('#sp-1')
        print('Passwort-Fenster:', await pg.inner_text('.dlg h2'), '| Hinweis Notfallschlüssel:', 'nur noch mit dem Notfallschlüssel' in await pg.inner_text('.dlg'))
        await pg.screenshot(path='shots/80-passwort.png')
        await pg.fill('#sp-1', 'kurz'); await pg.fill('#sp-2', 'kurz'); await pg.click('#sp-go')
        print('Zu kurz:', await pg.inner_text('#sp-err'))
        await set_pw(pg)
        await pg.click('[data-cycle="Z2.1-1.1-1"]'); await pg.click('[data-cycle="Z2.1-1.1-1"]')
        await pg.click('.person[data-open="Z2.1-1.1-2"]'); await pg.focus('#kg-Z2\\.1-1\\.1-2 .kr:has-text("Lena")'); await pg.keyboard.press('3')
        await pg.wait_for_timeout(500)
        # Speicher im Browser
        store = await pg.evaluate("JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k=>[k, localStorage.getItem(k)])))")
        print('Namen im Browser-Speicher:', [n for n in NAMES if n in store] or 'keine', '| verschlüsselt:', '\\"enc\\"' in store and '\\"ct\\"' in store)
        # KI-Auftrag, Kopie, Export
        await pg.click('#fab'); await pg.fill('#kiText', 'Wir haben mit der Kamera fotografiert.')
        async with pg.expect_download() as d1:
            await pg.evaluate("document.getElementById('kiOhne').open = true"); await pg.click('#kiMd'); await pg.click('#pvOk')
        md = open(await (await d1.value).path(), encoding='utf-8').read()
        print('Namen im KI-Auftrag:', [n for n in NAMES if n in md] or 'keine')
        await pg.click('#kiClose')
        await pg.click('#klasseBtn'); await pg.wait_for_timeout(200)
        print('Klasse-Seite:', (await pg.inner_text('.encinfo'))[:60])
        async with pg.expect_download() as d2:
            await pg.click('.manage [data-act="export"]'); await pg.click('#ccOk')
        kp = open(await (await d2.value).path(), 'rb').read()
        print('Namen in der Klassenkopie:', [n for n in NAMES if n.encode() in kp] or 'keine')
        # Sperren und wieder entsperren
        await pg.click('#lockBtn'); await pg.wait_for_timeout(400)
        body = await pg.inner_text('body')
        print('Gesperrt:', await pg.inner_text('.manage h1'), '| Namen sichtbar:', any(n in body for n in NAMES))
        await pg.reload(); await pg.wait_for_timeout(500)
        print('Nach Neuladen:', await pg.inner_text('.manage h1'))
        await pg.screenshot(path='shots/81-gesperrt.png')
        await pg.fill('#unlockPw', 'falsches-passwort'); await pg.press('#unlockPw', 'Enter')
        await pg.wait_for_selector('#unlockErr:not([hidden])', timeout=20000)
        print('Falsch:', await pg.inner_text('#unlockErr'))
        await pg.fill('#unlockPw', PW); await pg.click('#unlockBtn')
        await pg.wait_for_selector('.k[data-id="Z2.1-1.1-1"]', timeout=20000)
        print('Entsperrt, 1.1.1:', await pg.get_attribute('.k[data-id="Z2.1-1.1-1"]', 'class'), '| Kinder:', await pg.locator('.toc-kd .kv').all_inner_texts())
        # Passwort ändern, dann mit neuem Passwort entsperren
        await pg.click('#klasseBtn'); await pg.click('#pwChange'); await set_pw(pg, 'Neues-Passwort-99')
        await pg.click('#lockBtn'); await pg.wait_for_timeout(300)
        await pg.fill('#unlockPw', PW); await pg.click('#unlockBtn'); await pg.wait_for_selector('#unlockErr:not([hidden])', timeout=20000)
        await pg.fill('#unlockPw', 'Neues-Passwort-99'); await pg.click('#unlockBtn'); await pg.wait_for_selector('.k', timeout=20000)
        print('Altes Passwort abgelehnt, neues angenommen: ja')
        # Auswertung
        ext = sorted(set(u for u in reqs if not u.startswith(('file://', 'blob:', 'data:'))))
        print('Anfragen der Seite gesamt:', len(reqs), '| nach aussen:', ext or 'keine')
        print('Blockierte Versuche (CSP):', csp or 'keine')
        print('FEHLER:', errors)
        await b.close()
asyncio.run(main())
