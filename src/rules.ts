import { hedge, hedgeClass } from './hedge.ts'
import { traitSkill } from './traits.ts'
export { optionalRules } from './optionalRules.ts'
import { rewardSource } from './drawbacks.ts'
import type { Actor } from './model.ts'
import { trained, table, replaced } from './progression.ts'
import { tradeTradition, tradeSkills, associations, skillKey, type Trade } from './trade.ts'
import { grantedSpheres, sphereActive } from './progression.ts'
const rankSources = new Map<string, [string, string?]>([
  ['diplomacy', ['Leadership']],
  ['stealth', ['Scout']],
  ['bluff', ['Fencing']],
  ['intimidate', ['Gladiator']],
  ['craft (alchemy)', ['Alchemy']],
  ['craft (traps)', ['Trap']],
  ['perception', ['Scout', 'Great Senses']],
  ['sense motive', ['Fencing', 'Read Foe']],
  ['profession (pilot)', ['Athletics', 'Ace Pilot']],
  ['profession (soldier)', ['Leadership', 'Military Training']],
])
export function effectiveRanks(
  a: Actor,
  name: string,
  paid = a.skills.find((s) => s.name === name)?.ranks ?? 0,
) {
  const plan = tradeTradition(a)
  if (plan)
    for (const link of associations(a, plan)) {
      if (link.selected && skillKey(link.selected) === skillKey(name)) paid = Math.max(paid, link.ranks)
    }
  const animal =
    ['Handle Animal', 'Ride'].includes(name) &&
    (a.details['Beastmastery package'] === name ||
      a.features.some(
        (f) =>
          !f.archived &&
          f.name.startsWith('Extra Beastmastery Package') &&
          a.spheres.some((s) => s.id === f.sphere && s.name === 'Beastmastery'),
      ))
  const source = animal ? ['Beastmastery'] : rankSources.get(name.toLowerCase())
  if (!source) return paid
  const [sphereName, required] = source
  const sphere = a.spheres.find((s) => s.name === sphereName && sphereActive(a, s))
  if (!sphere && !grantedSpheres(a).includes(sphereName)) return paid
  const talents = a.features.filter(
    (f) => !f.archived && f.sphere === sphere?.id && /talent$/i.test(f.category),
  )
  if (required && !talents.some((f) => f.name.split(' [')[0] === required)) return paid
  const free = 5 * (1 + talents.filter((f) => !rewardSource(a, f)).length)
  return Math.max(
    paid,
    Math.min(
      free,
      a.classes.reduce((n, c) => n + c.level, 0),
    ),
  )
}

export const options = {
  traitExchange: ['Trait talent exchange', 'Exchange two traits for one utility talent at selection.'],
  classNotAnAnimal: ['Class not an animal', 'Classes with 2 + INT ranks gain 4 + INT per level.'],
  backgroundSkills: ['Background skills', 'Two additional ranks per PC level for background skills.'],
  elephantInTheRoom: [
    'Elephant in the room feat tax',
    'Waive removed feat costs and count merged feats once per selection budget.',
  ],
  jobSkillPoint: ['Job skill point', 'One extra rank for Artistry, Perform or Profession.'],
} as const
export type Rule = keyof typeof options
export function enabledRules(a: Actor) {
  return (Object.keys(options) as Rule[]).filter((k) => a.optionalRules?.[k]).map((k) => options[k][0])
}

const twoRanks = new Set(
  'cleric fighter paladin sorcerer wizard magus summoner witch antipaladin arcanist warpriest psychic adept commoner warrior'
    .split(' ')
    .concat(['unchained summoner']),
)
const npc = new Set(['adept', 'aristocrat', 'commoner', 'expert', 'warrior'])
export function boosted(a: Actor, c: Actor['classes'][number]) {
  return (
    !!a.optionalRules?.classNotAnAnimal &&
    (c.twoPlusInt ?? (table(c) ? table(c)!.ranks === 2 : twoRanks.has(c.name.trim().toLowerCase())))
  )
}
export const jobSkill = (name: string) =>
  /^(artistry|perform(?:ance)?|profession)(?:$|\s*[(\[:])/i.test(name.trim())
export const backgroundSkill = (name: string) =>
  jobSkill(name) ||
  /^(appraise|handle animal|linguistics|sleight of hand|knowledge \((engineering|geography|history|nobility)\))$/i.test(
    name.trim(),
  ) ||
  /^(craft|lore)(?:$|\s*[(\[:])/i.test(name.trim())
function independentSkills(a: Actor) {
  const paths = hedgeClass(a) ? hedge(a).skills.map(skillKey) : []
  return (n: string) => paths.includes(skillKey(n)) || traitSkill(a, n)
}
function tradeList(a: Actor, plan: Trade, menus = false) {
  const independent = independentSkills(a)
  const manual = new Set(a.skills.filter((s) => s.classSkill).map((s) => skillKey(s.name)))
  return tradeSkills(a, plan, (n) => manual.has(skillKey(n)) || independent(n), backgroundSkill, menus)
}
export function tradeReport(a: Actor) {
  const plan = tradeTradition(a)
  if (!plan) return
  const list = tradeList(a, plan, true)
  const links = associations(a, plan)
  const choices = [
    ...plan.choices,
    ...list.choices,
    ...links.filter((item) => item.options.length !== 1),
  ]
  return {
    name: plan.name,
    rank: plan.rank.count === 6 ? 'Adroit' : 'Competent',
    count: plan.rank.count,
    multiclass: plan.rank.others.length,
    grants: plan.grants,
    spheres: plan.spheres,
    links,
    ...list,
    choices,
  }
}
export function classSkillBonus(a: Actor, name: string) {
  const plan = tradeTradition(a)
  if (plan) {
    const list = tradeList(a, plan)
    const k = skillKey(name)
    if (list.increased.some((n) => skillKey(n) === k)) return 4
    if (
      list.skills.some(
        (n) =>
          skillKey(n) === k ||
          (/^(craft|perform|profession|artistry|lore)$/i.test(n) && k.startsWith(skillKey(n) + ' (')),
      )
    )
      return 3
  }
  if (independentSkills(a)(name)) return 3
  if (plan) return 0
  if (a.classes.some((c) => trained(c, name))) return 3
  return !!a.optionalRules?.backgroundSkills &&
    (/^lore\b/i.test(name) ||
      (/^artistry\b/i.test(name) &&
        a.skills.some(
          (s) =>
            (s.classSkill || a.classes.some((c) => trained(c, s.name))) &&
            /^(craft|perform(?:ance)?)\b/i.test(s.name),
        )))
    ? 3
    : 0
}
export const automaticClassSkill = (a: Actor, name: string) => classSkillBonus(a, name) > 0
export function rankBudget(a: Actor, intMod: number) {
  let normal = 0,
    background = 0
  for (const c of a.classes) {
    const levels = Math.max(0, Math.floor(c.level))
    if (a.optionalRules?.backgroundSkills && !npc.has(c.name.trim().toLowerCase()))
      background += 2 * levels
    // An entered total already includes INT. Otherwise calculate the entire grant.
    normal += boosted(a, c)
      ? c.ranks
        ? c.ranks + levels * (Math.max(1, 4 + intMod) - Math.max(1, 2 + intMod))
        : levels * Math.max(1, 4 + intMod)
      : c.ranks || (table(c) ? levels * Math.max(1, table(c)!.ranks + intMod) : 0)
    if (a.ancestry?.name === 'Human' && !replaced(a, 'Skilled')) normal += levels
    if (c.name === a.details['Favored class'])
      normal += Object.entries(c.choices ?? {}).filter(
        ([k, v]) => k.startsWith('Favored ') && Number(k.slice(8)) <= levels && v === 'Rank',
      ).length
  }
  const job = a.optionalRules?.jobSkillPoint ? 1 : 0
  let spent = 0,
    jobEligible = 0,
    backgroundEligible = 0
  for (const s of a.skills) {
    spent += s.ranks
    if (jobSkill(s.name)) jobEligible += Math.max(0, s.ranks)
    if (backgroundSkill(s.name)) backgroundEligible += Math.max(0, s.ranks)
  }
  const jobUsed = Math.min(job, jobEligible)
  const backgroundUsed = Math.min(background, backgroundEligible - jobUsed)
  return {
    normal,
    spent,
    job,
    jobUsed,
    background,
    backgroundUsed,
    left: (a.overrides.Ranks ?? normal) - spent + jobUsed + backgroundUsed,
  }
}

// Original Elephant in the Room feat-tax article. Never mutate the player's records.
const waived = [
  'martial mastery',
  'weapon finesse',
  'agile maneuvers',
  'combat expertise',
  'power attack',
  'deadly aim',
  'point-blank shot',
]
const groups = [
  [
    'deft maneuvers',
    'improved trip',
    'improved disarm',
    'improved dirty trick',
    'improved feint',
    'improved reposition',
    'improved steal',
  ],
  ['powerful maneuvers', 'improved bull rush', 'improved drag', 'improved overrun', 'improved sunder'],
  ['dodge', 'mobility'],
  ['greater two-weapon fighting', 'improved two-weapon fighting'],
]
const featName = (name: string) => name.toLowerCase().trim().replace(/-/g, ' ').replace(/\s+/g, ' ')
const matches = (names: string[], name: string) => names.some((n) => featName(n) === featName(name))
export function selectionCost(a: Actor, f: Actor['features'][number]) {
  if (f.choices?.Exchange === 'yes' && !a.optionalRules?.traitExchange) return 0
  if (rewardSource(a, f)) return Math.max(0, f.cost - 1)
  if (!a.optionalRules?.elephantInTheRoom || f.category !== 'Feat') return f.cost
  if (matches(waived, f.name)) return 0
  const group = groups.find((g) => matches(g, f.name))
  if (
    group &&
    a.features.some(
      (other) =>
        other.id !== f.id &&
        !other.archived &&
        other.category === 'Feat' &&
        matches(group, other.name) &&
        (!other.budget ||
          (other.budget === f.budget && a.features.indexOf(other) < a.features.indexOf(f))),
    )
  )
    return 0
  return f.cost
}
export function combatOptions(a: Actor) {
  if (!a.optionalRules?.elephantInTheRoom) return []
  const bab = a.classes.reduce((n, c) => n + c.bab, 0)
  const notes = [
    'Apply weapon feats to groups. Finesse and Agile weapons allow DEX to hit. Finesse weapons also allow DEX for disarm, sunder and trip. Precise Shot replaces Point-Blank Shot for prerequisites.',
  ]
  if (bab >= 1) notes.push('Available without feats: Combat Expertise, Power Attack and Deadly Aim.')
  const benefits = [
    'Deft Maneuvers: +2 and no provocation on trip, disarm, dirty trick, feint, reposition and steal.',
    'Powerful Maneuvers: +2 and no provocation on bull rush, drag, overrun and sunder.',
    'Dodge includes Mobility.',
    'Greater Two-Weapon Fighting includes Improved Two-Weapon Fighting.',
  ]
  groups.forEach((g, i) => {
    if (a.features.some((f) => !f.archived && f.category === 'Feat' && matches(g, f.name)))
      notes.push(benefits[i])
  })
  return notes
}
