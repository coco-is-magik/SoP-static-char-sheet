import { racialGift } from './ancestry.ts'
import { derived } from './derived.ts'
import type { Actor } from './model.ts'
import data from './spheresData.json' with { type: 'json' }
import { featureActive, grantedSpheres, sphereActive } from './progression.ts'
import { rewardSource } from './drawbacks.ts'
import { definition, packageSkills, selectPackages } from './packages.ts'
import { skillKey, tradeKey, tradeTradition, type TradeChoice, type TradeGrant } from './trade.ts'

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
  Navigation: ['Experienced Navigator', 'Knowledge (geography)'],
  Spellhacking: ['Innate Spellhacking', 'Spellcraft'],
}
export type Link = TradeChoice & { sphere: string; package: string; ranks: number; talent?: string }
const short = (name: string) => name.split(/ \[| \(/)[0]
const specialties: Record<string, string[]> = data.Vocation.specialties
const vocationTalents: Record<string, string> = data.Vocation.talents
const professions = [...new Set(Object.values(specialties).flat())].filter((n) => n !== 'any').sort()
const artificeSkills = [...new Set(Object.values(definition('Artifice')!.packages).flat())]
const unique = (list: string[]) => [...new Map(list.map((n) => [skillKey(n), n])).values()]

// Choices that grant HD ranks independently of the sphere's talent count.
// Include custom specialties already on the sheet for unrestricted choices.
function fullRankOptions(a: Actor, sphere: string, name: string) {
  const saved = (pattern: RegExp) => a.skills.map((s) => s.name).filter((n) => pattern.test(n))
  if (sphere === 'Equipment' && short(name) === 'Craftsman')
    return unique([...artificeSkills, ...saved(/^Craft \(.+\)$/i)].filter((n) => /^Craft /i.test(n)))
  if (sphere !== 'Vocation') return
  const working = short(name) === 'Working Folk'
  const list = specialties[vocationTalents[name]]
  if (!working && !list) return
  const any = working || list.includes('any')
  const custom = any ? saved(working ? /^(Profession|Artistry) \(.+\)$/i : /^Profession \(.+\)$/i) : []
  return unique([
    ...(any ? professions : list).map((n) => 'Profession (' + n + ')'),
    ...(working ? artificeSkills.filter((n) => /^Artistry /i.test(n)) : []),
    ...custom,
  ])
}
const studySkills = (a: Actor) =>
  a.skills.map((s) => s.name).filter((n) => /^(Knowledge|Lore) \([^)]+\)$/i.test(n))

function additionalSkills(
  a: Actor,
  sphere: string,
  base: string,
  packages: string[],
  entry: TradeGrant | Actor['features'][number],
  links: Link[],
): { skills: string[]; fixed?: boolean; full?: boolean; hint?: string } | undefined {
  const talent = short(entry.name)
  const fixed = (skill: string) => ({ skills: [skill], fixed: true })
  const more = additional[sphere]
  if (more && talent === more[0]) return fixed(more[1])
  if (sphere === 'Infiltration' && talent === 'Skilled Sneak')
    return fixed(base === 'Infiltration (Ghost)' ? 'Disable Device' : 'Stealth')
  if (sphere === 'Bluster' && talent === 'Skilled Bluster') {
    if (links[0]?.selected) return fixed(links[0].selected === 'Bluff' ? 'Intimidate' : 'Bluff')
    return
  }
  const full = fullRankOptions(a, sphere, entry.name)
  const unused = (options: string[]) =>
    unique(options).filter(
      (n) => !links.some((l) => (!full || l.talent === talent) && skillKey(l.selected) === skillKey(n)),
    )
  if (full)
    return {
      skills: unused(full),
      full: true,
      hint:
        talent === 'Working Folk' || talent === 'Craftsman' || talent === 'Adept Laborer'
          ? 'Add other named specialties on Skills.'
          : undefined,
    }
  if (sphere === 'Communication' && talent === 'Skilled Communicator')
    return { skills: unused(['Bluff', 'Diplomacy', 'Linguistics']) }
  if (sphere === 'Study' && talent === 'Focused Study')
    return { skills: unused(studySkills(a)), hint: 'Add other Knowledge or Lore skills on Skills.' }
  if (
    (sphere === 'Navigation' && talent === 'Rudimentary Training') ||
    (sphere === 'Artifice' && talent === 'Fundamental Expertise')
  )
    return { skills: unused(packages.flatMap((pack) => packageSkills(a, sphere, pack, base))) }
}

const hitDice = (a: Actor) => a.classes.reduce((sum, c) => sum + Math.max(0, c.level), 0)

export const sphereTraining = derived(calculateSphereTraining)
function calculateSphereTraining(a: Actor) {
  const plan = tradeTradition(a)
  const known = new Set([
    ...grantedSpheres(a, plan),
    ...a.spheres.filter((s) => sphereActive(a, s)).map((s) => s.name),
  ])
  const training = []
  const hd = hitDice(a)
  // Index linked talents once per character calculation.
  const byId = new Map(a.spheres.map((s) => [s.id, s.name]))
  const bySphere = new Map<string, Actor['features']>()
  for (const f of a.features) {
    if (!f.sphere || !f.category.endsWith(' talent')) continue
    const name = byId.get(f.sphere)
    if (!name || !known.has(name)) continue
    if (!bySphere.has(name)) bySphere.set(name, [])
    bySphere.get(name)!.push(f)
  }
  for (const sphere of known) {
    const def = definition(sphere)
    if (!def && !Object.hasOwn(skills, sphere) && !['Study', 'Vocation', 'Equipment'].includes(sphere))
      continue
    const preset = plan?.bases.find((n) => n.split(' (')[0] === sphere)
    const base = preset ?? sphere
    const grants =
      plan?.grants.filter((g) => g.skillSphere === sphere && g.category === 'Skill talent') ?? []
    const state = selectPackages(a, sphere, base, grants)
    const choices = [...state.choices]
    const links: Link[] = []
    const talents = (bySphere.get(sphere) ?? []).filter((f) => featureActive(a, f))
    const count = talents.filter((f) => f.source !== 'Sphere drawback' && !rewardSource(a, f)).length
    const gift = racialGift(a, sphere)
    const trapTalent = gift?.trait === 'Instinctual Trapper' && !!gift.talent
    const ranks = Math.min(hd, 5 * (1 + grants.length + count + Number(trapTalent)))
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
    if (gift?.skill !== undefined) {
      if (gift.skill) link([gift.skill])
      if (sphere === 'Vocation' && links.length) {
        links[0].ranks = hd
        links[0].talent = 'Adept Gatherer'
      }
    } else if (def?.shared) link([def.shared])
    else if (def) for (const pack of state.selected) link(packageSkills(a, sphere, pack, base), pack)
    else if (sphere === 'Study') link(studySkills(a))
    else if (base.startsWith('Investigation (Unorthodox Methods')) link(['Heal'])
    else link(skills[base] ?? skills[sphere] ?? [])
    const trade = !!preset || (sphere === 'Vocation' && !!plan)
    const copies = new Map<string, number>()
    for (const entry of [...grants, ...talents]) {
      const talent = short(entry.name)
      const options = additionalSkills(a, sphere, base, state.selected, entry, links)
      if (!options) continue
      const { skills: available, fixed, full, hint } = options
      const copy = (copies.get(talent) ?? 0) + 1
      copies.set(talent, copy)
      const label = talent + (copy > 1 ? ' ' + copy : '') + ' associated skill'
      // Tie repeated choices to the acquisition even if an earlier copy is archived.
      const key = 'id' in entry ? 'Grant: ' + entry.id + ' · ' + talent : tradeKey(plan!.name, label)
      const saved = a.details[key] ?? ''
      const selected = fixed
        ? available[0]
        : (available.find((n) => skillKey(n) === skillKey(saved)) ?? '')
      const row = {
        key,
        label,
        options: available,
        selected,
        sphere,
        package: '',
        talent,
        ranks: full ? hd : ranks,
        hint,
      }
      links.push(row)
      if (!fixed) choices.push(row)
    }
    if (!def && !links.length) continue
    training.push({
      sphere,
      trade,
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
  let sphere = a.cardTraining?.skills?.camouflaged && key === 'stealth' ? hitDice(a) : 0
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
      // Working Folk and Craftsman give ranks, without making the chosen
      // skill an associated skill for a shared competence bonus.
      if (!link.selected || link.talent === 'Working Folk' || link.talent === 'Craftsman') continue
      const key = skillKey(link.selected)
      if (!shared.has(key)) shared.set(key, [])
      shared.get(key)!.push(link)
    }
  return [...shared.values()].filter((group) => group.length > 1)
}
