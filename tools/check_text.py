"""Prüft, dass jeder sichtbare Text und jeder Link der Originalseiten in data/passes.json vorkommt."""
import html
import json
import re
import sys
from bs4 import BeautifulSoup, NavigableString, Comment

sys.path.insert(0, "tools")
from extract import SKIP, text_of, absolute, PASSES  # noqa: E402

data = json.load(open("data/passes.json", encoding="utf-8"))
fail = 0
for (pid, code, label, _), p in zip(PASSES, data["passes"]):
    raw = json.dumps(p, ensure_ascii=False)
    plain = html.unescape(re.sub(r"<[^>]+>", " ", json.loads(json.dumps(raw))))
    plain = text_of(plain.replace("\\n", " "))
    hrefs = set(re.findall(r'href=\\"([^\\]+)\\"', raw)) | set(re.findall(r'"href": "([^"]+)"', raw))
    hrefs = {html.unescape(h) for h in hrefs}
    soup = BeautifulSoup(open(f"src/{pid}.html", encoding="utf-8").read(), "html.parser")
    main = soup.find("main")
    texts, links = [], []

    def walk(el):
        for c in el.children:
            if isinstance(c, Comment):
                continue
            if isinstance(c, NavigableString):
                t = text_of(str(c))
                if t:
                    texts.append(t)
                continue
            if c.name in SKIP or (c.name == "stzh-button"):
                continue
            for attr in ("heading", "value", "meta"):
                if c.get(attr) and c.name in ("stzh-accordion-item", "stzh-datalist-item"):
                    texts.append(text_of(c[attr]))
            if c.name in ("stzh-datalist-item", "a") and c.get("href"):
                links.append(absolute(c["href"]))
            walk(c)

    walk(main)
    missing = [t for t in texts if text_of(html.unescape(t)) not in plain]
    missing_links = [h for h in links if h not in hrefs]
    print(code, "Texte:", len(texts), "fehlend:", len(missing), "| Links:", len(links), "fehlend:", len(missing_links))
    for t in missing[:10]:
        print("   TEXT FEHLT:", t[:120])
    for h in missing_links[:10]:
        print("   LINK FEHLT:", h)
    fail += len(missing) + len(missing_links)
sys.exit(1 if fail else 0)
