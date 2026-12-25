import type { Actor } from './model.ts'
import { featureActive, grantedSpheres, sphereActive } from './progression.ts'
import { rewardSource } from './drawbacks.ts'
import { definition, packageSkills, selectPackages } from './packages.ts'
import { skillKey, tradeKey, tradeTradition, type TradeChoice } from './trade.ts'

const skills: Record<string, string[]> = {
  'Body Control': ['Escape Artist'],
  Bluster: ['Bluff', 'Intimidate'],
  Communication: ['Diplomacy', 'Linguistics'],
  'Communication (Animal Whisperer)': ['Handle Animal'],
  Scoundrel: ['Sleight of Hand'],
  Scout: ['Stealth'],
  Tech: ['Craft (mechanical)'],
  Warleader: ['Diplomacy'],
  Fencing: ['Bluff'],
  Gladiator: ['Intimidate'],
  Trap: ['Craft (traps)'],
  Infiltration: ['Disable Device'],
  'Infiltration (Ghost)': ['Stealth'],
  Investigation: ['Sense Motive'],
  Occultism: ['Knowledge (arcana)', 'Knowledge (nature)', 'Knowledge (religion)', 'Knowledge (planes)'],
  Spellhacking: ['Use Magic Device'],
  Subterfuge: ['Disguise'],
}

const additional: Record<string, [string, string]> = {
  Scout: ['Great Senses', 'Perception'],
  Fencing: ['Read Foe', 'Sense Motive'],
  Athletics: ['Ace Pilot', 'Profession (pilot)'],
  Leadership: ['Military Training', 'Profession (soldier)'],
}
export type Link = TradeChoice & { sphere: string; package: string; ranks: number }
const hitDice = (a: Actor) => a.classes.reduce((sum, c) => sum + Math.max(0, c.level), 0)

export function sphereTraining(a: Actor, plan = tradeTradition(a)) {
  const known = new Set([
    ...grantedSpheres(a, plan),
    ...a.spheres.filter((s) => sphereActive(a, s)).map((s) => s.name),
  ])
  const training = []
  const hd = hitDice(a)
  for (const sphere of known) {
    const def = definition(sphere)
    if (!def && !Object.hasOwn(skills, sphere) && sphere !== 'Study') continue
    const preset = plan?.bases.find((n) => n.split(' (')[0] === sphere)
    const base = preset ?? sphere
    const grants =
      plan?.grants.filter((g) => g.skillSphere === sphere && g.category === 'Skill talent') ?? []
    const state = selectPackages(a, sphere, base, grants)
    const choices = [...state.choices]
    const links: Link[] = []
    const talents = a.features.filter(
      (f) =>
        f.category.endsWith(' talent') &&
        f.sphere &&
        a.spheres.some((s) => s.name === sphere && s.id === f.sphere) &&
        featureActive(a, f),
    )
    const count = talents.filter((f) => f.source !== 'Sphere drawback' && !rewardSource(a, f)).length
    const ranks = Math.min(hd, 5 * (1 + grants.length + count))
    function link(options: string[], pack = '') {
      if (!options.length) return
      // Retainer is Faction's only variable skill, in either acquisition order.
      const secondary = sphere === 'Faction' ? pack === 'Supply' : links.length > 0
      const label = sphere + (secondary ? ' · ' + pack : '') + ' associated skill'
      // Retain the original key for existing trade sheets.
      const key = plan && preset ? tradeKey(plan.name, label) : label
      const value = a.details[key] ?? ''
      const selected =
        options.length === 1 ? options[0] : (options.find((n) => skillKey(n) === skillKey(value)) ?? '')
      const row = { key, label, options, selected, sphere, package: pack, ranks }
      if (options.length > 1) choices.push(row)
      links.push(row)
    }
    if (def?.shared) link([def.shared])
    else if (def) for (const pack of state.selected) link(packageSkills(a, sphere, pack, base), pack)
    else if (sphere === 'Study')
      link(a.skills.map((s) => s.name).filter((n) => /^(Knowledge|Lore) \([^)]+\)$/i.test(n)))
    else if (base.startsWith('Investigation (Unorthodox Methods')) link(['Heal'])
    else link(skills[base] ?? skills[sphere])
    const more = additional[sphere]
    if (more && talents.some((f) => f.name.split(/ \[| \(/)[0] === more[0])) link([more[1]], more[0])
    training.push({
      sphere,
      trade: !!preset,
      packages: state.selected,
      spirit: state.spirit,
      full: state.full,
      choices,
      links,
    })
  }
  return training
}

// Independent sphere grants to one skill use the best grant. The overlap's
// competence bonus is handled separately in effects.ts. The player only buys
// the ranks above that grant, up to HD. Keep earlier allocations for retraining.
export function skillRanks(
  a: Actor,
  name: string,
  paid = a.skills.find((s) => skillKey(s.name) === skillKey(name))?.ranks ?? 0,
  training = sphereTraining(a),
) {
  const key = skillKey(name)
  let sphere = 0
  for (const row of training)
    for (const link of row.links) {
      if (link.selected && skillKey(link.selected) === key) sphere = Math.max(sphere, link.ranks)
    }
  const total = sphere ? Math.min(hitDice(a), paid + sphere) : paid
  return { paid, sphere, total, excess: paid + sphere - total }
}

export function effectiveRanks(
  a: Actor,
  name: string,
  paid?: number,
  training?: ReturnType<typeof sphereTraining>,
) {
  return skillRanks(a, name, paid, training).total
}

export function sharedSkills(a: Actor) {
  const shared = new Map<string, Link[]>()
  for (const row of sphereTraining(a))
    for (const link of row.links) {
      if (!link.selected) continue
      const key = skillKey(link.selected)
      if (!shared.has(key)) shared.set(key, [])
      shared.get(key)!.push(link)
    }
  return [...shared.values()].filter((group) => group.length > 1)
}
