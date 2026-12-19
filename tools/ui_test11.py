"""Neutraler Zustand (noch nicht markiert) und Kopf des Passes ohne Einleitungssatz."""
import asyncio
from playwright.async_api import async_playwright
URL = (__import__('pathlib').Path(__file__).resolve().parents[1] / 'dist' / 'KPAL.html').as_uri()
FEHLER = []

def ok(bed, text):
    print(('OK   ' if bed else 'FEHLT') + ' ' + text)
    if not bed: FEHLER.append(text)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        fehler = []
        pg.on('pageerror', lambda e: fehler.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(300)
        # ohne Klasse: kein Kreuz, kein Satz
        await pg.click('.actions [data-act="view"]') if await pg.locator('.actions [data-act="view"]').count() else None
        await pg.evaluate("location.hash = '#z21'"); await pg.wait_for_timeout(300)
        ok(await pg.locator('.k.s0').count() == 0, 'ohne Klasse: keine Zeile mit Kreuz')
        await pg.click('.actions [data-act="new"]') if await pg.locator('.actions [data-act="new"]').count() else await pg.click('[data-act="new"] >> nth=0')
        await pg.fill('#nk-name', '4b'); await pg.select_option('#nk-pass', 'z21'); await pg.click('#nk-ok')
        await pg.wait_for_selector('.k[data-id="Z2.1-1.1-1"]')
        if await pg.locator('#dlg[open]').count(): await pg.keyboard.press('Escape')
        n = await pg.locator('.k').count()
        ok(await pg.locator('.k.s-1').count() == n, 'neue Klasse: alle %d Zeilen nicht markiert' % n)
        ok(await pg.locator('.stamp.s-1 svg').count() == 0, 'leerer Stempel ohne Zeichen')
        txt = await pg.inner_text('#counts')
        ok('nicht markiert' in txt and '0\noffen' in txt.replace(' ', '\n') or '0 offen' in txt, 'Zähler: ' + txt.replace('\n', ' '))
        # Kopf: kein Einleitungssatz, Knopf nur Pfeil
        ok(await pg.inner_text('#headMore') == '', 'Knopf über der Einleitung ohne Text')
        await pg.click('#headMore')
        ok(await pg.is_visible('#phMore'), 'Einleitung aufgeklappt')
        ok('Schüler*innen ihre Kompetenzen' not in await pg.inner_text('#phMore'), 'Satz «Im KITS-Pass können ...» nicht mehr da')
        ok(await pg.get_attribute('#headMore', 'aria-label') == 'Einleitung ausblenden', 'Knopf hat Beschriftung für Screenreader')
        await pg.screenshot(path='shots/93-neutral-kopf.png')
        await pg.click('#headMore')
        # Klick-Reihenfolge
        folge = []
        for _ in range(4):
            await pg.click('[data-cycle="Z2.1-1.1-1"]'); await pg.wait_for_timeout(80)
            folge.append((await pg.get_attribute('.k[data-id="Z2.1-1.1-1"]', 'class')).split()[1])
        ok(folge == ['s0', 's1', 's2', 's-1'], 'Klicks: ' + ' > '.join(folge))
        await pg.click('[data-cycle="Z2.1-1.1-2"]'); await pg.click('[data-cycle="Z2.1-1.1-3"]'); await pg.click('[data-cycle="Z2.1-1.1-3"]')
        await pg.wait_for_timeout(200)
        await pg.screenshot(path='shots/94-neutral-zeilen.png', clip={'x': 300, 'y': 0, 'width': 1140, 'height': 900})
        ok(await pg.locator('#bigbar .o').count() == 1, 'Balken zeigt offen getrennt')
        await pg.click('[data-filter="nicht markiert"]'); await pg.wait_for_timeout(200)
        ids = await pg.locator('.k').evaluate_all("els => els.map(e => e.dataset.id)")
        ok('Z2.1-1.1-2' not in ids and 'Z2.1-1.1-3' not in ids and 'Z2.1-1.1-1' in ids, 'Filter «Nicht markiert»')
        await pg.click('[data-filter="offen"]'); await pg.wait_for_timeout(200)
        ids = await pg.locator('.k').evaluate_all("els => els.map(e => e.dataset.id)")
        ok(ids == ['Z2.1-1.1-2'], 'Filter «Offen» nur Kreuz: ' + str(ids))
        await pg.click('[data-filter="alle"]')
        # Kinder: gedrückten Knopf nochmals = nicht markiert
        await pg.click('#klasseBtn'); await pg.fill('#kadd', 'Mia Test'); await pg.click('#kaddBtn')
        await pg.wait_for_selector('#sp-1')
        await pg.fill('#sp-1', 'Leiter-Moos-Kiesel-11'); await pg.fill('#sp-2', 'Leiter-Moos-Kiesel-11'); await pg.check('#sp-ok'); await pg.click('#sp-go')
        await pg.wait_for_selector('#nf-done', timeout=30000); await pg.check('#nf-ok'); await pg.click('#nf-done')
        await pg.evaluate("location.hash = '#z21'"); await pg.wait_for_timeout(300)
        await pg.click('.person[data-open="Z2.1-1.1-4"]')
        kr = '#kg-Z2\\.1-1\\.1-4 .kr >> nth=0'
        folge = []
        for _ in range(4):
            await pg.click(kr); await pg.wait_for_timeout(80)
            folge.append((await pg.get_attribute(kr, 'class')).split()[1])
        ok(folge == ['s0', 's1', 's2', 's-1'], 'Kind: Klicks ' + ' > '.join(folge))
        await pg.focus(kr); await pg.keyboard.press('2'); await pg.wait_for_timeout(80)
        ok('s1' in await pg.get_attribute(kr, 'class'), 'Kind: Taste 2 setzt Welle')
        await pg.keyboard.press('0'); await pg.wait_for_timeout(80)
        ok('s-1' in await pg.get_attribute(kr, 'class'), 'Kind: Taste 0 setzt nicht markiert')
        ok('nicht markiert' in await pg.inner_text('#kg-Z2\\.1-1\\.1-4 .kg-sum'), 'Kinder-Zusammenfassung nennt nicht markiert')
        ok(not fehler, 'keine Seitenfehler ' + str(fehler))
        await b.close()
    print('FEHLER:', FEHLER)

asyncio.run(main())
