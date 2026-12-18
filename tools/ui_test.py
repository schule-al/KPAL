import asyncio, json, sys
from playwright.async_api import async_playwright

URL = (__import__('pathlib').Path(__file__).resolve().parents[1] / 'dist' / 'KPAL.html').as_uri()
MOCK = r"""
window.__file = null; window.__mod = 1;
const mkHandle = (name) => ({
  name, kind: 'file',
  async getFile() { const b = window.__file || new Uint8Array(); return { size: b.length, lastModified: window.__mod, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; },
  async createWritable() { return { async write(d) { window.__file = new Uint8Array(d); window.__mod++; }, async close() {} }; },
  async queryPermission() { return 'granted'; }, async requestPermission() { return 'granted'; }
});
window.showSaveFilePicker = async (o) => mkHandle(o.suggestedName);
window.showOpenFilePicker = async () => [mkHandle('geoeffnet.kpal')];
"""

async def main():
    errors = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        ctx = await b.new_context(viewport={'width': 1360, 'height': 900}, accept_downloads=True)
        await ctx.add_init_script(MOCK)
        pg = await ctx.new_page()
        pg.on('console', lambda m: m.type == 'error' and errors.append(m.text))
        pg.on('pageerror', lambda e: errors.append(str(e)))
        await pg.goto(URL)
        await pg.wait_for_timeout(800)
        await pg.screenshot(path='shots/01-start.png')
        # Nur ansehen
        await pg.click('[data-open-pass="z11"]')
        await pg.wait_for_timeout(300)
        await pg.screenshot(path='shots/02-ansehen.png')
        # Neue Klasse
        await pg.click('.viewnote [data-act="new"]')
        await pg.fill('#nk-name', '3b')
        await pg.select_option('#nk-pass', 'z21')
        await pg.screenshot(path='shots/03-neue-klasse.png')
        await pg.click('#nk-ok')
        await pg.wait_for_timeout(300)
        await pg.screenshot(path='shots/04-datei-dialog.png')
        await pg.click('#sf-ok')
        await pg.wait_for_timeout(500)
        bar = await pg.inner_text('#bar')
        print('BAR nach Speichern:', bar.replace('\n', ' | '))
        # markieren
        await pg.click('[data-cycle="Z2.1-1.1-1"]')
        await pg.click('[data-cycle="Z2.1-1.1-2"]'); await pg.click('[data-cycle="Z2.1-1.1-2"]')
        await pg.click('[data-cycle="Z2.1-1.1-3"]')
        await pg.click('[data-tip="Z2.1-1.1-1"]')
        await pg.wait_for_timeout(900)
        await pg.screenshot(path='shots/05-pass.png')
        counts = await pg.inner_text('#counts'); print('COUNTS:', counts.replace('\n', ' '))
        fileData = await pg.evaluate("KPAL.decodeKpal(window.__file).then(d => d.status)")
        print('DATEI:', {k: v['s'] for k, v in fileData.items()})
        # Rueckgaengig
        await pg.click('[data-cycle="Z2.1-1.2-1"]')
        await pg.click('#toastAct')
        print('NACH UNDO 1.2.1:', await pg.get_attribute('.k[data-id="Z2.1-1.2-1"]', 'class'))
        # andere Lehrperson schreibt in dieselbe Datei
        await pg.evaluate("""(async()=>{ let d = await KPAL.decodeKpal(window.__file);
            d = KPAL.setStatus(d, 'Z2.1-1.1-1', 0, new Date(Date.now()+5000).toISOString());
            d = KPAL.setStatus(d, 'Z2.1-1.3-1', 1, new Date(Date.now()+5000).toISOString());
            window.__file = KPAL.encodeKpal(d); window.__mod += 10; window.dispatchEvent(new Event('focus')); })()""")
        await pg.wait_for_timeout(600)
        print('SYNC 1.1.1:', await pg.get_attribute('.k[data-id="Z2.1-1.1-1"]', 'class'), '1.3.1:', await pg.get_attribute('.k[data-id="Z2.1-1.3-1"]', 'class'))
        # Filter
        await pg.click('[data-filter="bearbeitet"]')
        n = await pg.locator('.k').count(); print('FILTER bearbeitet Zeilen:', n)
        await pg.click('[data-filter="alle"]')
        await pg.fill('#search', 'Tastatur'); await pg.wait_for_timeout(400)
        print('SUCHE Tastatur Zeilen:', await pg.locator('.k').count())
        await pg.fill('#search', ''); await pg.wait_for_timeout(400)
        # Export
        async with pg.expect_download() as dl:
            await pg.click('#menuBtn'); await pg.click('#menu [data-act="export"]')
        d = await dl.value
        await d.save_as('/tmp/export.kpal'); print('EXPORT:', d.suggested_filename)
        # Zusammenfuehren mit fremder Datei (Beispiel aus dem Gespraech)
        other = await pg.evaluate("""(()=>{ let d = JSON.parse(localStorage.getItem('kpal.class.'+localStorage.getItem('kpal.current').replace(/"/g,'')));
            d = KPAL.setStatus(d, 'Z2.1-1.1-3', 1, new Date().toISOString());
            d = KPAL.setStatus(d, 'Z2.1-1.1-4', 2, new Date().toISOString());
            return Array.from(KPAL.encodeKpal(d)); })()""")
        open('/tmp/other.kpal', 'wb').write(bytes(other))
        async with pg.expect_file_chooser() as fc:
            await pg.click('#menuBtn'); await pg.click('#menu [data-act="merge"]')
        await (await fc.value).set_files('/tmp/other.kpal')
        await pg.wait_for_timeout(500)
        for k in ['1.1-3', '1.1-4']:
            print('MERGE', k, await pg.get_attribute(f'.k[data-id="Z2.1-{k}"]', 'class'))
        print('TOAST:', await pg.inner_text('#toast'))
        # Tabs
        await pg.click('#passcur'); await pg.click('.pm-i[data-pass="z22"]'); await pg.wait_for_timeout(300)
        await pg.click('#allTips'); await pg.wait_for_timeout(300)
        await pg.screenshot(path='shots/06-tipps.png')
        await pg.evaluate("document.querySelector('.extra').scrollIntoView()")
        await pg.screenshot(path='shots/07-zusatz.png')
        await pg.click('#passcur'); await pg.click('.pm-i[data-pass="z21"]'); await pg.wait_for_timeout(300)
        await pg.emulate_media(media='print')
        await pg.screenshot(path='shots/08-druck.png', full_page=False)
        await pg.pdf(path='shots/druck.pdf') if False else None
        await pg.emulate_media(media='screen')
        # Neu laden: Stand bleibt
        await pg.reload(); await pg.wait_for_timeout(800)
        print('NACH RELOAD 1.1.4:', await pg.get_attribute('.k[data-id="Z2.1-1.1-4"]', 'class'), 'BAR:', (await pg.inner_text('#bar')).replace('\n', ' | '))
        # Mobil
        m = await b.new_page(viewport={'width': 390, 'height': 844})
        await m.goto(URL + '#z12'); await m.wait_for_timeout(600)
        await m.screenshot(path='shots/09-mobil.png')
        print('FEHLER:', errors)
        await b.close()
asyncio.run(main())
