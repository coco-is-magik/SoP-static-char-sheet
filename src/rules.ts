import { oathLedger } from './oathLedger.ts'
import { curseBlocksSkill, innateCurse } from './innateCurse.ts'
import { inactivePath } from './adventurePath.ts'
import { derived } from './derived.ts'
export { effectiveRanks } from './training.ts'
import { requirements, qualifiesForTalent } from './talents.ts'
import { vocation } from './vocation.ts'
import { hedge, hedgeClass } from './hedge.ts'
import { campaignTraitSlot, traitSkill } from './traits.ts'
export { optionalRules } from './optionalRules.ts'
import { rewardSource } from './drawbacks.ts'
import { packageName } from './packages.ts'
import type { Actor } from './model.ts'
import {
  barbarianBuyoff,
  featureActive,
  purchasedCombatSphere,
  specialization,
  trained,
  table,
  replaced,
} from './progression.ts'
import { tradeTradition, tradeSkills, purchasedTrades, skillKey, type Trade } from './trade.ts'
export const options = {
  extraCampaignTrait: [
    'Extra campaign trait',
    'Choose one Campaign trait in its own dropdown on Overview. Your regular picks stay available for other lists.',
  ],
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
  const enabled: string[] = (Object.keys(options) as Rule[])
    .filter((k) => a.optionalRules?.[k])
    .map((k) => options[k][0])
  if (a.optionalRules?.adventurePath) enabled.unshift(a.optionalRules.adventurePath)
  return enabled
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
  if (a.cardTraining?.skills) paths.push(...a.cardTraining.skills.classes.map(skillKey))
  return (n: string) =>
    paths.includes(skillKey(n)) ||
    (!!a.cardTraining?.skills?.crafting && /^(craft|profession)(?:$|\s*[(\[:])/i.test(n.trim())) ||
    traitSkill(a, n)
}
function tradeList(a: Actor, plan: Trade | undefined, menus = false) {
  const independent = independentSkills(a)
  const manual = new Set(a.skills.filter((s) => s.classSkill).map((s) => skillKey(s.name)))
  return tradeSkills(
    a,
    plan,
    (n) => manual.has(skillKey(n)) || independent(n) || (!plan && a.classes.some((c) => trained(c, n))),
    backgroundSkill,
    menus,
  )
}
export function tradeReport(a: Actor) {
  const plan = tradeTradition(a)
  if (!plan) return
  const list = tradeList(a, plan, true)
  const { training } = requirements(a)
  const rows = training.filter((r) => r.trade)
  const links = rows.flatMap((r) => r.links)
  const abilities = vocation(a, plan, training)
  const choices = [
    ...plan.choices,
    ...list.choices,
    ...rows.flatMap((r) => r.choices),
    ...abilities.choices,
  ]
  return {
    name: plan.name,
    rank: plan.rank.count === 6 ? 'Adroit' : 'Competent',
    count: plan.rank.count,
    multiclass: plan.rank.others.length,
    grants: plan.grants,
    spheres: plan.spheres,
    training: rows,
    adjustments: abilities.adjustments,
    links,
    ...list,
    choices,
  }
}
export function separateTraining(a: Actor) {
  const plan = tradeTradition(a)
  const { training } = requirements(a)
  const rows = training.filter((r) => !r.trade)
  const extra = !plan && purchasedTrades(a).length ? tradeList(a, undefined, true) : undefined
  const abilities = plan ? undefined : vocation(a, plan, training)
  return {
    training: rows,
    links: rows.flatMap((r) => r.links),
    choices: [
      ...rows.flatMap((r) => r.choices),
      ...(extra?.choices ?? []),
      ...(abilities?.choices ?? []),
    ],
    adjustments: abilities?.adjustments ?? [],
    swaps: extra?.swaps ?? [],
  }
}
const tradeClassSkills = derived((a) => {
  const plan = tradeTradition(a)
  return plan || purchasedTrades(a).length ? tradeList(a, plan) : undefined
})
function baseClassSkillBonus(a: Actor, name: string) {
  const list = tradeClassSkills(a)
  if (list) {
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
  if (tradeTradition(a)) return 0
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
// Resolve against the other class skill sources first. Saved selections stay
// on the card when the form is inactive or another grant overlaps a choice.
export const skillfulChoices = derived((a) => {
  if (!a.cardTraining?.skills?.skillful) return []
  const names = new Map<string, string>()
  for (const s of a.skills) {
    const name = s.name.trim()
    if (name && !s.classSkill && !baseClassSkillBonus(a, name)) names.set(skillKey(name), name)
  }
  const used = new Set<string>()
  const rows = [1, 2, 3].map((i) => {
    const key = 'Skillful Companion ' + i
    const n = skillKey(a.details[key] || '')
    const selected = !used.has(n) ? (names.get(n) ?? '') : ''
    if (selected) used.add(n)
    return { key, selected }
  })
  return rows.map((row) => ({
    ...row,
    options: [...names.values()].filter((n) => n === row.selected || !used.has(skillKey(n))),
  }))
})
export function skillClassValue(a: Actor, s: Actor['skills'][number]) {
  return classSkillBonus(a, s.name) || (s.classSkill && !curseBlocksSkill(a, s.name) ? 3 : 0)
}
export function classSkillBonus(a: Actor, name: string) {
  if (curseBlocksSkill(a, name)) return 0
  const base = baseClassSkillBonus(a, name)
  if (!base && name && a.oathBoons.length && oathLedger(a).skillful) return 3
  if (!base && name && innateCurse(a)?.classSkill === name) return 3
  if (base || !a.cardTraining?.skills?.skillful) return base
  return skillfulChoices(a).some((p) => p.selected && skillKey(p.selected) === skillKey(name)) ? 3 : 0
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
  if (a.oathBoons.length) normal += oathLedger(a).level * oathLedger(a).skillful
  const job = a.optionalRules?.jobSkillPoint ? 1 : 0
  let spent = 0,
    jobEligible = 0,
    backgroundEligible = 0
  // Only the saved allocation spends points. Sphere ranks apply to checks and prerequisites.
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
// A buyoff spends the class grant on the exchange, leaving the original
// sphere paid. Only the original, linked talent can carry that credit.
export function selectionCredit(a: Actor, f: Actor['features'][number]) {
  const reward = rewardSource(a, f)
  if (reward) return reward.name
  if (f.category !== 'Combat talent' || f.archived || !f.sphere || !f.budget || f.cost < 1) return
  if (!a.budgets.some((b) => b.name === 'Combat talents' && b.id === f.budget)) return
  if (f.drawbackId) {
    const d = barbarianBuyoff(a)
    if (
      !d ||
      f.drawbackId !== d.id ||
      f.sphere !== d.sphere ||
      a.spheres.some((s) => s.id === d.sphere && s.grantSource === 'Class specialization')
    )
      return
    const name = d.name.startsWith('Undying') ? 'Deathless' : 'Savage'
    if (
      f.name === name &&
      a.features.find(
        (x) =>
          !x.archived &&
          x.drawbackId === d.id &&
          x.category === f.category &&
          x.sphere === d.sphere &&
          x.name === name &&
          x.budget === f.budget &&
          x.cost >= 1,
      )?.id === f.id
    )
      return 'Barbarian Training · ' + d.name + ' buyoff'
    return
  }
  // Already owns Challenge: cover one eligible Guardian talent, never a
  // talent from another sphere or a second credit on a drawback reward.
  if (
    packageName('Guardian', a.details['Guardian package'] ?? '') !== 'Challenge' ||
    purchasedCombatSphere(a, 'Guardian')?.id !== f.sphere ||
    !specialization(a, 'Cavalier Training')
  )
    return
  const first = a.features.find(
    (x) =>
      x.sphere === f.sphere &&
      x.category === f.category &&
      x.budget === f.budget &&
      x.cost >= 1 &&
      !x.drawbackId &&
      featureActive(a, x) &&
      qualifiesForTalent(a, 'Guardian', x.name),
  )
  if (first?.id === f.id) return 'Cavalier Training'
}
export function selectionCost(a: Actor, f: Actor['features'][number]) {
  if (inactivePath(a, f)) return 0
  if (f.category === 'Trait' && campaignTraitSlot(a)?.id === f.id) return 0
  if (f.choices?.Exchange === 'yes' && !a.optionalRules?.traitExchange) return 0
  if (selectionCredit(a, f)) return Math.max(0, f.cost - 1)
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
