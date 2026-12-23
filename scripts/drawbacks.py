"""Index sphere drawback names, associations and reference anchors, without rules prose."""
from catalog import get, headings, re, store, text, wiki

data = {}
for slug in ('casting-traditions', 'martial-traditions'):
    page = get(wiki + slug)
    section = sphere = ''
    for depth, name, anchor in headings(page):
        if depth == 1 or name == 'Sphere-Specific Drawbacks':
            section = name
            sphere = ''
            continue
        dual = section.startswith('Dual Sphere Drawbacks')
        if not dual and section != 'Sphere-Specific Drawbacks':
            continue
        if depth in (2, 3):
            sphere = name.split(' [')[0]
        if depth != 4 or not (sphere or dual):
            continue
        body = text(page.split('id="' + anchor + '"')[1].split('<h')[0])
        if dual:
            sphere = body.split('Associated Sphere: ')[1].split(' Feat:')[0].strip()
            if sphere == 'see text':
                sphere = 'Universal'
        feat = dual or name in ('Squadron Elite', 'Personal Mantle')
        count = 2 if 'counts as two drawbacks' in body.lower() else 1
        if name.startswith('Unusual Entreatment'):
            count = 0
        data.setdefault(sphere, {})[name] = dict(url=wiki + slug + '#' + anchor,
                                                count=count, feat=feat)
assert 'Energy Focus' in data['Destruction'] and 'Wild Shooter' in data['Barrage']
store('sphereDrawbacks', data)