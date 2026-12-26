import index from './sphereFeats.json' with { type: 'json' }
import traditions from './traditions.json' with { type: 'json' }

const entries: Record<string, string[]> = index
export const featUrls: Record<string, string> = {
  ...traditions.Feat,
  ...Object.fromEntries(
    Object.entries(entries).map(([n, [path]]) => [n, 'https://spheresofpower.wikidot.com/' + path]),
  ),
  'Spell Attack': traditions.Feat['Spell Attack (Champion, Combat)'],
}
export function requiresFeat(name: string) {
  return Object.hasOwn(entries, name) ? entries[name][1] : ''
}
export const companionTitles = Object.keys(entries).filter((n) => /\([^)]*\bCompanion\)/.test(n))
const companionNames = new Map<string, string>()
for (const title of companionTitles) {
  companionNames.set(title, title)
  companionNames.set(title.split(' (')[0], title)
}
export const companionTitle = (name: string) => companionNames.get(name)
export const featList = Object.keys(featUrls).sort()
export function searchFeat(n: string, q: string) {
  const haystack = (n + ' ' + (entries[n]?.[0] || '').replaceAll('-', ' ')).toLowerCase()
  return q
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((s) => haystack.includes(s))
}
