"""Offline build helper: extract table facts and option names, never rule prose or HTML."""
import html, json, re, sys, subprocess, hashlib
from pathlib import Path
from urllib.parse import quote

root = Path(__file__).resolve().parents[1]
cache = root / 'node_modules/.cache/sheet-rules'
cache.mkdir(parents=True, exist_ok=True)
wiki = 'https://spheresofpower.wikidot.com/'
aon = 'https://www.aonprd.com/'

def get(url, max_bytes=2400000):
    file = cache / hashlib.sha256(url.encode()).hexdigest()
    if not file.exists():
        data = subprocess.check_output(['curl','-fsSL','--max-time','9','--max-filesize',str(max_bytes),url])
        file.write_bytes(data)
    return file.read_text(errors='replace')

def text(s):
    s = re.sub(r'<sup\b.*?</sup>', '', s, flags=re.I|re.S)
    return ' '.join(html.unescape(re.sub('<[^>]*>', '', s)).replace('–','-').replace('−','-').split())

def tables(s):
    for t in re.findall(r'<table\b[^>]*>(.*?)</table>',s,re.I|re.S):
        yield [[text(c) for c in re.findall('<t[dh][^>]*>(.*?)</t[dh]>',r,re.I|re.S)] for r in re.findall('<tr[^>]*>(.*?)</tr>',t,re.I|re.S)]

def headings(s):
    return [(int(n),text(t),i) for n,i,t in re.findall(r'<h([1-5]) id="(toc\d+)">(.*?)</h\d>',s,re.S)]

def store(key, data):
    file = root / 'src' / (key + '.json')
    if key in ['progressions','spheresData','alternates'] and file.exists():
        data = {**json.loads(file.read_text()),**data}
    file.write_text(json.dumps(data,ensure_ascii=False,sort_keys=True,indent=1)+'\n')
    print(key, len(data))

def gear():
    page = get('https://legacy.aonprd.com/coreRulebook/equipment.html')
    items = []
    for num in [4,6,9]:
        group = ''
        for r in next(tables('<table>'+page.split(f'<table id="table-6-{num}-')[1])):
            if len(r)==1:
                group = r[0]
                continue
            if len(r)<3: continue
            price = re.fullmatch(r'([\d,.]+) ([gsc]p)',r[1])
            if not price: continue
            cost = round(float(price[1].replace(',',''))*{'gp':100,'sp':10,'cp':1}[price[2]])
            weight = r[6 if num==4 else -1].split(' lb')[0].replace(',','')
            if num == 9 and r[0] in ('Pouch, belt (empty)', 'Sack (empty)') and weight == '1/2':
                weight = '0.5'
            for char,repl in [('½','.5'),('¼','.25'),('¾','.75'),('—','0'),('-','0')]: weight=weight.replace(char,repl)
            if not re.fullmatch(r'[\d.]+',weight): continue
            stats = {}
            kind = 'Gear'
            if num==4:
                kind = 'Ammunition' if re.search(r'arrows|bolts|bullets',r[0],re.I) else 'Weapon'
                stats = dict(zip(['Type','Small damage','Damage','Critical','Range','Damage type'],[group,r[2],r[3],r[4],r[5],r[7]]))
            if num==6:
                if not re.match('Light|Medium|Heavy|Shield',group,re.I): continue
                kind = 'Shield' if 'shield' in group.lower() else 'Armor'
                stats = dict(zip(['Type','AC','Max DEX','Check penalty','Spell failure'],[group,*r[2:6]]))
            items.append(dict(name=r[0],category=kind,weight=float(weight),value=cost/100,stats=stats))
    assert all(any(i['name']==n for i in items) for n in ['Longsword','Chainmail','Backpack (empty)'])
    store('equipment',items)

def progression(name,index):
    slug = name.lower().replace(' (spheres)','').replace(' ','-')
    if slug in ['warden','dragoon','savant','raveler']: slug+='-class'
    url = wiki+slug if index<7 or index>=58 else aon+'ClassDisplay.aspx?ItemName='+quote(name)
    if name.startswith('Unchained '): url=aon+'ClassDisplay.aspx?ItemName='+name[10:]+'%20(Unchained)'
    s = get(url)
    clean = text(s)
    hd = re.search(r'Hit Di(?:e|ce)\s*:\s*d(\d+)',clean,re.I)
    rank = re.search(r'Skill (?:Ranks|Points)[^:]{0,35}:\s*(\d+)',clean,re.I)
    skills = re.search(r'class skills (?:are|include) (.{1,1000}?)\.',clean,re.I)
    t = next(t for t in tables(s) if len(t)>=21 and any('attack bonus' in x.lower() or x=='BAB' for r in t[:2] for x in r))
    h = max(t[:2],key=lambda r:sum('save' in x.lower() for x in r))
    start = next(i for i,r in enumerate(t) if r and r[0] in ('1','1st'))
    rows = t[start:start+20]
    assert hd and rank and len(rows)==20 and rows[-1][0].startswith('20'), (hd,rank,h[:9])
    def number(r,i):
        match = re.search(r'\d+',r[i])
        return int(match[0]) if match else 0
    def column(expr):
        return next(([number(r,i) for r in rows] for i,label in enumerate(h) if re.fullmatch(expr,label,re.I)),[])
    special = next((i for i,label in enumerate(h) if 'special' in label.lower()),5)
    result = dict(url=url,die=int(hd[1]),ranks=int(rank[1]),skills=skills[1] if skills else '',
        levels=[[number(r,i) for i in range(1,5)]+[r[special]] for r in rows],
        cl=column('caster level|CL'),magic=column('magic talents?'),combat=column('combat talents?'),
        skill=column('skill talents?|any(?: talents)?'),utility=column('utility(?: talents)?'),blended=column('blended (?:training )?talents?|combat & magic talents?|talents'))
    if name=='Fey Adept': result['magic'],result['blended']=result['blended'],[]
    if not skills:
        result['skills']=next((text(x).split('Class Skills:')[-1].split('as well as ')[-1].strip().rstrip('.') for x in s.splitlines() if 'Class Skills:' in x),'')
    # Operative pages list their tradition defaults first. The ordinary list
    # applies until the character actually selects a trade tradition.
    ordinary = re.search(r'Without (?:a )?Trade Traditions?: [^.]*?class skills(?: are |: )([^.]+)\.',clean,re.I)
    if ordinary: result['skills']=ordinary[1].replace(' (any)','')
    if name in ('Incanter','Conscript'):
        specs = {}
        for _,title,anchor in headings(s):
            match = re.search(r'\(([1-5])(?:-2)? (?:specialization )?points?\)',title,re.I)
            if not match: continue
            key = re.sub(r' \((?:Ex|Su|Sp)\)$','',title[:match.start()].strip())
            specs[key]=[int(match[1]),anchor]
        result['specs']=specs
    if index>=58 or index<7: print(name, h[6:11],rows[0][6:11],rows[2][6:11])
    return result

def classes():
    names = re.findall("'([^']+)'",(root/'src/classes.ts').read_text())
    batch('progressions',list(zip(names,range(len(names)))),progression)

def specializations():
    data={}
    for name in ['Incanter','Conscript']:
        s=get(wiki+name.lower())
        entries={}
        for depth,title,i in headings(s):
            if depth!=3: continue
            title=title.split(' [')[0].split(': ')[-1]
            for line in s.split('id="'+i+'"',1)[1].split('<h',1)[0].splitlines()[1:]:
                match=re.match(r'([^:]{2,70}): [^:]{0,110}?\b(3rd|8th|20th) level',text(line),re.I)
                if match: entries.setdefault(title,{})[match[2][:-2]]=match[1]
        data[name]=entries
        print(name,len(entries))
    store('specializations',data)

def batch(key, pairs, parse):
    start = int(sys.argv[2])
    out = {}
    for name,arg in pairs[start:start+min(20,int(sys.argv[3]))]:
        try: out[name]=parse(name,arg)
        except (AssertionError,StopIteration,IndexError,subprocess.CalledProcessError) as e: print('CHECK',name,str(e)[:140])
    if out: store(key,out)

def sphere(name,arg):
    kind,slug=arg
    s=get(wiki+slug)
    talents={}
    section=0
    actions=[]
    for depth,title,i in headings(s):
        if depth<=2 and re.search(r'\bFeats\b|Archetypes Specializing|Wild Magic|Gamemastering',title): break
        if depth<=2 and re.search(r'\bTalents\b',title):
            section=depth
            continue
        if depth<=section: section=0
        if section and depth>section and not title.startswith(('Table','FAQ')):
            talents[title]=i
            paragraph=text(s.split('id="'+i+'"',1)[1].split('<h',1)[0][:1500])
            if re.search(r'\bas a special attack action\b|\bis a special attack action\b',paragraph,re.I): actions.append(title)
    out=dict(kind=kind,url=wiki+slug,talents=talents,actions=actions)
    if name=='Vocation':
        out['specialties']={}
        for title,i in talents.items():
            if '(specialty)' not in title: continue
            body=text(s.split('id="'+i+'"',1)[1].split('<h',1)[0])
            skills=re.search(r'Specialty Skills: Profession \(([^)]+)\)',body)
            assert skills, title
            # The Builder ability itself spells the listed 'dungoneer' as 'dungeoneer'.
            out['specialties'][i]=skills[1].replace('dungoneer','dungeoneer').split(', ')
    # Package picks need the wiki's section boundary. Some exceptional talents
    # have no rank minimum, so prerequisites alone cannot identify them.
    if name in ['Artifice','Performance','Body Control']:
        exceptional=False
        out['exceptional']=[]
        for depth,title,i in headings(s):
            if depth==1 and out['exceptional']: break
            if depth==1: exceptional=title=='Exceptional Talents'
            elif exceptional and title in talents: out['exceptional'].append(title)
        assert out['exceptional']
    if name in ['Leadership','Conjuration']:
        out['companion']=next(t for t in tables(s) if len(t)>=21 and 'Base Attack Bonus' in t[0])
        out['forms']=[title for depth,title,i in headings(s) if depth==4 and 2<int(i[3:])<14]
        out['bases']={}
        lines=s.splitlines()
        for j,line in enumerate(lines):
            value=text(line)
            if 'Ability Scores Str' not in value or 'Saves Fort' not in value: continue
            if name=='Conjuration' and len(out['bases'])>=7: break
            key=value.split(':')[0] if name=='Conjuration' else text(lines[j-1])
            scores=[int(x) for x in re.findall(r'(?:Str|Dex|Con|Int|Wis|Cha) (\d+)',value)]
            if len(scores)!=6: continue
            out['bases'][key]=dict(scores=scores,die=10 if name=='Conjuration' else int(re.search(r'd(\d+)',value)[1]),
              saves=re.findall(r'\((good|bad)\)',value),armor=int(re.search(r'AC \+(\d+)',value)[1]) if 'AC +' in value else 0,
              attack=value.split('; Attack ')[1].split(';')[0] if '; Attack ' in value else '',speed=value.split('Speed ')[1].split(';')[0] if 'Speed ' in value else '')
    if not talents: print('CHECK',name)
    return out

def spheres():
    s=get(wiki+'incanter')
    pairs=[]
    for kind in ['Magic','Combat','Skill']:
        section=s.split('<strong>'+kind+' Spheres</strong>')[1].split('<strong>')[0]
        pairs.extend((text(name),(kind,slug)) for slug,name in re.findall('<a href="/([a-z0-9-]+)">(.*?)</a>',section))
    print('spheres',len(pairs))
    batch('spheresData',pairs,sphere)

def alternate(name,_):
    s=get(aon+'RacesDisplay.aspx?ItemName='+quote(name)).split('Alternate Racial Trait')[1].split('<h1')[0]
    out={}
    for replaces,section in re.findall(r'<h2[^>]*>Replaces (.*?)</h2>(.*?)(?=<h2|$)',s,re.S):
        for option in re.findall(r'<b>((?:(?!</b>).)+)</b><br ?/><b>Source',section):
            out[text(option)]=text(replaces).split(', ')
    if not out: print('CHECK',name)
    return out

def races():
    names=['Human','Elf','Dwarf','Gnome','Halfling','Half-Elf','Half-Orc','Aasimar','Tiefling','Goblin','Orc','Kobold','Drow','Catfolk','Dhampir','Ratfolk','Sylph','Undine','Ifrit','Oread']
    batch('alternates',[(n,None) for n in names],alternate)

def traditions():
    data={}
    grants={}
    for slug in ['casting-traditions','martial-traditions','champion-feats','trade-traditions']:
        s=get(wiki+slug)
        for depth,title,i in headings(s):
            index=int(i[3:])
            if slug=='casting-traditions':
                if depth!=4: continue
                key='Drawback' if index<67 else 'Sphere drawback' if index<285 else 'Boon' if index<306 else 'Magic'
            elif slug=='martial-traditions' and depth==3: key='Combat'
            elif slug=='trade-traditions' and depth>=3: key='Skill'
            elif slug=='champion-feats' and depth>=3: key='Feat'
            else: continue
            data.setdefault(key,{})[title]=wiki+slug+'#'+i
            # Trade packages and alternatives are indexed separately in tradeTraditions.json.
            if key not in ['Magic','Combat']: continue
            lines=[text(x) for x in s.split('id="'+i+'"')[1].split('<h')[0].splitlines()[1:]]
            def values(prefix):
                return [v.strip().rstrip('.;') for x in lines if x.startswith(prefix+':') for v in x.split(':',1)[1].split(', ')]
            grants[key+':'+title]=dict(ability=values('Casting Ability Modifier')[:1],skills=values('Trade Talent Class Skills'),
             drawback=[v for v in values('Drawbacks') if len(v)<60],boon=[v for v in values('Boons')+values('Boon') if len(v)<45 and not v.startswith('+')],
             equipment=[v for v in values('Equipment') if len(v)<55],trade=values('Automatic Trade Talents'),spheres=[x[:-7] for x in lines+values('Automatic Skill Sphere') if re.fullmatch('[A-Za-z ]{2,24} sphere',x)])
    print({k:len(v) for k,v in data.items()})
    store('traditions',data)
    store('traditionGrants',grants)

if __name__=='__main__':
    {'classes':classes,'gear':gear,'spheres':spheres,'races':races,'traditions':traditions,'specializations':specializations}[sys.argv[1]]()