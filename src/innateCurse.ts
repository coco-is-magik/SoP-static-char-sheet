// Innate Curse: https://spheresofpower.wikidot.com/casting-traditions#toc35
// Curse Mastery: https://spheresofpower.wikidot.com/drawback-feats#toc19
import { derived } from './derived.ts'
import { abilityMod, level, stat, type Actor } from './model.ts'
import { castingChoices, featureActive, tradition } from './progression.ts'
import { permanent } from './oaths.ts'
import { hedge } from './hedge.ts'
import {
  curseLink,
  curseName,
  curseNames,
  elements,
  tongues,
  rules,
  spellMilestones,
  type Curse,
} from './curseData.ts'
import type { Adjustment } from './effects.ts'

export const innateRules = 'https://spheresofpower.wikidot.com/casting-traditions#toc35'
// Keep the existing choice key in character files. It selects the source of
// the hindrance, independently of the Oracle and Black Magic class settings.
export const curseKey = 'Oracle curse'
export const presetKey = (key: string) => (key === curseKey ? 'Innate Curse' : 'Innate Curse · ' + key)
export const isInnate = (n: string) => /^Innate Curse(?:\s*\[.*\])?$/i.test(n.trim())
export const otherCurses = derived(
  (a) =>
    new Set(
      [
        hedge(a).curse,
        ...a.classes
          .filter((c) => c.name === 'Oracle' && c.level > 0)
          .map((c) => c.choices?.['Oracle Curse']),
        ...a.features
          .filter((f) => !f.archived && /^oracle curse$/i.test(f.category))
          .map((f) => f.name),
      ]
        .map((n) => curseName(n || ''))
        .filter(Boolean),
    ),
)
export function invalidCurse(a: Actor, value = '') {
  const name = curseName(value)
  if (!name) return value.trim() ? 'Review the saved Innate Curse choice' : 'Choose a curse hindrance'
  return otherCurses(a).has(name) ? 'Choose a different hindrance from your class curse' : ''
}

// An imposed curse and a preset have priority over saved custom rows, just
// as in evaluateCasting. Read this without asking for MSB or feat grants so
// that Acursed can suppress morale effects on MSB itself.
export const curseSource = derived((a) => {
  const oath = permanent(a)
  const imposed = oath?.Severance === 'Casting Blockage' && isInnate(oath.Detail || '')
  const preset = a.details['Casting tradition'] && tradition(a, 'Magic')?.drawback.some(isInnate)
  const candidates =
    imposed || preset
      ? []
      : a.features.filter(
          (f) =>
            !f.archived &&
            !f.sphere &&
            f.category === 'Drawback' &&
            f.source !== 'Sphere drawback' &&
            isInnate(f.name),
        )
  const feature =
    candidates.length <= 1
      ? candidates[0]
      : (candidates.find((f) => !invalidCurse(a, f.choices?.[curseKey])) ?? candidates[0])
  if (!feature && !preset && !imposed) return
  const read = (key: string) => (feature ? feature.choices?.[key] : a.details[presetKey(key)]) || ''
  const value = read(curseKey)
  const reason = invalidCurse(a, value)
  return {
    id: feature?.id,
    origin: feature ? 'General drawback' : imposed ? 'Casting Blockage' : a.details['Casting tradition'],
    value,
    read,
    reason,
    name: reason ? undefined : curseName(value),
  }
})
type Field = { key: string; options?: string[]; value: string }
function choices(name: Curse, read: (key: string) => string, tier: number) {
  const fields: Field[] = []
  function field(key: string, options?: string[]) {
    const raw = read(key).trim()
    const value = !options || options.includes(raw) ? raw : ''
    fields.push({ key, options, value })
    return value
  }
  if (name === 'Tongues') {
    const first = field('Combat language', tongues)
    if (tier >= 5)
      field(
        'Second language',
        tongues.filter((n) => n !== first),
      )
  }
  if (name === 'Elemental Imbalance') field('Element', Object.keys(elements))
  if (name === 'Demonic' && tier) field('Class skill', ['Bluff', 'Intimidate'])
  if (name === 'Lycanthropy' && tier) field('Animal')
  if (name === 'Site-Bound') field('Bonded site')
  return fields
}
function adjust(name: Curse, tier: number, init: number, sp: number) {
  const entries: Adjustment[] = []
  const add = (target: string, value: number, type: Adjustment['type'] = 'Untyped') => {
    if (value) entries.push({ target, value, type })
  }
  const skills = (n: number, ...names: string[]) => names.forEach((s) => add('Skill: ' + s, n))
  if (name === 'Possessed' || name === 'Shattered Psyche') add('Concentration', -2)
  if (name === 'Pranked') add('Initiative', -4)
  if (name === 'Deaf') {
    add('Initiative', init)
    if (tier >= 5) add('Skill: Perception', 3, 'Competence')
  }
  if (name === 'Infested') skills(-4, 'Diplomacy', 'Handle Animal')
  if (name === 'Hive') skills(-4, 'Bluff', 'Diplomacy', 'Handle Animal', 'Ride')
  if (name === 'Powerless Prophecy' && tier >= 5) add('Initiative', 4, 'Insight')
  if (name === 'Covetous' && tier >= 5)
    for (const s of ['Appraise', 'Use Magic Device']) add('Skill: ' + s, 4, 'Insight')
  if (tier && (name === 'Demonic' || name === 'Hellbound')) skills(2, 'Bluff', 'Intimidate')
  // These increase natural armor even when the character already has it.
  if ((name === 'Deep One' && tier >= 5) || (name === 'Hive' && tier >= 10)) {
    add('Armor class', 1)
    add('Flat-footed', 1)
  }
  add('Spell points', sp)
  return entries
}
export const innateCurse = derived((a) => {
  const source = curseSource(a)
  if (!source) return
  const { name, origin, reason, read, value } = source
  const msb = stat(a, 'MSB')
  const standard = a.features.some(
    (f) =>
      f.category === 'Feat' &&
      !f.choices?.Companion &&
      /^Curse Mastery(?:$|\s+[(\[])/i.test(f.name.trim()) &&
      featureActive(a, f),
  )
  const mastery =
    !!name && (standard || castingChoices(a).featGrants.some((g) => g.name === 'Curse Mastery'))
  const tier = mastery ? Math.max(1, msb) : 0
  const fields = name ? choices(name, read, tier) : []
  const get = (key: string) => fields.find((f) => f.key === key)?.value || ''
  const languages = [get('Combat language'), get('Second language')].filter(Boolean)
  const spellLevels = name ? spellMilestones(name).filter((n) => n <= tier) : []
  // MSB can size a hindrance. Reductions granted at curse milestones
  // are benefits, so they require Curse Mastery like the other upgrades.
  const initiative = tier >= 10 ? 0 : tier >= 5 ? -2 : -4
  const weaponPenalty = name === 'Blackened' ? (tier >= 10 ? -2 : -4) : 0
  const element = elements[get('Element') as keyof typeof elements]
  const vision = tier >= 5 ? 60 : 30
  const radius = tier >= 15 ? '1 mile' : tier >= 10 ? '3,000 ft' : tier >= 5 ? '2,250 ft' : '1,500 ft'
  const vars: Record<string, string | number> = {
    msb,
    vision,
    radius,
    weapon: weaponPenalty,
    initiative: initiative ? initiative + ' initiative. ' : '',
    verbal: mastery ? '' : ' Spells with verbal components have a 20% failure chance.',
    half: Math.floor(msb / 2),
    wealth: 50 + 100 * Math.max(0, level(a) - 1),
    loss: 25 * level(a),
    uses: Math.floor(msb / 4),
    sr: 10 + msb,
    languages: languages.join(' or ') || 'the chosen language',
    element: element
      ? 'Vulnerable to ' +
        element[0] +
        '. No resistance or immunity to it. Cannot cast spells with the ' +
        element[1] +
        ' descriptor.'
      : 'Choose an element to determine vulnerability and prohibited spells.',
  }
  function describe(s: string): string {
    return s.replace(/\{(\w+)\}/g, (_, key) =>
      String(key === 'dc' ? 10 + Math.floor(msb / 2) + abilityMod(a, 'CHA') : vars[key]),
    )
  }
  const [penalty, benefits] = name ? rules[name] : ['', undefined]
  const unlocked = Object.entries(benefits ?? {})
    .filter(([n]) => Number(n) <= tier)
    .map(([n, text]) => ({ level: Number(n), text: describe(text) }))
  const senses: string[] = []
  if (name === 'Deaf')
    senses.push(
      'Deafened',
      ...(tier >= 10 ? ['Scent'] : []),
      ...(tier >= 15 ? ['Tremorsense 30 ft'] : []),
    )
  if (name === 'Clouded Vision')
    senses.push(
      'Sight limited to ' + vision + ' ft',
      ...(tier ? ['Darkvision ' + vision + ' ft'] : []),
      ...(tier >= 10 ? ['Blindsense 30 ft'] : []),
      ...(tier >= 15 ? ['Blindsight 15 ft'] : []),
    )
  if (name === 'Shadowbound' && tier) senses.push('Darkvision ' + (tier >= 5 ? 60 : 30) + ' ft')
  const issue =
    reason ||
    fields
      .filter((f) => !f.value)
      .map((f) => 'Choose ' + f.key.toLowerCase())
      .join(' · ')
  return {
    drawback: 'Innate Curse',
    drawbackUrl: innateRules,
    name: name || value,
    origin,
    active: !!name,
    issue,
    options: curseNames.filter((n) => !otherCurses(a).has(n)),
    fields,
    url: name ? curseLink(name) : '',
    msb,
    mastery,
    mode: mastery ? 'Curse Mastery' : 'Hindrance only',
    hindrance: describe(penalty),
    benefits: unlocked,
    spellLevels,
    spellPoints: spellLevels.length,
    weaponPenalty,
    senses,
    languages: mastery ? languages : [],
    classSkill: tier
      ? name === 'Demonic'
        ? get('Class skill')
        : name === 'Covetous'
          ? 'Use Magic Device'
          : name === 'Wrecker'
            ? 'Disable Device'
            : ''
      : '',
    modifiers: name ? adjust(name, tier, initiative, spellLevels.length) : [],
  }
})
export function curseSkillPenalty(a: Actor, skill: string, ability: string) {
  const name = curseSource(a)?.name
  if (name === 'Wasting' && ability === 'CHA' && skill.trim().toLowerCase() !== 'intimidate') return -4
  if (name === 'Shattered Psyche' && ['INT', 'WIS'].includes(ability)) return -2
  return 0
}
export function curseBlocksSkill(a: Actor, name: string) {
  return name.trim().toLowerCase() === 'diplomacy' && curseSource(a)?.name === 'Demonic'
}
