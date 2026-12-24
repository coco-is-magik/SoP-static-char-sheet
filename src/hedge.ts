import type { Actor } from './model.ts'
import data from './hedgeCatalog.json' with { type: 'json' }
import traditions from './traditions.json' with { type: 'json' }

export const paths: Record<string, { anchor: number; skills: string[] }> = data.paths
export const hedgeLink = (n: number) => 'https://spheresofpower.wikidot.com/hedgewitch#toc' + n
const tables: Record<string, Record<string, (string | number)[]>> = data.tables
export const pathNames = Object.keys(paths)
const spheres: Record<string, string> = {
  Astrology: 'Light',
  'Font Of Inspiration': 'Divination',
  Fortune: 'Fate',
  'Tempest-Tost': 'Weather',
  'Temporal Traveler': 'Time',
}
const needs: Record<string, string> = {
  'Instant Poison': 'Swift Poison',
  'Miracle Man': 'Surgeon',
  'Omnipresent Voice': 'Shaped Wail',
  'Perfectly Solid Cloud': 'Cloud Walk',
  'Greater Divinity': 'Divine Portfolio',
}
const featRules: Record<string, string> = {
  'Metamagic Knowledge': 'Metamagic feat',
  'Touch of Darkness': 'Surreal feat',
  Champion: 'Champion feat',
  'Magical Skill': 'Item creation, metamagic, or requires casting or a magic sphere',
  'Combat Feat': 'Combat feat',
  Tactician: 'Teamwork feat',
  'Grit Feats': 'Grit or panache feat',
  'Channel Feats': 'Requires channel energy',
  'Skillful Insights': 'Bonus feat',
  'Martial feat': 'Extra Combat Talent or requires combat talents',
}
const manual: Record<string, string> = {
  'Academic Training': 'Arcane discovery',
  'Temporal Mastery': 'Time mystery revelation',
  'Weapon Training': 'Weapon group',
  'Versatile Performance': 'Perform skill',
  'Great Performance': 'Performance',
  Mercy: 'Mercy',
  Smite: 'Alignment',
  'Extra Aura': 'Celestial aura',
  'Investigative Knack': 'Investigator talent',
  'Fortunate Revelations': 'Revelation',
  'Celestial Revelation': 'Revelation',
  Transformations: 'Transformation',
  Insightful: 'Technical insight',
  'Third Eye Wide Open': 'Choice',
  'Metamagic Master': 'Metamagic feat',
}
const selections: Record<string, string[]> = {
  'Skillful Insights': ['Advanced Tactics', 'Extra Skill Leverage', 'Improved Planning'],
  Champion: Object.keys(traditions.Feat).filter((n) => /champion/i.test(n)),
  'Amateur Hedgewitch': pathNames,
  'Academia mastery': ['INT', 'WIS', 'CHA'],
  'Combat mastery': ['STR', 'DEX', 'CON'],
  'Tinker mastery': ['INT', 'WIS', 'CHA'],
  'Perform skill': [
    'Act',
    'Comedy',
    'Dance',
    'Keyboard Instruments',
    'Oratory',
    'Percussion',
    'Sing',
    'String',
    'Wind',
  ],
  'Technomancer sphere': ['Technomancy', 'Tinker'],
  Energy: ['Positive', 'Negative'],
}
const cursePoints: Record<string, number[]> = {
  Aboleth: [1, 5, 10, 15],
  Acursed: [5, 10],
  Blackened: [1, 5, 10, 15],
  Covetous: [10],
  'Elemental Imbalance': [1, 5, 10, 15],
  Ghoul: [5],
  Haunted: [1, 5, 10, 15],
  Infested: [5, 13],
  Lich: [5, 10],
  Lycanthropy: [5, 10],
  Plagued: [5],
  Possessed: [10, 15],
  Pranked: [1, 5, 10, 15],
  Scourge: [5, 10, 15],
  Shadowbound: [10, 15],
  'Song-Bound': [5, 15],
  Vampirism: [10],
  'Wolfscarred Face': [5, 15],
  'Wrecking Mysticism': [5, 10, 15],
}
export function training(a: Actor, name: string) {
  return a.classes.filter((c) => c.name === name).reduce((s, c) => s + c.level, 0)
}
export function hedgeClass(a: Actor) {
  return a.classes.find((c) => c.name === 'Hedgewitch' && c.level > 0)
}
export function hedgePaths(c: Actor['classes'][number]) {
  return c.choices?.Archetype === 'Martial Hedgewitch'
    ? [c.choices?.Retain === 'Path 2' ? 'Path 2' : 'Path 1']
    : ['Path 1', 'Path 2']
}
type Slot = {
  key: string
  level: number
  name: string
  path: string
  anchor: number
  options: string[]
  label: string
  choice: string
  choices: string[]
  active: boolean
  review: boolean
  url: string
}
// Only read the actual class and explicitly acquired choices. Never ask the derived
// feat or sphere lists for the feature currently being evaluated.
export function hedge(a: Actor, menus = false) {
  const c = hedgeClass(a),
    l = c?.level || 0,
    hd = a.classes.reduce((n, r) => n + r.level, 0)
  const v = c?.choices ?? (c ? {} : a.details)
  const feats = a.features.filter(
    (f) => !f.archived && (!f.level || f.level <= hd) && f.category === 'Feat' && !f.sphere,
  )
  const feat = (name: string) =>
    feats.filter((f) => f.name.split(/ [([]/)[0].toLowerCase() === name.toLowerCase())
  const full = c
    ? [
        ...new Set(
          hedgePaths(c)
            .map((k) => v[k])
            .filter((p) => Object.hasOwn(paths, p)),
        ),
      ]
    : []
  const access = [...full],
    slots: Slot[] = [],
    settings: Slot[] = []
  const granted = (n: string) => slots.filter((s) => s.name === n && s.active)
  const count = (n: string) => granted(n).length
  const initiate =
    !!feat('Dreamwalking Initiate').length &&
    (access.includes('Dreamwalker') || !!feat('Dreamspace').length)
  const martial = c?.choices?.Archetype === 'Martial Hedgewitch'
  const can = (name: string, path: string, grand: boolean, at: number) => {
    if (path && !access.includes(path) && !(name === 'Acolyte Dreaming' && initiate)) return false
    if (grand && at < 10) return false
    if (needs[name] && !count(needs[name])) return false
    if (name === 'Volatile Mood' && full.includes('Tempest-Tost')) return false
    if (name === 'Warding Sanction' && !a.spheres.some((s) => s.name === 'Protection' && !s.grantSource))
      return false
    if (
      name === 'Acolyte Dreaming' &&
      (full.includes('Dreamwalker') || count(name) + Number(initiate) >= 3)
    )
      return false
    if (name === 'Amateur Hedgewitch' && access.length === pathNames.length) return false
    if (name === 'Greater Divinity' && count(name) >= count('Divine Portfolio')) return false
    return true
  }
  function slot(key: string, at: number, onlyDream = false) {
    const name = v[key] || '',
      choice = v[key + ' choice'] || ''
    const allowed = data.secrets.filter(
      (s) =>
        (menus || s.name === name) &&
        (!onlyDream || s.name === 'Acolyte Dreaming') &&
        (s.repeat || !count(s.name)) &&
        can(s.name, s.path, s.grand, at),
    )
    const secret = allowed.find((s) => s.name === name)
    const substitute = martial && !onlyDream && name === 'Martial feat'
    const options = [...new Set(allowed.map((s) => s.name))]
    if (martial && !onlyDream) options.push('Martial feat')
    const table = Object.hasOwn(tables, name) ? tables[name] : undefined
    const label = Object.hasOwn(featRules, name)
      ? featRules[name]
      : table || name === 'Greater Divinity' || name === 'Amateur Hedgewitch'
        ? name
        : Object.hasOwn(manual, name)
          ? manual[name]
          : ''
    const eligible = (n: string) =>
      !granted(name).some((s) => s.choice === n) &&
      (name !== 'Amateur Hedgewitch' || !access.includes(n)) &&
      (!table || Number(table[n]?.[1]) <= at)
    const values =
      name === 'Greater Divinity'
        ? granted('Divine Portfolio').map((s) => s.choice)
        : Object.hasOwn(selections, name)
          ? selections[name]
          : undefined
    const choices = menus ? (values ?? Object.keys(table ?? {})).filter(eligible) : []
    const review =
      (!!label && !values && !(name === 'Martial feat' && choice === 'Extra Combat Talent')) ||
      name === 'Champion'
    const active =
      !!(substitute || secret) &&
      (!label ||
        (!!choice &&
          (values ? values.includes(choice) : !table || Object.hasOwn(table, choice)) &&
          ((name === 'Martial feat' && choice === 'Extra Combat Talent') || eligible(choice)) &&
          (!review || v[key + ' verified'] === choice)))
    const anchor = secret?.anchor || 6
    const url =
      table && Object.hasOwn(table, choice)
        ? 'https://www.aonprd.com/' + table[choice][0]
        : name === 'Champion' && Object.hasOwn(traditions.Feat, choice)
          ? traditions.Feat[choice as keyof typeof traditions.Feat]
          : hedgeLink(anchor)
    slots.push({
      key,
      level: at,
      name,
      path: secret?.path || '',
      options,
      choice: label ? choice : '',
      choices,
      review,
      active,
      url,
      label,
      anchor,
    })
    if (active && name === 'Amateur Hedgewitch') access.push(choice)
  }
  if (full.includes('Academia')) slot('Academia secret', 1)
  for (let i = 2; i <= Math.min(20, l); i += 2) slot('Secret ' + i, i)
  for (const f of feat('Extra Secret')) {
    if (f.level && f.level > hd) continue
    const at = Math.min(f.level || l || hd, l || hd)
    if ((l >= 2 && at >= 2) || initiate) slot('Extra Secret ' + f.id, at, l < 2 || at < 2)
  }
  const alignment = (a.details.Alignment || '').toLowerCase()
  const aura = ['Good', 'Evil', 'Law', 'Chaos'].filter(
    (n, i) =>
      alignment.includes(n === 'Chaos' ? 'chaotic' : n.toLowerCase()) ||
      [
        ['lg', 'ng', 'cg'],
        ['le', 'ne', 'ce'],
        ['lg', 'ln', 'le'],
        ['cg', 'cn', 'ce'],
      ][i].includes(alignment),
  )
  let energy = aura.find((n) => ['Good', 'Evil'].includes(n))
  function setting(key: string, path: string, opts?: string[]) {
    const choice = v[key] || '',
      table = Object.hasOwn(tables, key) ? tables[key] : undefined
    const choices = opts ?? selections[key] ?? Object.keys(table || {})
    const active = choices.includes(choice)
    const anchor = paths[path].anchor
    settings.push({
      key,
      choice,
      choices: menus ? choices : [],
      active,
      path,
      level: l,
      name: key,
      label: key,
      anchor,
      options: [],
      review: false,
      url: active && table ? 'https://www.aonprd.com/' + table[choice][0] : hedgeLink(anchor),
    })
    return active ? choice : ''
  }
  const curse = access.includes('Black Magic') ? setting('Oracle Curse', 'Black Magic') : ''
  const oracle = l + training(a, 'Oracle')
  if (access.includes('Charlatanism')) setting('Perform skill', 'Charlatanism')
  if (access.includes('Covenant')) {
    setting('Aura', 'Covenant', aura.length ? aura : ['Good', 'Evil', 'Law', 'Chaos'])
    if (full.includes('Covenant') || count('Extra Healing'))
      energy = energy ? (energy === 'Good' ? 'Positive' : 'Negative') : setting('Energy', 'Covenant')
  }
  if (l >= 20)
    for (const path of full) if (selections[path + ' mastery']) setting(path + ' mastery', path)
  if (l >= 20 && full.includes('Black Magic')) setting('Grand Hex', 'Black Magic')
  const sphereGrants = access.map((p) => spheres[p]).filter(Boolean)
  if (access.includes('Technomancer')) sphereGrants.push(setting('Technomancer sphere', 'Technomancer'))
  if (count('Bestial Bonds')) sphereGrants.push('Beastmastery')
  const sp =
    (full.includes('Academia') ? Math.floor(l / 2) : 0) +
    2 * count('Extra Spell Points') +
    (cursePoints[curse] || []).filter((n) => n <= oracle).length
  const grants = slots
    .filter((s) => s.active && Object.hasOwn(featRules, s.name))
    .map((s) => ({ name: s.choice, level: s.level, category: 'Feat', source: 'Hedgewitch · ' + s.name }))
  for (const [p, name] of [
    ['Dreamwalker', 'Dreamspace'],
    ['Herbology', 'Distill Compound'],
    ['Lamentation', 'Banshee’s Sotto Voce'],
  ])
    if (access.includes(p))
      grants.push({
        name,
        category: 'Feat',
        level: full.includes(p) ? 1 : granted('Amateur Hedgewitch').find((s) => s.choice === p)!.level,
        source: 'Hedgewitch · ' + p,
      })
  for (const s of granted('Shadow Sculptor'))
    grants.push({
      name: 'Shadow Magic',
      category: 'Feat',
      level: s.level,
      source: 'Hedgewitch · Shadow Sculptor',
    })
  for (const s of granted('Bestial Bonds'))
    grants.push({
      name: 'Focusing Connection',
      category: 'Combat talent',
      level: s.level,
      source: 'Hedgewitch · Bestial Bonds',
    })
  return {
    level: l,
    id: c?.id,
    hd,
    full,
    access,
    slots,
    settings,
    grants,
    sp,
    oracle,
    energy,
    curse,
    initiate,
    sphereGrants: sphereGrants.filter(Boolean),
    skills: full.flatMap((p) => paths[p].skills),
    count,
  }
}
export function hedgeEffects(a: Actor) {
  if (!hedgeClass(a)) return []
  const h = hedge(a)
  const out: { target: string; source: string; value: number; type: 'Untyped' }[] = []
  const apply = (target: string, source: string, value: number) =>
    out.push({ target, source, value, type: 'Untyped' })
  if (h.access.includes('Umbral'))
    for (const k of ['Stealth', 'Disguise'])
      apply('Skill: ' + k, 'Umbral', Math.max(1, Math.floor(h.level / 2)))
  if (h.access.includes('Tinker'))
    apply('Skill: Disable Device', 'Trapfinding', Math.max(1, Math.floor(h.level / 2)))
  for (const s of h.settings) if (s.active && s.key.endsWith(' mastery')) apply(s.choice, s.key, 2)
  if (h.level >= 20 && h.full.includes('Font Of Inspiration') && a.details['Casting ability'])
    apply(a.details['Casting ability'], 'Font of Inspiration', 2)
  return out
}
