import sys
from bs4 import BeautifulSoup, NavigableString, Comment
s=BeautifulSoup(open(sys.argv[1],encoding='utf-8').read(),'html.parser')
m=s.find('main')
SKIP={'stzh-picture','script','style','stzh-breadcrumb','stzh-readspeaker'}
def walk(el,d=0):
    for c in el.children:
        if isinstance(c,Comment): continue
        if isinstance(c,NavigableString):
            t=c.strip()
            if t: print('  '*d+'"'+t[:110]+'"')
            continue
        if c.name in SKIP: print('  '*d+'<'+c.name+'/>'); continue
        attrs={k:(v if len(str(v))<60 else str(v)[:60]+'…') for k,v in c.attrs.items() if k not in('class',)}
        print('  '*d+'<'+c.name+(' '+str(attrs) if attrs else '')+'>')
        walk(c,d+1)
walk(m)
