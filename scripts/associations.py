"""Associated feat facts from the public combat sphere entries."""
from catalog import get,json,re,root,text,store
data=json.loads((root/'src/spheresData.json').read_text())
def extract():
    for k,s in data.items():
        if s['kind']!='Combat':continue
        html=get(s['url'])
        parts=re.split(r'<h[1-5] id="(toc\d+)"[^>]*>',html)
        for key,section in zip(parts[1::2],parts[2::2]):
            feats=re.findall(r'Associated Feats?:\s*([^.!?]{1,140})',text(section.replace('</p>','. ')),re.I)
            title=next((n for n,v in s['talents'].items() if v==key),'')
            for feat in feats:yield k,key,title,feat.strip()

# Restrict base abilities to known packages, and leave ambiguous picks for review.
if __name__=='__main__':
    result=[]
    for sphere,key,title,raw in extract():
        if not title and sphere not in ['Barrage','Barroom','Dual Wielding','Leadership','Beastmastery']:continue
        if 'any of your' in raw:continue
        raw=re.sub(r' \((?:both Pathfinder Roleplaying Game: )?(Inner Sea Taverns|Champions of Corruption|Ultimate Combat|Ultimate Wilderness|Villain Codex)\)','',raw)
        raw=re.sub('Drunken Sing-Along and Tavern Regular','Drunken Sing-Along, Tavern Regular',raw)
        raw=raw.replace('Net Adept and Net and Trident','Net Adept, Net and Trident').replace('Bristling Drag and Rubble Skirmisher','Bristling Drag, Rubble Skirmisher')
        for item in raw.split(', '):
            name=re.split(r' \(?(?:if|when) taken twice',item)[0]
            result.append(dict(sphere=sphere,anchor=key,talent=title,name=name,count=2 if name!=item else 1))
    assert len(result)>100
    store('associatedFeats',result)
