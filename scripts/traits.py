"""Build trait identifiers and numeric bonuses from Ultimate Campaign and the Spheres wiki."""
import re
from catalog import get,store,text,wiki,root,aon
import json

catalog={}
def entry(name,group,url,prereq='',race='',facts=''):
    if not name or len(name)>90: return
    grant={}
    skills=[]
    for value,stat in re.findall(r'\+(\d+) trait bonus (?:on|to) (Will|Fortitude|Reflex|initiative) (?:checks|saves)\.',facts):
        grant[stat.capitalize()]=int(value)
    for value,stat in re.findall(r'\+(\d+) trait bonus (?:on|to) ([A-Z][a-zA-Z ]+?) (?:skill )?checks[,\.] (?:and )?\2 is always a class skill',facts,re.I):
        if len(stat)>24 or ' and ' in stat: continue
        grant['Skill: '+stat]=int(value)
        skills.append(stat)
    catalog[name]=dict(list=group,url=url,requires=prereq,race=race,bonus=grant,skills=skills)
for filename in ['advancedPlayersGuide/advancedNewRules','ultimateCampaign/characterBackground/traits']:
    url='https://legacy.aonprd.com/'+filename+'.html'
    group='Race';race=''
    data=get(url).split('basic-traits">Basic Traits</h2>')[1]
    for tag,body in re.findall(r'<(h[23]|p)\b[^>]*>(.*?)</\1>',data,re.S):
        if tag!='p':
            group=text(body).replace(' Traits','').replace('Regional','Region').replace('Drawbacks','Drawback')
            race=group.split(' Race')[0] if group.endswith(' Race') else ''
            if race: group='Race'
            anchor=next((i for i,t in re.findall(r'<h[23] id\s*=\s*"(.*?)">(.*?)</h[23]>',data) if t==body),'traits')
        elif group not in ['Race','Campaign'] or race:
            m=re.match(r'<(?:b|strong)>(.+?)</(?:b|strong)>:',body)
            if m:entry(text(m[1]),group,url+'#'+anchor,'',race,text(body))
raw=get(wiki+'traits')
for i,n,b in re.findall(r'<h\d id="toc(\d+)">(.*?)</h\d>(.*?)(?=<h\d |<div class="footer|$)',raw,re.S):
    idx=int(i)
    if idx<10: continue
    if idx in [10,19,30,36,43,54,89,93,100,107]:
        group=text(n).split(' (')[0];continue
    name=text(n)
    prereq=re.search('Prerequisites?: ([^.\n]+)',text(b.split('</p>')[0]))
    cond=re.search(r'\(requires (.*)\)',name)
    entry(name,group,wiki+'traits#toc'+i,prereq[1] if prereq else cond[1] if cond else '')
store('traitCatalog',catalog)
base={}
for name,alts in json.loads((root/'src'/'alternates.json').read_text()).items():
    s=get(aon+'RacesDisplay.aspx?ItemName='+name).split('Alternate Racial Trait')[0]
    fields=[text(t) for t in re.findall(r'<b>([^<]{1,100})</b>',s)]
    if 'Languages' not in fields:continue
    end=fields.index('Languages')
    start=next((i for i in range(end,-1,-1) if fields[i].startswith(('+2','+4')) or fields[i]=='Ability Scores'),end)
    base[name]=fields[start:end+1]
store('racialBase',base)
