"""Bildschirmfoto für die Infoseite und die Kachel der Webseite, mit den Bereichen für die Markierungen.
Demo-Klasse mit erfundenen Vornamen, ein paar Markierungen, ein Tipp offen.
Ergebnis: shots/info-pass.png (1600 x 900, doppelt aufgelöst) und shots/info-bereiche.json (Bereiche in Prozent)."""
import asyncio, json
from pathlib import Path
from playwright.async_api import async_playwright
ROOT = Path(__file__).resolve().parents[1]
URL = (ROOT / 'dist' / 'KPAL.html').as_uri()
W, H = 1600, 900

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        ctx = await b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2)
        await ctx.add_init_script("delete window.showSaveFilePicker; delete window.showOpenFilePicker; localStorage.setItem('kpal.ersteSchritte', JSON.stringify('weg'));")
        pg = await ctx.new_page()
        await pg.goto(URL); await pg.wait_for_timeout(300)
        await pg.click('.actions [data-act="new"]'); await pg.fill('#nk-name', '4a'); await pg.select_option('#nk-pass', 'z21')
        await pg.fill('#nk-kids', 'Aylin\nBen\nElena\nJonas\nLio\nMia'); await pg.click('#nk-ok')
        await pg.wait_for_selector('#sp-1')
        await pg.fill('#sp-1', 'Demo-Passwort-4a'); await pg.fill('#sp-2', 'Demo-Passwort-4a'); await pg.check('#sp-ok'); await pg.click('#sp-go')
        await pg.wait_for_selector('#nf-done', timeout=30000); await pg.check('#nf-ok'); await pg.click('#nf-done')
        await pg.wait_for_selector('.k[data-id="Z2.1-1.1-1"]')
        await pg.wait_for_timeout(500)
        for cid, n in (('Z2.1-1.1-1', 3), ('Z2.1-1.1-2', 3), ('Z2.1-1.1-3', 2), ('Z2.1-1.1-4', 1), ('Z2.1-1.1-5', 2)):
            for _ in range(n):
                await pg.click('[data-cycle="%s"]' % cid)
        # alle Kinder bei 1.1.1 gefestigt, damit die Übersicht links Zahlen zeigt
        await pg.click('.person[data-open="Z2.1-1.1-1"]')
        await pg.click('[data-kall="Z2.1-1.1-1"][data-s="2"]')
        await pg.wait_for_timeout(200)
        await pg.click('.person[data-open="Z2.1-1.1-1"]')
        await pg.click('.notebtn[data-note="Z2.1-1.1-2"]'); await pg.fill('#note-Z2\\.1-1\\.1-2', 'Am Tablet Lautstärke und Helligkeit eingestellt.'); await pg.click('[data-nsave="Z2.1-1.1-2"]')
        await pg.click('.plus[data-tip="Z2.1-1.1-3"]')
        await pg.wait_for_timeout(300)
        # Stand so zeigen, wie er mit verbundener Klassendatei aussieht (gleiches Markup wie die App)
        await pg.evaluate("""() => {
          const t = new Date(); const hh = String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
          const box = document.querySelector('.savebox');
          box.className = 'savebox';
          box.innerHTML = '<span class="dot"></span><span class="st"><span class="l1">Gespeichert, ' + hh + '</span><span class="l2">in «KITS-Pass 4a.kpal»</span></span>';
          document.getElementById('toast').hidden = true;
          window.scrollTo(0, 0);
        }""")
        await pg.mouse.move(5, H - 5)
        await pg.wait_for_timeout(300)
        await pg.screenshot(path=str(ROOT / 'shots' / 'info-pass.png'))

        def pct(r):
            return {'x': round(r['x'] / W * 100, 2), 'y': round(r['y'] / H * 100, 2), 'w': round(r['width'] / W * 100, 2), 'h': round(r['height'] / H * 100, 2)}
        async def box(sel, pad=6):
            r = await pg.evaluate("""([s, pad]) => { const els = [...document.querySelectorAll(s)];
              const rs = els.map(e => e.getBoundingClientRect()).filter(r => r.width && r.height);
              const x = Math.min(...rs.map(r => r.left)), y = Math.min(...rs.map(r => r.top));
              const x2 = Math.max(...rs.map(r => r.right)), y2 = Math.max(...rs.map(r => r.bottom));
              return { x: x - pad, y: y - pad, width: x2 - x + 2 * pad, height: y2 - y + 2 * pad }; }""", [sel, pad])
            return pct(r)
        bereiche = {
            'pass': await box('#passcur'),
            'stempel': await box('.k[data-id="Z2.1-1.1-1"] .stamp, .k[data-id="Z2.1-1.1-2"] .stamp, .k[data-id="Z2.1-1.1-3"] .stamp'),
            'tipps': await box('.k[data-id="Z2.1-1.1-3"] .plus, .k[data-id="Z2.1-1.1-3"] .tip'),
            'notiz': await box('.k[data-id="Z2.1-1.1-2"] .notebtn, .k[data-id="Z2.1-1.1-2"] .notes'),
            'raster': await box('.modesw'),
            'kinder': await box('.toc-kd'),
            'ki': await box('#fab'),
            'speichern': await box('.savebox, #diskBtn, #printBtn'),
        }
        json.dump(bereiche, open(ROOT / 'shots' / 'info-bereiche.json', 'w'), indent=1)
        print(json.dumps(bereiche))
        await b.close()
asyncio.run(main())
