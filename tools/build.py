"""Baut dist/KPAL.html: eine einzige Datei mit Logik, Inhalt und Oberfläche."""
import json
data = json.load(open('data/passes.json', encoding='utf-8'))
js_data = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
html = open('app/index.html', encoding='utf-8').read()
core = open('app/core.js', encoding='utf-8').read()
ui = open('app/ui.js', encoding='utf-8').read()
ki = open('app/ki.js', encoding='utf-8').read()
pdf = open('app/pdf.js', encoding='utf-8').read()
for chunk in (core, ui, ki, pdf):
    assert '</script' not in chunk.lower()
import base64, os, re
fonts = ''
for w in (400, 600, 700):
    b64 = base64.b64encode(open(f'app/fonts/atkinson-hyperlegible-next-latin-{w}-normal.woff2', 'rb').read()).decode()
    fonts += ('@font-face { font-family: "Atkinson Hyperlegible Next"; font-style: normal; font-display: swap; '
              f'font-weight: {w}; src: url(data:font/woff2;base64,{b64}) format("woff2"); }}\n')
# Schulhaus-Logo: SVG wird direkt eingefügt (Farben folgen hell, dunkel, hoher Kontrast), Bilder als data-URL
logo = ''
if os.path.exists('app/schullogo.svg'):
    logo = open('app/schullogo.svg', encoding='utf-8').read().strip()
    assert logo.startswith('<svg') and '<script' not in logo.lower() and 'href' not in logo.lower() and ' on' not in logo.lower()
    logo = logo.replace('<svg ', '<svg aria-hidden="true" focusable="false" ', 1)
else:
    for ext, mime in (('png', 'image/png'), ('jpg', 'image/jpeg'), ('webp', 'image/webp')):
        if os.path.exists(f'app/schullogo.{ext}'):
            logo = f'data:{mime};base64,' + base64.b64encode(open(f'app/schullogo.{ext}', 'rb').read()).decode()
            break
html = html.replace('/*__LOGO__*/', 'const SCHULLOGO = ' + json.dumps(logo).replace('</', '<\\/') + ';')
html = html.replace('/*__FONTS__*/', '/* Schrift: Atkinson Hyperlegible Next, SIL Open Font License */\n' + fonts)
# Adresse des KI-Zugangs (Cloudflare Worker) aus ki.json: nur https, nur der Ursprung, kein Pfad
from urllib.parse import urlsplit
ki_url = (json.load(open('ki.json', encoding='utf-8')).get('url') or '').strip().rstrip('/') if os.path.exists('ki.json') else ''
KI_ORIGIN = ''
if ki_url:
    u = urlsplit(ki_url)
    assert u.scheme == 'https' and u.netloc and u.path in ('', '/') and not u.query and not u.fragment, 'ki.json: url muss https://name.example sein'
    assert re.fullmatch(r'[a-z0-9.-]+', u.netloc), 'ki.json: ungültige Adresse'
    KI_ORIGIN = 'https://' + u.netloc
assert ui.count('/*__KI_URL__*/null') == 1
ui = ui.replace('/*__KI_URL__*/null', json.dumps(KI_ORIGIN) if KI_ORIGIN else 'null')
html = html.replace('/*__CORE__*/', core).replace('/*__KI__*/', ki).replace('/*__PDF__*/', pdf).replace('/*__DATA__*/', js_data).replace('/*__APP__*/', ui)
import os
# Sicherheitsregel für den Browser: Die Seite darf keine Verbindung nach aussen aufbauen,
# ausser zum KI-Zugang der Schule (genau diese eine Adresse aus ki.json).
# Erlaubt sind nur die eigenen Skripte (per Prüfsumme), eingebettete Schrift und Bilder.
import hashlib
hashes = []
for m in re.finditer(r'<script>(.*?)</script>', html, re.S):
    hashes.append("'sha256-" + base64.b64encode(hashlib.sha256(m.group(1).encode('utf-8')).digest()).decode() + "'")
csp = ("default-src 'none'; script-src " + ' '.join(hashes) + "; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; "
       "connect-src " + (KI_ORIGIN or "'none'") + "; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'; "
       "worker-src 'none'; media-src 'none'; manifest-src 'none'")
html = html.replace('<!--__CSP__-->', '<meta http-equiv="Content-Security-Policy" content="' + csp + '">')
os.makedirs('dist', exist_ok=True)
open('dist/KPAL.html', 'w', encoding='utf-8').write(html)
print('dist/KPAL.html', len(html.encode('utf-8')) // 1024, 'KB', '| KI:', KI_ORIGIN or 'keine')

# Der KI-Zugang (Cloudflare Worker) nutzt dieselben Regeln und Kompetenzen: mitbauen
import subprocess
subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build_worker.mjs')], check=True)
