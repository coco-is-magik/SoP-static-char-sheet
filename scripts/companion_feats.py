"""Index names, feat groups and prerequisites for companion cards from Archives of Nethys."""
import html
import re
from catalog import aon, get, store, text


def records(category=''):
    page = get(aon + 'Feats.aspx' + category, max_bytes=3200000)
    for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', page, re.S):
        cells = re.findall(r'<td[^>]*>(.*?)</td>', row, re.S)
        if len(cells) != 3:
            continue
        link = re.search(r'href="FeatDisplay.aspx\?ItemName=([^"]+)"', cells[0])
        if link:
            title = text(cells[0])
            key = html.unescape(link[1])
            assert title.rstrip('*') == key
            req = text(cells[1])
            yield key, title.endswith('*'), '' if req == '—' else req


def collect():
    monsters = {name for name, *_ in records('?Category=Monster')}
    crafting = {name for name, *_ in records('?Category=Item%20Creation')}
    data = {}
    for name, combat, req in records():
        if name in monsters:
            group = 'Monster'
        elif name in crafting:
            group = 'Item creation'
        else:
            group = 'Combat' if combat else 'General'
        data[name] = [group, req]
    assert len(data) > 3000 and 'Flyby Attack' in monsters and 'Craft Wand' in crafting
    store('pathfinderFeats', data)


if __name__ == '__main__':
    collect()
