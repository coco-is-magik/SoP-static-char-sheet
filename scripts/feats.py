"""Build the offline feat index and sphere drawback rewards from public wiki headings."""
import json
import re
from catalog import get, wiki, text, root, store


def records(page, sphere=False):
    parts = re.split(r'<h([1-5]) id="(toc\d+)">(.*?)</h\d>', get(wiki + page), flags=re.S)
    section = not sphere
    for depth, anchor, title, body in zip(*(iter(parts[1:]),) * 4):
        name = text(title)
        if sphere and depth == '1':
            section = 'Sphere Feats' in name or name == 'New Feats'
        if not section or int(depth) < 3 or not name:
            continue
        lines = [text(p) for p in re.findall(r'<p[^>]*>(.*?)</p>', body, re.S)]
        if not any(re.match(r'Benefits?\s*:', p, re.I) for p in lines):
            continue
        req = next((re.sub(r'^Prerequisites?\s*:\s*', '', p, flags=re.I)
                    for p in lines if re.match(r'^Prerequisites?\s*:', p, re.I)), '')
        if name.lower() == 'extra combat talent (combat)':
            name = 'Extra Combat Talent'
        yield name, [page + '#' + anchor, req]


def drawback_feats(feats):
    rules = json.loads((root / 'src/sphereDrawbacks.json').read_text())
    page = get(wiki + 'casting-traditions')
    names = {re.split(r' [\[(]', key)[0].casefold(): key for key in feats}
    rewards = {}
    for group in rules.values():
        for name, rule in group.items():
            if not rule['feat']:
                continue
            anchor = rule['url'].split('#')[1]
            body = page.split('id="' + anchor + '">')[1].split('<h')[0]
            assert text(body).startswith(name), name
            if name == 'Admixture Specialist':
                options = [key for key in feats if '(Admixture)' in key]
            else:
                match = re.search(r'Feat:</strong>(.*?)</p>', body, re.S)
                value = text(match[1]) if match else re.search(r'gain the (.*?) feat', text(body))[1]
                options = [names[n.strip().casefold()] for n in re.split(',? or ', value)]
            assert options, name
            rewards[name] = options
    return rewards


def collect():
    spheres = json.loads((root / 'src/spheresData.json').read_text())
    data = {}
    pages = re.findall('href="/([a-z-]+-feats)"', get(wiki + 'feats'))
    for page in dict.fromkeys([*pages, 'operative-feats']):
        for name, row in records(page):
            data.setdefault(name, row)
    for sphere in spheres.values():
        for name, row in records(sphere['url'].removeprefix(wiki), True):
            data.setdefault(name, row)
    assert all(n in data for n in ('Tabulated Mind', 'Extra Combat Talent', 'Variable Size (Companion)'))
    store('sphereFeats', data)
    store('drawbackFeats', drawback_feats(data))


if __name__ == '__main__':
    collect()
