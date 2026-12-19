"""Alpha 0.9 (Bedienung): Raster, Tastatur, Kinder-Knöpfe, klebender Kopf, Balken in der Übersicht, Kind-Band,
beschriftete Knöpfe, Speicherstand, erste Schritte, Klasse verwalten, KI neben dem Pass, Beispiele, Notizen, Drucken."""
import asyncio, json
from playwright.async_api import async_playwright
URL = (__import__('pathlib').Path(__file__).resolve().parents[1] / 'dist' / 'KPAL.html').as_uri()
KI = 'https://kpal-ki.chule-al.workers.dev'
PW = 'Wolke-Kompass-Bergbach-7'
FEHLER = []

def ok(bed, text):
    print(('OK   ' if bed else 'FEHLT') + ' ' + text)
    if not bed: FEHLER.append(text)

async def warte(pg, js, ms=20000):
    for _ in range(ms // 100):
        if await pg.evaluate(js): return
        await pg.wait_for_timeout(100)
    raise AssertionError('Zeitüberschreitung: ' + js)

def cls(c): return c.split()

async def main():
    cors = {'Access-Control-Allow-Origin': 'null', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Content-Type': 'application/json'}
    async def worker(route, request):
        if request.method == 'OPTIONS': await route.fulfill(status=204, headers=cors); return
        if request.url.endswith('/pruefen'):
            await route.fulfill(status=200, headers=cors, body=json.dumps({'ok': True, 'kpal': 2, 'einrichtung': {'version': 'x', 'begrenzung': 'cloudflare', 'schulcodeKurz': False, 'recherche': 'an'}})); return
        await route.fulfill(status=200, headers=cors, body=json.dumps({'text': 'KPAL-ANTWORT\nZ2.1-3.5-2 | Plakat gestaltet.\nKPAL-ENDE', 'recherche': []}))

    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        ctx = await b.new_context(viewport={'width': 1920, 'height': 1080}, accept_downloads=True)
        await ctx.add_init_script("delete window.showSaveFilePicker; delete window.showOpenFilePicker; window.__druck = 0; window.print = function () { window.__druck++; };")
        await ctx.route(KI + '/**', worker)
        pg = await ctx.new_page()
        fehler = []
        pg.on('pageerror', lambda e: fehler.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(300)

        # Anlegen: ohne direktes Speichern ein Hinweis mit Knopf, kein Fenster
        await pg.click('.actions [data-act="new"]'); await pg.fill('#nk-name', '4a'); await pg.select_option('#nk-pass', 'z21')
        await pg.fill('#nk-kids', 'Aylin\nBen\nElena\nJonas'); await pg.click('#nk-ok')
        await pg.wait_for_selector('#sp-1'); await pg.fill('#sp-1', PW); await pg.fill('#sp-2', PW); await pg.check('#sp-ok'); await pg.click('#sp-go')
        await pg.wait_for_selector('#nf-done', timeout=30000); await pg.check('#nf-ok'); await pg.click('#nf-done')
        await warte(pg, "!document.getElementById('dlg').open")
        await pg.wait_for_timeout(300)
        ok('erste Kopie' in await pg.inner_text('#toast') and await pg.locator('#toastAct').count() == 1, '9: Hinweis mit «Kopie herunterladen»')

        # 11: Erste Schritte
        ok(await pg.locator('.first').count() == 1, '11: Erste Schritte sichtbar')
        await pg.click('#fsWeg'); await pg.wait_for_timeout(100)
        ok(await pg.locator('.first').count() == 0, '11: ausgeblendet')
        await pg.reload(); await pg.wait_for_selector('#unlockPw'); await pg.fill('#unlockPw', PW); await pg.click('#unlockBtn'); await pg.wait_for_selector('.k', timeout=20000)
        ok(await pg.locator('.first').count() == 0, '11: bleibt ausgeblendet nach Neuladen')
        await pg.click('#menuBtn'); await pg.click('#menu [data-act="erste"]'); await pg.wait_for_timeout(200)
        ok(await pg.locator('.first').count() == 1, '11: Menü holt sie zurück')
        await pg.click('#fsWeg')

        # 8: Beschriftung auf breitem Bildschirm
        ok(await pg.is_visible('.k >> nth=0 >> .person .lbl') and await pg.inner_text('.k >> nth=0 >> .plus .lbl') == 'Tipps', '8: Knöpfe beschriftet (1920 px)')

        # 2: Tastatur in der Liste
        await pg.focus('[data-cycle="Z2.1-1.1-1"]'); await pg.keyboard.press('3'); await pg.wait_for_timeout(80)
        ok('s2' in cls(await pg.get_attribute('.k[data-id="Z2.1-1.1-1"]', 'class')), '2: Taste 3 setzt Haken')
        await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('1'); await pg.wait_for_timeout(80)
        ok('s0' in cls(await pg.get_attribute('.k[data-id="Z2.1-1.1-2"]', 'class')), '2: Pfeil runter, Taste 1 setzt Kreuz')
        await pg.keyboard.press('2'); await pg.keyboard.press('ArrowUp'); await pg.keyboard.press('0'); await pg.wait_for_timeout(80)
        ok('s-1' in cls(await pg.get_attribute('.k[data-id="Z2.1-1.1-1"]', 'class')) and 's1' in cls(await pg.get_attribute('.k[data-id="Z2.1-1.1-2"]', 'class')), '2: Pfeil hoch, Taste 0 setzt leer')
        await pg.focus('#search'); await pg.keyboard.type('123'); await pg.wait_for_timeout(300)
        ok(await pg.input_value('#search') == '123', '2: im Suchfeld schreiben die Zahlen normal')
        await pg.fill('#search', ''); await pg.wait_for_timeout(300)

        # 3: Kinder-Knopf
        await pg.click('.person[data-open="Z2.1-1.1-3"]')
        aylin = '#kg-Z2\\.1-1\\.1-3 .kr:has-text("Aylin")'
        await pg.click(aylin); await pg.click(aylin)
        ok('s1' in cls(await pg.get_attribute(aylin, 'class')), '3: zwei Klicks auf das Kind: Welle')
        ok('Aylin' in await pg.inner_text('#toast') and await pg.locator('#toastAct').count() == 1, '3: Rückgängig fürs Kind')
        await pg.focus(aylin); await pg.keyboard.press('ArrowRight')
        ok('Ben' in await pg.evaluate("document.activeElement.textContent"), '2: Pfeil rechts zum nächsten Kind')

        # 5: klebender Kopf beim Scrollen
        await pg.evaluate("window.scrollTo(0, 2500)"); await pg.wait_for_timeout(300)
        box = await pg.locator('#stickyhead').bounding_box()
        ok(box and box['y'] < 140, '5: Übersicht bleibt oben (y=%d)' % (box['y'] if box else -1))
        # 6: Balken und aktuelles Kapitel
        ok(await pg.locator('.toc .tbar[data-subprog]').count() > 10 and await pg.locator('.toc .t3 .n').count() == 0, '6: Balken statt Zahlen')
        await pg.wait_for_timeout(300)
        ok(await pg.locator('.toc .t3.cur').count() == 1, '6: aktuelles Kapitel hervorgehoben: ' + (await pg.inner_text('.toc .t3.cur') if await pg.locator('.toc .t3.cur').count() else '-'))
        await pg.evaluate("window.scrollTo(0, 0)")

        # 15: Notizen
        await pg.click('.notebtn[data-note="Z2.1-1.1-4"]'); await pg.fill('#note-Z2\\.1-1\\.1-4', 'Mit dem Tablet Geräte verglichen.'); await pg.click('[data-nsave="Z2.1-1.1-4"]')
        ok('Geräte verglichen' in await pg.inner_text('.k[data-id="Z2.1-1.1-4"] .notes'), '15: Notiz gespeichert und sichtbar')
        await pg.fill('#search', 'verglichen'); await pg.wait_for_timeout(400)
        ok(await pg.locator('.k').count() == 1, '15: Suche findet die Notiz')
        await pg.fill('#search', ''); await pg.wait_for_timeout(400)
        await pg.click('.k[data-id="Z2.1-1.1-4"] .ndel'); await pg.wait_for_timeout(100)
        ok(await pg.locator('.k[data-id="Z2.1-1.1-4"] .notes').count() == 0, '15: Notiz gelöscht')
        await pg.click('#toastAct'); await pg.wait_for_timeout(100)
        ok(await pg.locator('.k[data-id="Z2.1-1.1-4"] .notes li').count() == 1, '15: Rückgängig holt sie zurück')

        # 1: Raster
        await pg.click('[data-mode="raster"]'); await pg.wait_for_selector('.raster')
        ok(await pg.locator('.raster thead .rc-kid').count() == 4, '1: Raster mit 4 Kindern')
        cell = 'tr[data-rid="Z2.1-1.1-5"] [data-kcycle]:has-text("")'
        first = pg.locator('tr[data-rid="Z2.1-1.1-5"] [data-kcycle]').nth(1)
        await first.click(); await first.click(); await first.click()
        ok('s2' in cls(await pg.locator('tr[data-rid="Z2.1-1.1-5"] [data-kcycle]').nth(1).get_attribute('class')), '1: drei Klicks im Raster: Haken')
        ok(await pg.inner_text('tfoot [data-rsum]:nth-child(4)') == '1' or '1' in await pg.inner_text('tfoot'), '1: Zeile «Gefestigt» zählt mit')
        await pg.focus('tr[data-rid="Z2.1-1.1-5"] [data-cycle]'); await pg.keyboard.press('ArrowRight'); await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('2')
        await pg.wait_for_timeout(100)
        ok('s1' in cls(await pg.locator('tr[data-rid="Z2.1-1.1-6"] [data-kcycle]').nth(0).get_attribute('class')), '1/2: Pfeiltasten und 2 im Raster')
        await pg.reload(); await pg.wait_for_selector('#unlockPw'); await pg.fill('#unlockPw', PW); await pg.click('#unlockBtn'); await pg.wait_for_selector('.raster', timeout=20000)
        ok(True, '1: Raster bleibt nach Neuladen gewählt')
        await pg.screenshot(path='shots/98-raster.png')

        # 7: Kind-Band über den Kopf im Raster
        await pg.click('.rc-kid [data-kview] >> nth=1'); await pg.wait_for_selector('.kidnote')
        ok('Ben' in await pg.inner_text('.kidnote') and '2 von 4' in await pg.inner_text('.kidnote'), '7: Band zeigt Ben (2 von 4)')
        await pg.click('.kidnote [title^="Nächstes Kind"]'); await pg.wait_for_timeout(200)
        ok('Elena' in await pg.inner_text('.kidnote'), '7: Nächstes Kind: Elena')
        await pg.click('.kidnote [title^="Voriges Kind"]'); await pg.click('.kidnote [title^="Voriges Kind"]'); await pg.wait_for_timeout(200)
        ok('Aylin' in await pg.inner_text('.kidnote'), '7: Voriges Kind zweimal: Aylin')
        await pg.click('.kidnote [data-kview=""]'); await pg.wait_for_selector('.raster')
        ok(True, '7: Zurück zur Klasse führt ins Raster')
        await pg.click('[data-mode="liste"]'); await pg.wait_for_selector('.k')

        # 10: Speicherstand erklärt sich
        await pg.click('#saveInfo'); await pg.wait_for_selector('.dlg h2')
        ok(await pg.inner_text('.dlg h2') == 'Nur in diesem Browser gespeichert' and await pg.locator('.dlg [data-act="export"]').count() == 1, '10: Fenster zum Speicherstand mit Knopf')
        await pg.keyboard.press('Escape')

        # 13/14: KI neben dem Pass, Beispiele, ohne Schulcode
        await pg.click('#fab'); await pg.wait_for_timeout(200)
        lst = await pg.locator('.k >> nth=0').bounding_box(); kp = await pg.locator('#kipanel').bounding_box()
        ok(lst['x'] + lst['width'] <= kp['x'], '13: Pass endet vor dem KI-Fenster (%d <= %d)' % (lst['x'] + lst['width'], kp['x']))
        ok(not await pg.is_visible('#kiMd'), '14: Wege ohne Schulcode eingeklappt')
        await pg.click('.bsp >> nth=0')
        ok('E-Book' in await pg.input_value('#kiText'), '14: Beispiel füllt das Feld')
        await pg.fill('#kiText', 'Wir haben ein Plakat zu einem Thema gestaltet.')
        await pg.click('#kiSend'); await pg.click('#pvOk')
        await pg.wait_for_selector('#kc-code'); await pg.fill('#kc-code', 'Ein-langer-Schulcode-fuer-Tests'); await pg.click('#kc-ok')
        await warte(pg, "document.querySelectorAll('#kiLog .sugcard').length > 0")
        await pg.click('#kiLog [data-sug-set="Z2.1-3.5-2"][data-s="1"]'); await pg.wait_for_timeout(200)
        n = await pg.evaluate("document.querySelector('.k[data-id=\"Z2.1-3.5-2\"] .notes') ? document.querySelector('.k[data-id=\"Z2.1-3.5-2\"] .notes').innerText : ''")
        ok('Plakat zu einem Thema gestaltet' in n and 'Beschreibung für die KI' in n, '15: Vorschlag übernommen: Beschreibung als Notiz')
        await pg.click('#kiClose')

        # 12: Klasse verwalten
        await pg.click('#klasseBtn'); await pg.wait_for_selector('#kl-name')
        ok(await pg.locator('#klSave').count() == 0, '12: kein Knopf «Änderungen speichern»')
        await pg.fill('#kl-name', '4b'); await pg.press('#kl-name', 'Tab'); await pg.wait_for_timeout(200)
        ok('4b' in await pg.inner_text('#klasseBtn'), '12: Name speichert sich beim Verlassen des Feldes')
        ok(not await pg.is_visible('[data-kdel]') and not await pg.is_visible('#klDel'), '12: Entfernen nicht direkt sichtbar')
        names = await pg.locator('.kidrows input').evaluate_all("els => els.map(e => e.value)")
        ok(names == sorted(names), '12: Kinder alphabetisch')
        await pg.click('.kidrows li >> nth=0 >> .kmenu summary')
        ok(await pg.is_visible('.kidrows li >> nth=0 >> [data-kdel]'), '12: Menü pro Kind')

        # 16: Drucken
        await pg.click('[data-open-pass]'); await pg.wait_for_selector('.k')
        await pg.click('#printBtn'); await pg.wait_for_selector('#prKids')
        await pg.click('#prKids'); await warte(pg, 'window.__druck >= 1')
        pp = await pg.locator('#printBatch .pp').count()
        txt = await pg.inner_text('#printBatch') if await pg.locator('#printBatch').count() else ''
        ok(pp == 5 and 'Übersicht der Klasse' in await pg.evaluate("document.getElementById('printBatch').textContent"), '16: Übersicht und 4 Seiten (%d)' % pp)
        await pg.click('#printBtn'); await pg.click('#prRaster'); await warte(pg, 'window.__druck >= 2')
        quer = await pg.evaluate("Array.from(document.querySelectorAll('head style')).some(s => s.textContent.indexOf('landscape') >= 0)")
        ok(quer and await pg.locator('#printBatch .pr-raster').count() == 1, '16: Raster im Querformat')
        await pg.evaluate("window.dispatchEvent(new Event('afterprint'))")
        ok(await pg.locator('#printBatch').count() == 0, '16: nach dem Drucken aufgeräumt')

        # 8: auf 1440 px ohne Beschriftung
        await pg.set_viewport_size({'width': 1440, 'height': 900}); await pg.wait_for_timeout(200)
        ok(not await pg.is_visible('.k >> nth=0 >> .person .lbl'), '8: auf 1440 px nur Zeichen')
        ok(not fehler, 'keine Seitenfehler ' + str(fehler))
        await b.close()
    print('FEHLER:', FEHLER)

asyncio.run(main())
