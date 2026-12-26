// The card picker has its own Pathfinder index. Keep the PC's sphere
// search independent of the creature's form, HD, and used feat slots.
import pathfinder from './pathfinderFeats.json' with { type: 'json' }
import { featList, featUrls, requiresFeat, companionTitle } from './featCatalog.ts'

const pf: Record<string, string[]> = pathfinder
const pfName = (n: string) => n.replace(/ \[Pathfinder\]$/, '')
const pfLabel = (n: string) => (Object.hasOwn(featUrls, n) ? n + ' [Pathfinder]' : n)
const pathfinderEntry = (n: string) => {
  const key = pfName(n)
  return Object.hasOwn(pf, key) && pfLabel(key) === n ? pf[key] : undefined
}
export const cardFeatUrl = (n: string) =>
  pathfinderEntry(n)
    ? 'https://www.aonprd.com/FeatDisplay.aspx?ItemName=' + encodeURIComponent(pfName(n))
    : Object.hasOwn(featUrls, n)
      ? featUrls[n]
      : ''
export const cardPrerequisite = (n: string) => pathfinderEntry(n)?.[1] || requiresFeat(n)
const groups: Record<string, string[]> = {
  'Pathfinder · combat': [],
  'Pathfinder · other': [],
  Monster: [],
  'Sphere feats': [],
}
const crafting = new Set<string>()
for (const [name, [group]] of Object.entries(pf)) {
  const label = pfLabel(name)
  const key =
    group === 'Monster' ? group : group === 'Combat' ? 'Pathfinder · combat' : 'Pathfinder · other'
  groups[key].push(label)
  if (group === 'Item creation') crafting.add(label)
}
for (const n of featList) {
  if (companionTitle(n) || n.startsWith('Spell Attack (')) continue
  groups['Sphere feats'].push(n)
  if (featUrls[n].includes('/item-creation-feats') || /\(item creation\)/i.test(n)) crafting.add(n)
}
export const cardFeatGroups = Object.keys(groups)
const popular = new Set([
  'Basic Magic Training',
  'Advanced Magic Training',
  'Extra Magic Talent',
  'Extra Combat Talent',
  'Extra Skill Talent',
  'Extra Spell Points',
  'Tabulated Mind',
  'Cleave',
  'Great Cleave',
  'Combat Expertise',
  'Blind-Fight',
  'Improved Unarmed Strike',
  'Improved Grapple',
  'Point-Blank Shot',
  'Precise Shot',
  'Rapid Shot',
  'Deadly Aim',
  'Two-Weapon Fighting',
  'Improved Critical',
  'Weapon Specialization',
  'Mobility',
  'Spring Attack',
  'Vital Strike',
  'Combat Casting',
  'Alertness',
  'Diehard',
  'Step Up',
  'Improved Trip',
  'Improved Bull Rush',
  'Improved Sunder',
  'Improved Overrun',
  'Lunge',
  'Furious Focus',
  'Martial Weapon Proficiency',
  'Exotic Weapon Proficiency',
  'Improved Shield Bash',
  'Improved Two-Weapon Fighting',
  'Acrobatic',
  'Athletic',
  'Stealthy',
  'Persuasive',
  'Deft Hands',
  ...groups.Monster,
])
const normalize = (s: string) => s.toLowerCase().replace(/[-’']/g, ' ')
const search = new Map<string, string>()
for (const [group, names] of Object.entries(groups)) {
  for (const n of names)
    search.set(
      n,
      normalize(n + ' ' + group + ' ' + (featUrls[n]?.split('/').pop()?.split('#')[0] ?? '')),
    )
}
export const cardFeatCount = search.size
// Only build the large option lists for the group being browsed.
// Typing in the search box searches all groups, including wiki page names.
export function browseCardFeats(group: string, query: string, cohort: boolean) {
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean)
  return Object.entries(groups).flatMap(([key, options]) => {
    if (!terms.length && group && key !== group) return []
    const names = options.filter(
      (n) =>
        !(cohort && crafting.has(n)) &&
        (terms.length ? terms.every((t) => search.get(n)!.includes(t)) : !!group || popular.has(n)),
    )
    return names.length ? [{ key, names }] : []
  })
}
