"""Index the cached sphere headings by anchor, retaining prerequisite facts only."""
from catalog import cache, hashlib, json, re, root, text, store

def requirements(page, talents):
    parts = re.split(r'<h[1-5] id="(toc\d+)"[^>]*>', page)
    result = {}
    for key, section in zip(parts[1::2], parts[2::2]):
        if key not in talents:
            continue
        body = text(section.split('</h', 1)[-1].split('>', 1)[-1].replace('</p>', ' '))
        lines = [text(p) for p in re.split(r'</p>|<br\s*/?>', section,flags=re.I)[:4]]
        match = re.search(r'\bPrerequisites?\s*:\s*([^.!?\n]{1,400})', '\n'.join(lines), re.I)
        repeat = re.search(r'(?:take|gain|select) this talent (?:a second|more than once|multiple|twice|up to)|choose this talent multiple times|this talent can be taken multiple times',body,re.I)
        if match or repeat:
            result[key] = [match[1].strip() if match else '', bool(repeat)]
    return result

if __name__ == '__main__':
    data = json.loads((root/'src/spheresData.json').read_text())
    index = {}
    for name, sphere in data.items():
        path = cache / hashlib.sha256(sphere['url'].encode()).hexdigest()
        index[name] = requirements(path.read_text(errors='replace'),set(sphere['talents'].values()))
    assert sum(map(len,index.values())) > 100
    store('talentIndex',index)