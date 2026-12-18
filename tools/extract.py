"""Liest die gespeicherten KITS-Pass-Seiten der Stadt Zürich und schreibt data/passes.json.

Wortlaut, Tipps und Links werden unverändert übernommen. Nur unsichtbare Zeichen
(Null-Breite-Leerzeichen) und doppelte Zeilenumbrüche/Leerzeichen werden bereinigt.
"""
import html
import json
import re
import sys
from bs4 import BeautifulSoup, NavigableString, Comment

BASE = "https://www.stadt-zuerich.ch"
PASSES = [
    ("z11", "Z1.1", "Kindergarten", "Zyklus 1.1"),
    ("z12", "Z1.2", "1./2. Klasse", "Zyklus 1.2"),
    ("z21", "Z2.1", "3./4. Klasse", "Zyklus 2.1"),
    ("z22", "Z2.2", "5./6. Klasse", "Zyklus 2.2"),
    ("z3", "Z3", "Sekundarschule", "Zyklus 3"),
]
ALLOWED = {"p", "ul", "ol", "li", "strong", "b", "em", "i", "br", "a"}
SKIP = {"stzh-picture", "script", "style", "stzh-breadcrumb", "stzh-readspeaker",
        "stzh-contact", "stzh-anchornav", "stzh-pagebottom", "stzh-sticky-actions",
        "stzh-scrollup", "form"}
ZW = re.compile("[\u200b\u200c\u200d\ufeff]")
WS = re.compile("[ \t\r\n]+")


def absolute(href):
    if not href:
        return href
    if href.startswith("/"):
        return BASE + href
    return href


def text_of(s):
    return WS.sub(" ", ZW.sub("", s)).strip()


def clean_html(node):
    """Erlaubte Tags behalten, alles andere auspacken."""
    out = []
    for c in node.children:
        if isinstance(c, Comment):
            continue
        if isinstance(c, NavigableString):
            t = WS.sub(" ", ZW.sub("", str(c)))
            out.append(html.escape(t, quote=False))
            continue
        name = c.name
        if name == "br":
            out.append("<br>")
        elif name == "a":
            href = absolute(c.get("href", ""))
            inner = clean_html(c)
            out.append(f'<a href="{html.escape(href)}" target="_blank" rel="noopener">{inner}</a>')
        elif name in ALLOWED:
            out.append(f"<{name}>{clean_html(c)}</{name}>")
        else:
            out.append(clean_html(c))
    s = "".join(out)
    s = re.sub(r"\s*<br>\s*", "<br>", s)
    s = re.sub(r"(<(?:p|li|ul|ol)>)\s+", r"\1", s)
    s = re.sub(r"\s+(</(?:p|li|ul|ol)>)", r"\1", s)
    s = re.sub(r"(</(?:p|li|ul|ol)>)\s+(?=<)", r"\1", s)
    s = re.sub(r"<p>(?:\s|<br>)*</p>", "", s)
    s = re.sub(r"<(strong|b|em|i)>\s*</\1>", "", s)
    return s.strip()


def link_of(item):
    return {
        "label": text_of(item.get("value", "")),
        "href": absolute(item.get("href", "")),
        "meta": text_of(item.get("meta", "")) or None,
    }


def add_block(blocks, kind, value):
    if kind == "link":
        if blocks and blocks[-1]["type"] == "links":
            blocks[-1]["items"].append(value)
        else:
            blocks.append({"type": "links", "items": [value]})
    elif value:
        blocks.append({"type": "html", "html": value})


def collect_blocks(el, blocks):
    for c in el.children:
        if isinstance(c, (NavigableString, Comment)) or c.name in SKIP:
            continue
        if c.name == "stzh-richtext":
            add_block(blocks, "html", clean_html(c))
        elif c.name == "stzh-datalist-item":
            add_block(blocks, "link", link_of(c))
        elif c.name == "stzh-heading":
            add_block(blocks, "html", f"<h4>{html.escape(text_of(c.get_text(' ')))}</h4>")
        else:
            collect_blocks(c, blocks)


SUBNUM = re.compile(r"^(MI\.?\s*\d+(?:\.\d+)*|\d+(?:\.\d+)*)\.?\s*(.*)$")


def sub_number(title):
    m = SUBNUM.match(title)
    if not m:
        return None
    return re.sub(r"\s+", "", m.group(1))


def extract(path, pid, code, label, zyklus):
    soup = BeautifulSoup(open(path, encoding="utf-8").read(), "html.parser")
    main = soup.find("main")
    canon = soup.find("link", rel="canonical")
    pt = main.find("stzh-pagetitle")
    p = {
        "id": pid, "code": code, "label": label, "zyklus": zyklus,
        "title": text_of(pt.find("stzh-heading").get_text(" ")),
        "lead": text_of(pt.find("stzh-text").get_text(" ")),
        "source": canon["href"] if canon else None,
        "intro": [], "sections": [],
    }
    state = {"section": None, "sub": None}

    def target_blocks():
        if state["sub"] is not None:
            return state["sub"]["blocks"]
        if state["section"] is not None:
            return state["section"]["blocks"]
        return p["intro"]

    def walk(el):
        for c in el.children:
            if isinstance(c, (NavigableString, Comment)) or c.name in SKIP:
                continue
            if c.name == "stzh-pagetitle":
                continue
            if c.name == "stzh-heading" and c.get("level") == "2":
                title = text_of(c.get_text(" "))
                sec = {"title": title, "kind": "extra" if title.lower().startswith("zusatztipps") else "main",
                       "blocks": [], "subs": [], "groups": []}
                p["sections"].append(sec)
                state["section"], state["sub"] = sec, None
            elif c.name == "stzh-heading" and c.get("level") == "3":
                title = text_of(c.get_text(" "))
                sub = {"title": title, "num": sub_number(title), "blocks": [], "items": []}
                state["section"]["subs"].append(sub)
                state["sub"] = sub
            elif c.name == "stzh-accordion-item":
                blocks = []
                collect_blocks(c, blocks)
                heading = text_of(c.get("heading", ""))
                sec = state["section"]
                if sec["kind"] == "extra":
                    sec["groups"].append({"title": heading, "blocks": blocks})
                else:
                    sub = state["sub"]
                    k = len(sub["items"]) + 1
                    sub["items"].append({
                        "id": f"{code}-{sub['num']}-{k}",
                        "nr": f"{sub['num']}.{k}",
                        "text": heading,
                        "tip": blocks,
                    })
            elif c.name == "stzh-richtext":
                add_block(target_blocks(), "html", clean_html(c))
            elif c.name == "stzh-datalist-item":
                add_block(target_blocks(), "link", link_of(c))
            else:
                walk(c)

    walk(main)
    return p


def main():
    out = []
    for pid, code, label, zyklus in PASSES:
        out.append(extract(f"src/{pid}.html", pid, code, label, zyklus))
    data = {"stand": "18.12.2026", "passes": out}
    json.dump(data, open("data/passes.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for p in out:
        n = sum(len(s["items"]) for sec in p["sections"] for s in sec["subs"])
        links = json.dumps(p, ensure_ascii=False).count('"href"')
        print(p["code"], p["label"], "Kompetenzen:", n, "Links:", links)


if __name__ == "__main__":
    main()
