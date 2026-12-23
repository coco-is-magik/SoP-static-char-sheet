"""Generate compact progression data from the public PF1 core tables."""
from catalog import get, store, tables, text
import re

base = 'https://legacy.aonprd.com/coreRulebook/classes/'
druid = get(base+'druid.html')
wizard = get(base+'wizard.html')
def rows(page, label):
    return next(t for t in tables(page) if t and label in t[0])[1:]
animals={}
for name,first,second in re.findall(r'<h3 id="animal-companions-[^"]+">(.*?)</h3>\s*<p>(.*?)</p>\s*<p>(.*?)</p>',druid,re.S):
    def stats(s):
        def field(regex, fallback=''):
            match=re.search(regex,s)
            return match[1] if match else fallback
        return dict(size=field(r'Size (\w+)'),speed=field(r'Speed ([^;]+)'),armor=int(field(r'AC \+(\d+)',0)),attack=field(r'Attack ([^;]+)').rstrip('.'),scores=[int(field(k+r' ([-+]?\d+)',0)) for k in ('Str','Dex','Con','Int','Wis','Cha')])
    initial=stats(text(first))
    assert all(initial['scores']), (name,initial)
    animals[text(name)] = dict(base=initial, growth=stats(text(second)),level=int(text(second)[0]))
assert len(animals)>=16
store('companionTables',dict(animals=animals, progression=rows(druid,'Class Level'),familiars=rows(wizard,'Master Class Level'),species=[r[0].rstrip('*') for r in rows(wizard,'Familiar') if len(r)==2]))
