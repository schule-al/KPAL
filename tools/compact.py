import sys
from bs4 import BeautifulSoup, NavigableString, Comment
s=BeautifulSoup(open(sys.argv[1],encoding='utf-8').read(),'html.parser')
m=s.find('main')
start=sys.argv[2] if len(sys.argv)>2 else None
out=[]
def walk(el,d=0):
    for c in el.children:
        if isinstance(c,Comment): continue
        if isinstance(c,NavigableString):
            t=c.strip()
            if t: out.append('  '*d+'"'+t+'"')
            continue
        if c.name in ('stzh-picture','script','style','stzh-breadcrumb','stzh-readspeaker','form','stzh-olmap'):
            if c.name=='stzh-picture': out.append('  '*d+'[BILD alt='+str(c.get('alt'))+']')
            continue
        tag=c.name
        if tag=='stzh-heading': out.append('  '*d+f'H{c.get("level")}: {c.get_text(" ",strip=True)}'); continue
        if tag=='stzh-accordion-item': out.append('  '*d+'ACC: '+c.get('heading','')); walk(c,d+1); continue
        if tag=='stzh-datalist-item': out.append('  '*d+'LINK: '+str(c.get('value'))+' | '+str(c.get('meta'))+' | '+str(c.get('href'))); continue
        if tag=='a': out.append('  '*d+'<a '+str(c.get('href'))+'> '+c.get_text(' ',strip=True)); continue
        if tag in('li','p','ul','ol','strong','b','em','i','br','stzh-contact','stzh-link','stzh-button','stzh-text','stzh-table','table','span'):
            out.append('  '*d+'<'+tag+(' '+str({k:v for k,v in c.attrs.items() if k!='class'}) if c.attrs and tag not in('p','li','ul') else '')+'>')
        walk(c,d+1 if tag in('li','p','ul','ol','stzh-contact','stzh-link','stzh-button','stzh-text','table') else d)
walk(m)
txt='\n'.join(out)
if start: txt=txt[txt.find(start):]
print(txt)
