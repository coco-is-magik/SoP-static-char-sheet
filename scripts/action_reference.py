"""Build the PDF-only action reference from the same sources as action_times.
The index is keyed by rule anchor (or class and feature) and original action type.
No network access or text parsing is needed by the character sheet.
"""
import json
import re

from action_times import class_entries, normalize, sections, timings
from catalog import get, root, wiki


def read(name):
    return json.loads((root / 'src' / (name + '.json')).read_text())


def clauses(body):
    body = re.split(r'\b(?:Normal|Example|Associated Feat|Author.s Note|Special Note|GM Advice):', body)[0]
    body = re.split(r'\bBenefits?:', body)[-1]
    body = re.sub(r'^Prerequisites?\s*:.*?(?=\. | (?:Whenever|You |When |After |If |As a[n ]|While ))\.?\s*', '', body.strip())
    body = re.sub(r'\b(ft|min|sq|lbs?|i\.e|e\.g)\.', r'\1', body)
    body = re.sub(r'\s+', ' ', body)
    return [s.strip() for s in re.split(r'(?<=[.!?]) +', body) if s.strip()]


# Keep conditions, costs, alternatives, distances, saves and scaling together.
# In particular, never turn optional or additional costs into a base price.
substitutions = [
    (r'\b(?:one|a|an) (additional |extra )?spell point\b', r'1 \1SP'),
    (r'\bspell points?\b', 'SP'),
    (r'\b(?:one|a|an) (additional |extra )?round\b', r'1 \1round'),
    (r'\b(?:one|a) minute\b', '1 minute'),
    (r'\b(?:one|a) (?:single )?attack of opportunity\b', '1 AoO'),
    (r'\battack of opportunity\b', 'AoO'),
    (r'\battacks of opportunity\b', 'AoOs'),
    (r'\byour martial focus\b', 'martial focus'),
    (r'\b(?:your |the )?caster level(?:s)?\b', 'CL'),
    (r'\b(?:your |its |the )?base attack bonus\b', 'BAB'),
    (r'\b(?:your |its |the )?combat maneuver bonus\b', 'CMB'),
    (r'\b(?:its |the )?combat maneuver defense\b', 'CMD'),
    (r'\b(?:your |its |the )?armor class\b', 'AC'),
    (r'\b(?:hit dice|hit die)\b', 'HD'),
    (r'\b(?:hit points?|hp)\b', 'HP'),
    (r'\bsaving throws?\b', lambda m: 'saves' if m[0].endswith('s') else 'save'),
    (r'\b(?:feet|foot)\b', 'ft'),
    (r'\b(?:a distance of |a number of |an amount of )(?=up to )', ''),
    (r'\b(?:one-half|half of)\b', 'half'),
    (r'\bper (?:point of )?CL\b', '/CL'),
    (r'\b(?:you may|you can) choose to ', 'you may '),
    (r'\b(?:in order to|so as to)\b', 'to'),
    (r'\b(?:is able to|has the ability to)\b', 'can'),
    (r'\b(?:is equal to|equals)\b', '='),
    (r'\b(?:a number of |an amount of )?(rounds|minutes|hours|times|points) equal to (?:your )?CL\b', r'CL \1'),
    (r'\b(?:each time|whenever)\b', 'when'),
    (r'\bmust succeed (?:at|on) an? (Reflex|Fortitude|Will) save or\b', r'must pass a \1 save or'),
    (r'\b(trip|disarm|sunder|bull rush|grapple|overrun|reposition) combat maneuver\b', r'\1 maneuver'),
]
substitutions = [(re.compile(r, re.I), v) for r, v in substitutions]


def compact(s, timing=''):
    s = re.sub(r'^(?:Additionally|Furthermore|In addition|Alternatively|Also|As a benefit),? ', '', s)
    if timing in ('swift', 'immediate', 'standard', 'free', 'move', 'full-round'):
        # Remove only redundant leading timing, never one of two alternatives.
        s = re.sub(r'^As (?:a|an) ' + timing.replace('-', '[ -]') + r' action,? (?=you |the )', '', s, flags=re.I)
    s = re.sub(r'^(?:you (?:can|may)|you (?:gain the ability|are able) to) (?!instead|also)', '', s, flags=re.I)
    s = re.sub(r'^When you (.*?), you (?:may|can) ', r'When you \1, ', s)
    s = re.sub(r'^(?:expend|spend) (your martial focus|(?:an? |one |\d+ )(?:additional )?spell points?) to (?!instead)', r'Spend \1 · ', s, flags=re.I)
    if timing in ('swift', 'immediate', 'standard', 'free', 'move', 'full-round'):
        s = re.sub(r'\bas (?:a|an) ' + timing.replace('-', '[ -]') + r' action (?=to |at |that |when |against |if |during |on )', '', s, flags=re.I)
        s = re.sub(r'\s+as (?:a|an) ' + timing.replace('-', '[ -]') + r' action\.$', '', s, flags=re.I)
    for pat, value in substitutions:
        s = pat.sub(value, s)
    s = s.strip(' .').replace(' /CL','/CL').replace(' ;', ';').replace('; ', ' · ')
    s = re.sub(r'^(?:The |An? )?(?:paladin|inquisitor|fighter|cleric|rogue|monk|bard|ranger|scholar) (?:can|may) ', '', s, flags=re.I)
    return s[:1].upper() + s[1:]


def brief(body, timing='', is_class=False):
    rows = clauses(body)
    if not rows:
        return ''
    matched = [i for i,s in enumerate(rows) if timing and timing in timings(s, is_class)]
    i = matched[0] if matched else 0
    # The activation can follow a separate trigger, or a cost can precede it.
    chosen = [compact(rows[i], timing)]
    if i and re.match(r'^(?:If (?:you do|so)|This |While (?:doing so|in this)|You (?:can|may) (?:then|also|do so)|As (?:a|an) \w+ action,? you (?:may|can) (?:also|then))',rows[i]):
        prev = compact(rows[i-1])
        if len(prev) < 135:
            chosen.insert(0, prev)
    for following in rows[i+1:i+4]:
        if re.match(r'^(?:For example|Example|Special:|At \d|Alternatively|Prerequisite)', following):
            break
        if len(chosen[0]) > 45 and any(t != timing for t in timings(following, is_class)):
            break
        more = compact(following)
        if len(' '.join(chosen)) + len(more) > 310:
            break
        if len(chosen) > 1 and not re.search(r'\b(?:SP|save|DC|round|damage|focus)\b',more):
            break
        chosen.append(more)
    return ' · '.join(s for s in chosen if s)


def collect():
    result = {}
    index = read('actionTimes')
    links = set(index)
    # Only include fallback tags that can actually produce a combat action.
    code = (root / 'src/combatActions.ts').read_text()
    tags = re.findall(r"^  '?([\w -]+)'?: \[", code.split('const tagged:')[1].split('const allowedTypes')[0], re.M)
    for data in read('spheresData').values():
        for name, anchor in data['talents'].items():
            tag = re.search(r'\(([^,)]+)', name.lower())
            if (tag and tag[1] in tags) or re.search(r'[\[(](?:strike|stance|approach)[\])]', name.lower()) or name in data['actions']:
                links.add(data['url'].removeprefix(wiki) + '#' + anchor)
    for page in sorted({link.split('#')[0] for link in links}):
        html = get(wiki + page)
        levels = {anchor: int(level) for level, anchor in re.findall(r'<h([1-6]) id="(toc\d+)"', html)}
        entries = list(sections(html))
        for i, (anchor, _, body) in enumerate(entries):
            link = page + '#' + anchor
            if link not in links:
                continue
            if body.strip() == 'You gain the following options:':
                # Polished Dark nests options under their own subheadings.
                options = []
                for child, title, effect in entries[i + 1:]:
                    if levels[child] <= levels[anchor]:
                        break
                    lines = clauses(effect.split('Effect:', 1)[-1])
                    if lines:
                        options.append((title.split(' (')[0], compact(lines[0])))
                if options:
                    label, summary = options[0]
                    other = ', '.join(title for title, _ in options[1:])
                    result[link] = {'base': label + ' · ' + summary + ('. Also grants ' + other if other else '')}
                    continue
            if link in index:
                result[link] = {t: brief(body,t) for t in index[link]}
            elif body and (s := brief(body)):
                result[link] = {'base': s}
    progressions = read('progressions')
    for name, features in read('classActions').items():
        url = progressions[name]['url']
        page = get(url.replace(' ', '%20'))
        entries = class_entries(page, url)
        for anchor, title, body in entries:
            key = normalize(title)
            if key not in features or features[key][0] != anchor or not timings(body, True):
                continue
            result.setdefault(name + '|' + key, {t: brief(body, t, True) for t in features[key][1:]})
    missing = [k for k in list(index) + [c+'|'+n for c,fs in read('classActions').items() for n in fs]
               if k not in result or not all(result[k].values())]
    if missing:
        raise ValueError(missing)
    (root / 'src/pdf/actionReference.json').write_text(json.dumps(result, ensure_ascii=False, sort_keys=True, indent=1)+'\n')
    print(len(result),'references')


if __name__ == '__main__':
    collect()
