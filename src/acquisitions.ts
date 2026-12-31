import { oathLedger } from './oathLedger.ts'
import { racialGifts, racialFields } from './ancestry.ts'
import { ratfolk, hasRecipes } from './ratfolk.ts'
import spheres from './spheresData.json' with { type: 'json' }
import { requirements } from './talents.ts'
import { tradeTradition, type TradeGrant } from './trade.ts'
import { acquired } from './slots.ts'
import { hedge, hedgeClass } from './hedge.ts'
import { activeAlternates } from './traits.ts'
import type { Actor } from './model.ts'
import {
  castingClass,
  boundCreatureGrant,
  castingChoices,
  grants,
  replaced,
  tradition,
  activeSpecs,
  activation,
  featureActive,
  guideFeat,
} from './progression.ts'
import { effectiveRanks } from './rules.ts'
import { rewardSource } from './drawbacks.ts'

const racial: Record<string, string> = {
  'Human:Shadowhunter': 'Iron Will',
  'Human:Powerful Presence': 'Persuasive',
  'Human:Focused Study': 'Skill Focus',
  'Half-Elf:Adaptability': 'Skill Focus',
  'Elf:Human-Raised': 'Skill Focus',
  'Elf:Overwhelming Magic': 'Spell Focus',
  'Elf:Illustrious Urbanite': 'Spell Focus',
  'Elf:Fleet-Footed': 'Run',
  'Halfling:Fey-Quickened': 'Run',
  'Duergar:Assumed Aberration': 'Iron Will',
  'Duergar:Wanderer': 'Endurance',
  'Duergar:Unstoppable': 'Toughness',
  'Dwarf:Siege Survivor': 'Endurance',
  'Dwarf:Wanderer': 'Endurance',
  'Dwarf:Unstoppable': 'Toughness',
  'Half-Orc:Shaman’s Apprentice': 'Endurance',
  'Half-Elf:Starchild': 'Psychic Sensitivity',
  'Half-Elf:Psychic Sensitivity': 'Psychic Sensitivity',
  'Drow:Psychic Sensitivity': 'Psychic Sensitivity',
}
const schools = [
  'Abjuration',
  'Conjuration',
  'Divination',
  'Enchantment',
  'Evocation',
  'Illusion',
  'Necromancy',
  'Transmutation',
]
export function racialFeats(a: Actor) {
  const race = a.ancestry?.name
  const traits = new Set(activeAlternates(a))
  if (race === 'Half-Elf' && !replaced(a, 'Adaptability')) traits.add('Adaptability')
  const total = a.classes.reduce((n, c) => n + c.level, 0)
  return [...traits].flatMap((trait) => {
    const gift = racialGifts(a).find((g) => g.trait === trait)
    const name = gift?.combatTraining
      ? 'Extra Combat Talent'
      : ratfolk(race) && trait === 'Gourmand' && hasRecipes(a)
        ? 'Extra Smithing Insight'
        : gift?.magicTraining
          ? a.classes.some(castingClass)
            ? 'Extra Magic Talent'
            : 'Basic Magic Training'
          : race === 'Kobold' &&
              trait === 'Avatar of the Dragon' &&
              racialFields(a, trait)[0].selected === 'Transformation'
            ? 'Transformation (Dragon Transformation)'
            : racial[race + ':' + trait]
    if (!name) return []
    const source = `${race} · ${trait}`
    return (trait === 'Focused Study' ? [1, 8, 16] : [1])
      .filter((l) => l === 1 || l <= total)
      .map((level) => {
        const key = `Grant: ${source} ${level}`
        const options =
          name === 'Skill Focus'
            ? a.skills.map((s) => ({ value: s.id, label: s.name }))
            : name === 'Spell Focus'
              ? (trait === 'Illustrious Urbanite'
                  ? ['Conjuration', 'Illusion', 'Transmutation']
                  : schools
                ).map((label) => ({ value: label, label }))
              : []
        const choice = options.find((o) => o.value === a.details[key])?.label ?? ''
        return { key, name, choice, options, level, source, category: 'Feat' }
      })
  })
}
const classFeats = [
  'Stunning Fist',
  'Endurance',
  'Scribe Scroll',
  'Brew Potion',
  'Throw Anything',
  'Improved Unarmed Strike',
  'Weapon Finesse',
  'Eschew Materials',
  'Combat Reflexes',
  'Improved Initiative',
  'Diehard',
  'Toughness',
  'Quick Draw',
]
export function baseGrants(a: Actor, plan = tradeTradition(a)) {
  const result = racialFeats(a).map(({ name, choice, level, source, category }) => ({
    name: choice ? `${name} (${choice})` : name,
    level: level as number | '',
    source,
    category,
  }))
  for (const c of a.classes) {
    function grant(name: string, n: number, category = 'Feat') {
      result.push({ name, level: acquired(a, c.id, n), source: `${c.name} ${n}`, category })
    }
    for (const row of grants(c))
      for (const feature of row.features) {
        const name = classFeats.find((f) => f.toLowerCase() === feature.toLowerCase())
        if (name) grant(name, row.level)
      }
    if (c.name === 'Incanter' && activeSpecs(c).includes('Admixture Adept'))
      grant('Admixture', activation(c, 'Admixture Adept'), 'Magic talent')
    if (c.name === 'Conscript') {
      const selected = activeSpecs(c)
      if (selected.includes('Finesse Training')) grant('Finesse Fighting', 1, 'Combat talent')
      if (selected.includes('Blackpowder Training')) grant('Firearm Proficiency', 1, 'Combat talent')
      if (selected.includes('Monstrous Form (Ex/Su)')) {
        grant('Eternal Transformation', 1)
        if (c.level >= 10) grant('Improved Transformation', 10)
      }
    }
  }
  if (hedgeClass(a)) {
    const h = hedge(a)
    for (const g of h.grants) result.push({ ...g, level: acquired(a, h.id!, g.level) })
    for (const s of h.slots)
      if (s.active)
        result.push({
          name: s.name + (s.choice ? ' (' + s.choice + ')' : ''),
          category: 'Secret',
          source: 'Hedgewitch ' + s.level,
          level: acquired(a, h.id!, s.level),
        })
  }
  if (a.oathBoons.length)
    for (const b of oathLedger(a).boons)
      if (b.active && (b.name === 'Magical Gleaning' || b.name === 'Integral Oath'))
        result.push({
          name:
            b.name === 'Magical Gleaning'
              ? 'Advanced Magic Training'
              : 'Integral Oath (' + b.choice + ')',
          source: 'Oath boon · ' + b.name,
          category: 'Feat',
          level: '',
        })
  for (const form of a.cardTraining?.bonusForms ?? [])
    result.push({ name: form.name, source: form.source, category: form.category, level: '' })
  for (const entry of tradition(a, 'Combat')?.equipment ?? []) {
    if (/^(none|one )|\bor\b/i.test(entry)) continue
    for (let i = 0; i < (/ x2$/i.test(entry) ? 2 : 1); i++)
      result.push({
        name: entry.replace(/ x2$/i, ''),
        category: 'Combat talent',
        source: `${a.details['Martial tradition']} · Equipment`,
        level: 1,
      })
  }
  const talents: TradeGrant[] = []
  if (boundCreatureGrant(a) === 'Extra Companion') {
    const sphere = spheres.Conjuration
    talents.push({
      name: 'Extra Companion',
      category: 'Magic talent',
      source: 'Bound Creature',
      skillSphere: 'Conjuration',
      level: 1,
      url: sphere.url + '#' + sphere.talents['Extra Companion'],
    })
  }
  for (const g of racialGifts(a)) {
    for (const talent of [g.talent, g.extraTalent]) {
      if (!talent) continue
      const sphere = spheres[g.sphere as keyof typeof spheres]
      const anchors: Record<string, string> = sphere.talents
      talents.push({
        name: talent,
        category: sphere.kind + ' talent',
        skillSphere: g.sphere,
        source: g.source,
        level: 1,
        url: sphere.url + '#' + anchors[talent],
      })
    }
    for (const name of [g.drawback, g.extraDrawback])
      if (name) result.push({ name, category: 'Drawback', source: g.source, level: 1 })
  }
  return [...result, ...talents, ...(plan?.grants ?? [])]
}
// Package choices must qualify against the base grants and paid entries
// before they can satisfy prerequisites for later purchases.
export function automaticGrants(a: Actor) {
  return requirements(a).grants
}
type Feature = Actor['features'][number]
export function chosenSkill(a: Actor, f: Feature) {
  if (f.skillId) return a.skills.find((s) => s.id === f.skillId)?.name ?? ''
  return f.name.match(/^Skill Focus\s*\((.+)\)$/i)?.[1] ?? ''
}
export function featureLabel(a: Actor, f: Feature) {
  const skill = chosenSkill(a, f)
  return /^Skill Focus$/i.test(f.name) && skill ? `${f.name} (${skill})` : f.name
}
// Keep these derived grants out of automaticGrants, which supplies prerequisites.
export function displayedGrants(a: Actor) {
  return [...automaticGrants(a), ...castingChoices(a).featGrants]
}
export function acquisitions(a: Actor) {
  return [
    ...displayedGrants(a).map((g) => ({ ...g, granted: true, archived: false, active: true })),
    ...a.features
      .filter((f) => f.category === 'Feat' || /talent$/i.test(f.category))
      .map((f) => ({
        name: featureLabel(a, f),
        level: f.level,
        category: f.category,
        source:
          f.source ||
          a.spheres.find((s) => s.id === f.sphere)?.name ||
          a.budgets.find((b) => b.id === f.budget)?.name ||
          '',
        granted: !f.budget || f.cost === 0 || (f.cost === 1 && !!rewardSource(a, f)),
        archived: f.archived,
        active: featureActive(a, f),
      })),
  ]
}

const pairs: Record<string, string[]> = {
  Acrobatic: ['Acrobatics', 'Fly'],
  'Animal Affinity': ['Handle Animal', 'Ride'],
  Alertness: ['Perception', 'Sense Motive'],
  Athletic: ['Climb', 'Swim'],
  Deceitful: ['Bluff', 'Disguise'],
  'Deft Hands': ['Disable Device', 'Sleight of Hand'],
  'Magical Aptitude': ['Spellcraft', 'Use Magic Device'],
  Persuasive: ['Diplomacy', 'Intimidate'],
  'Self-Sufficient': ['Heal', 'Survival'],
  Stealthy: ['Escape Artist', 'Stealth'],
}
const saves: Record<string, string> = {
  'Iron Will': 'Will',
  'Great Fortitude': 'Fortitude',
  'Lightning Reflexes': 'Reflex',
}
export const passiveFeats = ['Skill Focus', ...Object.keys(saves), ...Object.keys(pairs)]
export function passiveBonuses(a: Actor) {
  const entries: { source: string; target: string; type: 'Untyped' | 'Racial'; value: number }[] = []
  const active = a.features.filter((f) => featureActive(a, f))
  const seen = new Set<string>()
  function apply(source: string, target: string, value: number, type: 'Untyped' | 'Racial' = 'Untyped') {
    const key = source + ':' + target
    if (
      seen.has(key) ||
      active.some(
        (f) =>
          featureLabel(a, f).toLowerCase() === source.toLowerCase() &&
          f.modifiers.some((m) => m.target === target),
      )
    )
      return
    seen.add(key)
    entries.push({ source, target, type, value })
  }
  if (guideFeat(a, 'Shingle Runner')) {
    for (const skill of ['Climb', 'Jump']) {
      const row = a.skills.find((s) => s.name.toLowerCase() === skill.toLowerCase())
      apply('Shingle Runner', 'Skill: ' + (row?.name ?? skill), 2)
    }
  }
  const feats = [
    ...racialFeats(a),
    ...active
      .filter((f) => f.category === 'Feat')
      .map((f) => ({ name: f.name, choice: chosenSkill(a, f) })),
  ]
  for (const f of feats) {
    const name = passiveFeats.find(
      (n) =>
        n.toLowerCase() ===
        f.name
          .split(/\s+[([]/)[0]
          .trim()
          .toLowerCase(),
    )
    if (!name) continue
    if (saves[name]) apply(name, saves[name], 2)
    const focus = name === 'Skill Focus'
    for (const skill of focus ? [f.choice] : (pairs[name] ?? [])) {
      if (!skill) continue
      apply(
        focus ? `Skill Focus (${skill})` : name,
        'Skill: ' + skill,
        (focus ? 3 : 2) * (effectiveRanks(a, skill) >= 10 ? 2 : 1),
      )
    }
  }
  for (const trait of activeAlternates(a)) {
    switch (a.ancestry?.name + ':' + trait) {
      case 'Human:Awareness':
        for (const target of ['Fortitude', 'Reflex', 'Will', 'Concentration'])
          apply(trait, target, 1, 'Racial')
        break
      case 'Duergar:Unstoppable':
      case 'Dwarf:Unstoppable':
        apply(trait, 'Fortitude', 1, 'Racial')
        break
      case 'Half-Elf:Dual Minded':
        apply(trait, 'Will', 2)
        break
      case 'Elf:Fleet-Footed':
      case 'Halfling:Fey-Quickened':
        apply(trait, 'Initiative', 2, 'Racial')
        break
    }
  }
  return entries
}
