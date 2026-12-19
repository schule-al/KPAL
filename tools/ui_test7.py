"""KI über den KI-Zugang der Schule: Schulcode, Anfrage, Abklingzeit, Guthaben, Fehlerfälle.
Der Worker wird im Browser nachgebildet (gleiche Antworten wie worker/kpal-ki.js)."""
import asyncio, json, re
from playwright.async_api import async_playwright
URL = (__import__('pathlib').Path(__file__).resolve().parents[1] / 'dist' / 'KPAL.html').as_uri()
KI = __import__('json').load(open(__import__('pathlib').Path(__file__).resolve().parents[1] / 'ki.json', encoding='utf-8'))['url'].rstrip('/')
NAMES = ['Lena', 'Muster', 'Ömer', 'Yilmaz']
PW = 'Sonnenblume-3b-2026'
CODE = 'Test-Schulcode-1'

async def wait_for(pg, js, ms=20000):
    for _ in range(ms // 100):
        if await pg.evaluate(js): return True
        await pg.wait_for_timeout(100)
    raise AssertionError('Zeitüberschreitung: ' + js)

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

def katalog_ids(pid):
    daten = json.load(open(__import__('pathlib').Path(__file__).resolve().parents[1] / 'data' / 'passes.json', encoding='utf-8'))
    p = next(x for x in (daten['passes'] if isinstance(daten, dict) else daten) if x['id'] == pid)
    return [it['id'] for sec in p['sections'] if sec.get('kind') != 'extra' for sub in sec.get('subs', []) for it in sub['items']]

async def main():
    reqs, errors, csp, fragen = [], [], [], []
    state = {'code': CODE, 'mode': 'ok', 'pruefen': 0}
    cors = {'Access-Control-Allow-Origin': 'null', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin'}

    async def worker(route, request):
        if request.method == 'OPTIONS':
            await route.fulfill(status=204, headers=cors); return
        body = json.loads(request.post_data or '{}')
        def out(status, obj):
            return route.fulfill(status=status, headers=dict(cors, **{'Content-Type': 'application/json'}), body=json.dumps(obj))
        if request.url.endswith('/pruefen'):
            state['pruefen'] += 1
            await out(200, {'ok': True}) if body.get('code') == state['code'] else await out(401, {'fehler': 'schulcode'}); return
        fragen.append(body)
        if body.get('code') != state['code']:
            await out(401, {'fehler': 'schulcode'}); return
        if state['mode'] == 'fehler':
            await out(502, {'fehler': 'ki', 'kiStatus': 500}); return
        if state['mode'] == 'quatsch':
            await out(200, {'text': 'Gerne! Hier ein paar Ideen für deinen Unterricht ...', 'credits': {'limit': 500000, 'used': 130000}}); return
        ids = katalog_ids(body.get('paesse', ['z21'])[0])
        text = 'KPAL-ANTWORT\n' + ids[2] + ' | Die Kinder haben selbst fotografiert.\n' + ids[5] + ' | Sie haben die Bilder am Gerät angeschaut.\nZ9.9-9.9-9 | erfunden\nHINWEIS: Zwei Kompetenzen passen gut.\nKPAL-ENDE'
        await out(200, {'text': text, 'credits': {'limit': 500000, 'used': 120000}})

    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        ctx = await b.new_context(viewport={'width': 1920, 'height': 1080}, accept_downloads=True)
        await ctx.add_init_script("delete window.showSaveFilePicker; delete window.showOpenFilePicker;")
        await ctx.route(KI + '/**', worker)
        pg = await ctx.new_page()
        pg.on('request', lambda r: reqs.append(r.url[:80]))
        pg.on('console', lambda m: (csp if 'Content Security Policy' in m.text else errors).append(m.text[:200]) if m.type in ('error', 'warning') else None)
        pg.on('pageerror', lambda e: errors.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(400)
        await pg.click('.actions [data-act="new"]'); await pg.fill('#nk-name', '3b'); await pg.select_option('#nk-pass', 'z21')
        await pg.fill('#nk-kids', 'Lena Muster\nÖmer Yilmaz'); await pg.click('#nk-ok')
        await set_pw(pg)

        # 1. Erste Frage: Datenschutz, dann Schulcode (zuerst falsch)
        await pg.click('#fab')
        print('Hinweis im Panel:', 'fragt KPAL nach dem Schulcode' in await pg.inner_text('#kiLog'))
        await pg.fill('#kiText', 'Wir haben mit der Kamera fotografiert und die Bilder am Laptop angeschaut.')
        await pg.click('#kiSend'); await pg.click('#pvOk')
        await pg.wait_for_selector('#kc-code')
        print('Code-Fenster:', await pg.inner_text('.dlg h2'), '| merkt verschlüsselt:', 'verschlüsselt in der Klassendatei' in await pg.inner_text('.dlg'))
        await pg.screenshot(path='shots/90-schulcode.png')
        await pg.fill('#kc-code', 'falsch'); await pg.click('#kc-ok')
        await pg.wait_for_selector('#kc-err:not([hidden])')
        print('Falscher Code:', await pg.inner_text('#kc-err'))
        await pg.fill('#kc-code', CODE); await pg.click('#kc-ok')
        await wait_for(pg, "document.querySelectorAll('#kiLog .sugcard').length > 0")
        print('Vorschläge:', await pg.locator('#kiLog .sugcard .nr').all_inner_texts(), '| Hinweis:', 'Zwei Kompetenzen passen gut.' in await pg.inner_text('#kiLog'))
        print('Unbekannte Nummer gemeldet:', 'Z9.9-9.9-9' in await pg.inner_text('#kiLog'))
        print('Feld geleert:', await pg.input_value('#kiText') == '')
        print('Guthaben-Balken:', await pg.inner_text('#kiCredit'))
        f = fragen[0]
        print('Anfrage enthält: Code', f.get('code') == CODE, '| Gerät', bool(re.fullmatch(r'[a-f0-9]{24}', f.get('geraet', ''))),
              '| Namen:', [n for n in NAMES if n in json.dumps(f, ensure_ascii=False)] or 'keine', '| Klassenname «3b» im Text:', '3b' in f['nachricht'] + json.dumps(f.get('verlauf', [])),
              '| ohne eigenen Auftrag:', 'system' not in f and 'user' not in f, '| Pässe:', f.get('paesse'))
        await pg.screenshot(path='shots/91-ki-antwort.png')

        # 2. Zweite Frage geht, dritte innert einer Minute nicht
        await pg.fill('#kiText', 'Wir haben ein Erklärvideo angeschaut.')
        await pg.click('#kiSend'); await pg.click('#pvOk')
        await wait_for(pg, "document.querySelectorAll('#kiLog .msg.ki').length === 2")
        print('Ohne erneuten Code gesendet:', state['pruefen'] == 2 and len(fragen) == 2)
        await pg.fill('#kiText', 'Dritte Frage.')
        lab = await pg.inner_text('#kiSend'); dis = await pg.is_disabled('#kiSend')
        print('Dritte Frage gesperrt:', dis, '|', lab)
        await pg.screenshot(path='shots/92-abklingzeit.png')

        # 3. Schulcode liegt nur verschlüsselt im Browser, Kopie ohne Schulcode
        store = await pg.evaluate("JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k=>[k, localStorage.getItem(k)])))")
        print('Schulcode im Klartext im Browser:', CODE in store)
        has = await pg.evaluate("""async (pw) => { const id = localStorage.getItem('kpal.current').replace(/"/g,'');
          const env = JSON.parse(localStorage.getItem('kpal.class.' + id)); const r = await KPAL.unlockClass(env, pw); return !!(r.data.ki && r.data.ki.code); }""", PW)
        print('Schulcode verschlüsselt in der Klasse gespeichert:', has)
        await pg.click('#kiClose')
        await pg.click('#klasseBtn'); await pg.wait_for_timeout(200)
        async with pg.expect_download() as d2:
            await pg.click('.manage [data-act="export"]'); await pg.click('#ccOk')
        kp = list(open(await (await d2.value).path(), 'rb').read())
        copy_has = await pg.evaluate("""async ([bytes, pw]) => { const env = await KPAL.decodeKpal(new Uint8Array(bytes)); const r = await KPAL.unlockClass(env, pw); return 'ki' in r.data; }""", [kp, PW])
        print('Schulcode in der heruntergeladenen Kopie:', copy_has)

        # 4. Neu laden, entsperren: Code ist noch da (kein neues Code-Fenster)
        await pg.evaluate("localStorage.setItem('kpal.kiZeiten', '[]')")
        await pg.reload(); await pg.wait_for_timeout(500)
        await pg.fill('#unlockPw', PW); await pg.click('#unlockBtn'); await pg.wait_for_selector('.k', timeout=20000)
        await pg.click('#fab'); await pg.fill('#kiText', 'Wir haben Pixelbilder gezeichnet.')
        await pg.click('#kiSend'); await pg.click('#pvOk')
        await wait_for(pg, "document.querySelectorAll('#kiLog .msg.ki').length === 1")
        print('Nach Neuladen ohne Code-Fenster gesendet:', state['pruefen'] == 2 and len(fragen) == 3)

        # 5. Schulcode wurde geändert: Anfrage abgelehnt, Code-Fenster, dann automatisch nochmals
        state['code'] = 'Neuer-Code-7'
        await pg.fill('#kiText', 'Wir haben Tabellen ausgefüllt.')
        await pg.click('#kiSend'); await pg.click('#pvOk')
        await pg.wait_for_selector('#kc-code')
        print('Code abgelaufen, Meldung:', 'gilt nicht mehr' in await pg.inner_text('#kiLog'))
        await pg.fill('#kc-code', 'Neuer-Code-7'); await pg.click('#kc-ok')
        await wait_for(pg, "document.querySelectorAll('#kiLog .msg.ki').length === 2")
        print('Mit neuem Code nochmals gesendet: ja')

        # 6. Fehler der KI und Antwort im falschen Format
        await pg.evaluate("localStorage.setItem('kpal.kiZeiten', '[]')")
        state['mode'] = 'fehler'
        await pg.fill('#kiText', 'Wir haben programmiert.'); await pg.click('#kiSend'); await pg.click('#pvOk')
        await wait_for(pg, "document.querySelector('#kiLog').innerText.includes('nicht geantwortet')")
        print('KI-Fehler gemeldet, Text bleibt:', await pg.input_value('#kiText') == 'Wir haben programmiert.')
        await pg.evaluate("localStorage.setItem('kpal.kiZeiten', '[]')")
        state['mode'] = 'quatsch'
        await pg.click('#kiSend'); await pg.click('#pvOk')
        await wait_for(pg, "document.querySelector('#kiLog').innerText.includes('nicht im verlangten Format')")
        print('Falsches Format erkannt, Rohantwort aufklappbar:', await pg.locator('#kiLog details.raw').count() == 1)
        await pg.click('#kiClose')

        # 7. Einstellungen > KI: Status und Entfernen
        await pg.click('#menu summary'); await pg.click('#menu [data-act="settings"]')
        await pg.click('#tab-ki')
        print('Einstellungen KI:', (await pg.inner_text('#kiState'))[:80])
        await pg.screenshot(path='shots/93-einstellungen-ki.png')
        await pg.click('#kcDel'); await pg.wait_for_timeout(300)
        print('Nach Entfernen:', await pg.inner_text('#kiState'))
        await pg.wait_for_timeout(600)
        has2 = await pg.evaluate("""async (pw) => { const id = localStorage.getItem('kpal.current').replace(/"/g,'');
          const env = JSON.parse(localStorage.getItem('kpal.class.' + id)); const r = await KPAL.unlockClass(env, pw); return 'ki' in r.data; }""", PW)
        print('Nach Entfernen noch in der Klasse gespeichert:', has2)
        await pg.keyboard.press('Escape')

        # 8. Klasse ohne Passwort: Code nur im Speicher der Seite, nie im Klartext gespeichert
        await pg.evaluate("localStorage.setItem('kpal.kiZeiten', '[]')")
        state['mode'] = 'ok'
        await pg.click('#menu summary'); await pg.click('#menu [data-act="new"]')
        await pg.fill('#nk-name', '4a'); await pg.select_option('#nk-pass', 'z21'); await pg.click('#nk-ok')
        await pg.wait_for_timeout(300)
        await pg.click('#fab'); await pg.fill('#kiText', 'Wir haben Fotos sortiert.'); await pg.click('#kiSend'); await pg.click('#pvOk')
        await pg.wait_for_selector('#kc-code')
        print('Ohne Passwort, Hinweis:', 'bis du die App schliesst' in await pg.inner_text('.dlg'))
        await pg.fill('#kc-code', 'Neuer-Code-7'); await pg.click('#kc-ok')
        await wait_for(pg, "document.querySelectorAll('#kiLog .msg.ki').length >= 1")
        await pg.wait_for_timeout(400)
        store = await pg.evaluate("JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k=>[k, localStorage.getItem(k)])))")
        print('Code im Klartext im Browser (Klasse ohne Passwort):', 'Neuer-Code-7' in store)
        async with pg.expect_download() as d3:
            await pg.click('#kiClose'); await pg.click('#menu summary'); await pg.click('#menu [data-act="export"]')
        raw = open(await (await d3.value).path(), 'rb').read()
        print('Code in der Datei (Klasse ohne Passwort):', b'Neuer-Code-7' in raw)

        ext = sorted(set(u for u in reqs if not u.startswith(('file://', 'blob:', 'data:'))))
        print('Anfragen nach aussen:', ext or 'keine')
        print('Blockierte Versuche (CSP):', csp or 'keine')
        erwartet = [e for e in errors if 'Failed to load resource' in e and ('401' in e or '502' in e)]
        print('Erwartete Fehlantworten (nachgestellt):', len(erwartet))
        print('FEHLER:', [e for e in errors if e not in erwartet])
        await b.close()
asyncio.run(main())
