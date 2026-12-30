"""Rebuild the offline index of explicit action types. Store facts and source anchors only."""
import json
import re

from catalog import aon, get, root, store, text, wiki

TIMING = re.compile(
    r"\b(?:as |spend(?:ing)? |tak(?:e|es|ing) |requires? |us(?:e|es|ing) |is |"
    r"with |costs? |by |in place of )(?:a |an |one )?"
    r"(swift|immediate|move|standard|free|full[ -]round|special attack|attack) action\b"
    r"|\b(?:as |expend(?:ing)? |spend(?:ing)? |us(?:e|ing) )an (attack of opportunity)\b", re.I)


def timings(body, is_class=False):
    # Match the actor's own activations. Ignore examples, other creatures'
    # actions, and timing comparisons. Complex changes live in actionRules.ts.
    result = []
    body = re.split(r'\b(?:Normal|Example|Associated Feat|Author.s Note):', body)[0]
    body = re.split(r'\bBenefits?:', body)[-1]
    for sentence in re.split(r'(?<=[.!?]) +', body):
        for match in TIMING.finditer(sentence):
            prefix = sentence[:match.start()].lower()
            if re.search(r"^(?:a|an|the|each|any|that|this) (?:creature|target|opponent|foe|ally|enemy)\b", prefix):
                continue
            if re.search(r'\b(?:target|foe|opponent|ally|enemy|creature|companion|they|it) '
                         r'(?:may|can|must|could|takes?|is|uses?|spends?|attempts?)\b[^,]*$|'
                         r'\b(?:cannot|can.t|may not|incapable of|unable to|instead of|rather than|normally|for example)\b[^,]*$', prefix):
                continue
            if re.match(r',? (?:an? (?:ally|enemy|opponent|creature)|the target|to (?:remove|end) (?:this|the) effect)\b',
                        sentence[match.end():], re.I):
                continue
            if is_class and re.search(r'\b(?:[2-9]|\d\d)(?:nd|rd|th|st) level', prefix):
                continue
            if not is_class and not re.search(r'\b(?:you|your)\b', sentence, re.I) and match.start() > 4:
                continue
            timing = (match[1] or match[2]).lower().replace('full round', 'full-round')
            if timing in ('special attack', 'attack'):
                timing = 'standard'
            if timing not in result:
                result.append(timing)
    return result


def sections(page):
    parts = re.split(r'<h[1-6] id="(toc\d+)"[^>]*>(.*?)</h[1-6]>', page, flags=re.S)
    for anchor, title, body in zip(*(iter(parts[1:]),) * 3):
        yield anchor, text(title), text(re.sub(r'</p>|<br ?/?>|</li>', ' ', body))


def class_entries(page, url):
    if url.startswith(wiki):
        yield from sections(page)
        return
    # Spell names are italicized inside bold headings. Missing that boundary
    # attributes their timing and effect to the preceding class feature.
    parts = re.split(r'<b>([^<>]{2,85})</b>\s*:', re.sub(r'</?i>', '', page))
    for title, body in zip(parts[1::2], parts[2::2]):
        yield '', text(title), text(re.sub(r'<br ?/?>', ' ', body))


def class_times(url, levels):
    feats = {normalize(f) for row in levels for f in row[4].split(', ')}
    if not url.startswith((wiki, aon)):
        return {}
    page = get(url.replace(' ', '%20'))
    entries = class_entries(page, url)
    index = {}
    for anchor, title, body in entries:
        key = normalize(title)
        if not key or key not in feats or key in index:
            continue
        times = timings(body, True)
        if times:
            index[key] = [anchor, *times]
    return index


def normalize(s):
    return re.split(r' \(| \[| [+-]?\d|:', s)[0].strip().lower()


def collect():
    def read(name):
        return json.loads((root / 'src' / (name + '.json')).read_text())

    links = set()
    for data in read('spheresData').values():
        for anchor in data['talents'].values():
            links.add(data['url'].removeprefix(wiki) + '#' + anchor)
    for url, *_ in read('sphereFeats').values():
        links.add(url)

    index = {}
    for page in sorted(set(url.split('#')[0] for url in links)):
        for anchor, _, body in sections(get(wiki + page)):
            link = page + '#' + anchor
            if link not in links:
                continue
            times = timings(body)
            if times:
                index[link] = times

    classes = {}
    for name, data in read('progressions').items():
        times = class_times(data['url'], data['levels'])
        if times:
            classes[name] = times

    assert 'swift' in index['companion-feats#toc1']
    assert 'standard' in classes['Paladin']['lay on hands']
    store('actionTimes', index)
    store('classActions', classes)


if __name__=='__main__':
    collect()
