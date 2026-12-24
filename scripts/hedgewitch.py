"""Index Ultimate Hedgewitch choices, Pathfinder subchoices and public rule links."""
from catalog import get,wiki,aon,text,store
import re
src=get(wiki+'hedgewitch')
paths={}
secrets=[]
def clean(name):
    return re.split(r'\s+\[|\s+[({](?:Su|Ex|Sp|requires)',name)[0].rstrip(': ')
def secret(name,body,idx,path='',grand=False):
    title=clean(name)
    repeat=bool(re.search('multiple times|more than once|up to three times|once per domain|as many times',body,re.I))
    secrets.append(dict(name=title,path=path,grand=grand,repeat=repeat,anchor=idx))
for tag,name,body in re.findall(r'<h\d id="toc(\d+)">(.*?)</h\d>(.*?)(?=<h\d )',src,re.S):
    i=int(tag)
    if i in [*range(7,17),18,19,20]:
        secret(text(name),text(body),i,grand=i>17)
    if not 22<=i<=42:continue
    path=clean(text(name))
    skills=next(text(p) for p in re.findall('<p>(.*?)</p>',body,re.S) if 'Class Skills' in text(p))
    skills=re.sub(r' \((Str|Dex|Con|Int|Wis|Cha)\)','',skills.split('Class Skills')[-1]).strip(': .')
    paths[path]=dict(anchor=i,skills=[s.strip() for s in re.split(', (?:and )?| and ',skills)])
    for part,raw in enumerate(re.split('Path (?:Grand )?Secrets',body)[1:]):
        for entry in re.findall('<li>(.*?)</li>',raw,re.S):
            n=re.match(r'\s*<strong>(.*?)</strong>',entry,re.S)
            assert n,entry[:75]
            secret(text(n[1]),text(entry),i,path,bool(part))
assert len(paths)==21
tables={}
for key,kinds in [('RogueTalents',['Trickery','Trickery','Advanced Rogue Talent','Advanced Rogue Talent']),('WitchHexes',['Hexcrafter','Greater Hexcrafter','Grand Hex']),('ShamanHexes',['Hexcrafter']),('MagusArcana',['Magus Arcana']),('OracleCurses',['Oracle Curse'])]:
    page=get(aon+key+'.aspx')
    for tag,raw,body in re.findall(r'<span id="(MainContent_DataList(?:Types|\d+)_LabelName_\d+)"><i>(.*?)</i>(.*?)(?=<span id="MainContent_DataList|$)',page,re.S):
        k=re.search('List(Types|\\d+)',tag)[1]
        group=kinds[0 if k=='Types' else int(k)]
        n=clean(text(raw)).rstrip('* ')
        if key in ['WitchHexes','ShamanHexes']:n=key[:-5]+' · '+n
        level=re.search(r'(?:must be at least|minimum level|must be) (\d+)(?:st|nd|rd|th)',text(body),re.I)
        tables.setdefault(group,{})[n]=[key+'.aspx#'+tag,int(level[1]) if level else 0]
tables['Divine Portfolio']={text(n):[href,0] for href,n in re.findall('href="(DomainDisplay.aspx\\?ItemName=[^"]+)">(.*?)</a>',get(aon+'ClericDomains.aspx'),re.S) if len(n)<250}
store('hedgeCatalog',dict(paths=paths,secrets=secrets,tables=tables))
