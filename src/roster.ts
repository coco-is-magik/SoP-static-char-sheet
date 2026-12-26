import { leadershipSkill } from './ancestry.ts'
import { sphereTraining } from './training.ts'
import { hedge, hedgeClass } from './hedge.ts'
import { type Actor, level, actor } from './model.ts'
import { bab, featureActive, sphereLevel } from './progression.ts'
import { effectiveRanks } from './rules.ts'
import { knownSpheres } from './play.ts'
import { classPowers } from './classPowers.ts'
import spheres from './spheresData.json' with { type: 'json' }
export const magicJobs = ['Acolyte', 'Mage', 'Pact-bound']
export const picks = (a: Actor, s: string) =>
  a.features.filter(
    (f) => featureActive(a, f) && a.spheres.some((x) => x.id === f.sphere && x.name === s),
  )
export const count = (a: Actor, s: string, n: string) =>
  picks(a, s).filter((f) => f.name.split(/ [([]/)[0] === n).length
export const archetypes = (c: Actor) =>
  [c.details.Archetype, ...(c.details.ExtraArchetypes || '').split('|')].filter(Boolean)
export function conflict(c: Actor, n: string) {
  const has = (x: string) => archetypes(c).includes(x)
  return (
    (n === 'Warrior' && c.details.Form !== 'Biped') ||
    (n === 'Aquatic' &&
      !Object.entries(spheres.Conjuration.bases).some(
        ([name, b]) => name === c.details.Form && parseInt(b.speed) >= 20,
      )) ||
    [
      ['Beast', 'Mindless'],
      ['Beast', 'Puppet'],
      ['Mindless', 'Mage'],
      ['Puppet', 'Unwilling [Apoc]'],
      ['Warrior', 'Martial Companion'],
    ].some((pair) => pair.includes(n) && pair.some((x) => x !== n && has(x)))
  )
}
// Conjuration #toc14–15. A type is one distinct selection even when improved.
export function formLimit(name: string) {
  if (
    name.includes('(type)') ||
    /^(Battle Creature|Ravenous Creature|Thorned Companion) \(form\)/.test(name)
  )
    return 2
  if (
    /^(Altered Size|Bestial|Capable Companion|Extra Limbs|Monstrous Attacks|Natural Aspect|Resistant Creature|Sanguine Creature|Stinking Companion|Superior Senses|Greater Altered Size) \(form\)/.test(
      name,
    )
  )
    return Infinity
  return 1
}
export function formAllowed(c: Actor, name: string, free: boolean) {
  const forms = c.features.filter((f) => !f.archived && f.category === 'Companion talent')
  const unpaid = forms.filter((f) => !f.choices?.Purchase)
  if (free && unpaid.length >= 1 + Number(archetypes(c).includes('Beast'))) return false
  if (free && archetypes(c).includes('Mage') && !unpaid.length)
    return name.startsWith('Magical Companion')
  if (
    archetypes(c).includes('Warrior') &&
    /^(Battle Creature|Bestial|Monstrous Attacks) \(form\)/.test(name)
  )
    return false
  if (name.includes('(type)') && forms.some((f) => f.name !== name && f.name.includes('(type)')))
    return false
  return /\((form|type)\)/.test(name) && forms.filter((f) => f.name === name).length < formLimit(name)
}
export function limits(a: Actor) {
  const known = knownSpheres(a)
  const associations = sphereTraining(a)
  const dip = effectiveRanks(a, leadershipSkill(a), undefined, associations)
  const handle = effectiveRanks(a, 'Handle Animal', undefined, associations)
  const leadership = associations.find((t) => t.sphere === 'Leadership')?.packages ?? []
  const beastmastery = associations.find((t) => t.sphere === 'Beastmastery')?.packages ?? []
  const bm = known.includes('Beastmastery')
  const cohort = leadership.includes('Cohort')
  const followers = leadership.includes('Follower')
  const powers = classPowers(a)
  // Druid nature bond stacks animal companion sources. Mount progressions
  // remain separate. Preserve source IDs when the granting class changes.
  const grants = powers.filter((p) => p.name === 'Animal Companion')
  const animals = powers.filter((p) => p.name === 'Mount')
  const h = hedgeClass(a) ? hedge(a) : undefined
  const boost = (h?.count('Animal Companion') ?? 0) * 4
  const training = bm ? count(a, 'Beastmastery', 'Animal Companion') : 0
  if (training) {
    const ranks = Math.max(bab(a), handle, effectiveRanks(a, 'Ride'))
    const improved = training > 1 || !!grants.length || boost > 0
    grants.push({
      name: 'Animal Companion',
      source: 'Beastmastery',
      scope: 'Counts as mount · Light Armor Proficiency',
      id: 'Beastmastery',
      level: Math.max(1, ranks - (improved ? 0 : 3)),
    })
  }
  if (boost)
    grants.push({
      name: 'Animal Companion',
      id: h!.id + '/animal secret',
      source: 'Animal Companion secret',
      scope: 'Druid companion advancement',
      level: boost,
    })
  const first = grants.find((x) => x.source === 'Green Magic') ?? grants[0]
  if (first) {
    const total = grants.reduce((n, p) => n + p.level, 0)
    animals.push({
      ...first,
      level: training || boost ? Math.min(level(a), total) : total,
      scope: grants.map((p) => p.source + ' · ' + p.scope).join(' / '),
    })
  }
  const baseFamiliar = powers.filter((p) => p.name === 'Familiar').reduce((n, p) => n + p.level, 0)
  const pet = bm && count(a, 'Beastmastery', 'Pet') ? Math.max(bab(a), handle) : 0
  const combined = !!(baseFamiliar && pet && a.details['Combine pet'] === 'yes')
  const familiar = combined ? Math.min(level(a), baseFamiliar + pet) : baseFamiliar
  const normalPet = !!(
    pet &&
    (combined || count(a, 'Beastmastery', 'Improved Pet')) &&
    a.details['Pet benefits'] === 'yes'
  )
  const conj = known.includes('Conjuration') && !count(a, 'Conjuration', 'Caller')
  return {
    animals,
    animalGrants: grants.map((p) => p.id),
    pet,
    combined,
    normalPet,
    familiar,
    cohort,
    followers,
    people: followers ? dip * 5 : 0,
    dip,
    handle,
    tame: beastmastery.includes('Handle Animal') ? handle : 0,
    magic: cohort && !!count(a, 'Leadership', 'Magic Cohort'),
    total: cohort ? dip * (1 + Math.min(3, count(a, 'Leadership', 'Greater Recruitment'))) : 0,
    individual: cohort
      ? Number(spheres.Leadership.companion[Math.min(20, Math.floor(dip))]?.[1]) || 0
      : 0,
    conj: conj ? 1 + count(a, 'Conjuration', 'Extra Companion') : 0,
  }
}
export function newCard(source: string) {
  return actor.parse({ skills: [], budgets: [], details: { Source: source, Card: 'Compact' } })
}
export function roster(a: Actor, cards: Actor[]) {
  const b = limits(a),
    used = new Set<string>(),
    slots = new Set<string>()
  let cohortHD = 0,
    tameHD = 0
  const warnings = cards.map((c) => {
    const s = c.details.Source,
      issues: string[] = []
    if (s === 'Leadership') {
      const hd = c.nums['Cohort HD'] || b.individual
      if (!b.cohort) issues.push('Requires Cohort package')
      if (hd > b.individual) issues.push('Above individual HD limit')
      if (magicJobs.includes(c.details.Form) && !b.magic) issues.push('Requires Magic Cohort')
      cohortHD += hd
    } else if (s === 'Conjuration') {
      const slot =
        c.details.Slot ||
        String(Array.from({ length: b.conj }, (_, i) => i + 1).find((i) => !slots.has(String(i))) ?? 0)
      if (!/^[1-9]\d*$/.test(slot) || Number(slot) > b.conj || slots.has(slot))
        issues.push('No available companion slot')
      else slots.add(slot)
      if (archetypes(c).some((n) => conflict(c, n))) issues.push('Incompatible archetypes or base form')
      const free = 1 + Number(archetypes(c).includes('Beast'))
      const forms = c.features.filter((f) => !f.archived && f.category === 'Companion talent')
      if (forms.filter((f) => !f.choices?.Purchase).length > free)
        issues.push('Link extra talents to paid selections')
      if (new Set(forms.filter((f) => f.name.includes('(type)')).map((f) => f.name)).size > 1)
        issues.push('Only one type talent')
      for (const n of new Set(forms.map((f) => f.name)))
        if (forms.filter((f) => f.name === n).length > formLimit(n)) issues.push('Repeat limit · ' + n)
      if (
        archetypes(c).includes('Mage') &&
        !forms.some((f) => !f.choices?.Purchase && f.name.startsWith('Magical Companion'))
      )
        issues.push('Mage requires Magical Companion as its free talent')
      for (const f of forms) {
        const id = f.choices?.Purchase
        if (id) {
          if (used.has(id) || !picks(a, s).some((p) => p.id === id && p.name === f.name))
            issues.push('Review assignment · ' + f.name)
          else used.add(id)
        }
      }
    } else if (s === 'Tamed') {
      const hd = c.nums.HD || 1
      tameHD += hd
      if (hd > b.tame) issues.push('Requires Handle Animal package and sufficient ranks')
    } else if (s === 'Pet') {
      if (!b.pet || b.combined || used.has('Pet')) issues.push('No unused Pet source')
      else used.add('Pet')
    } else if (s === 'Familiar' || s === 'Beastmastery' || s === 'Mount') {
      const grant = s === 'Familiar' ? (b.familiar ? 'Familiar' : '') : animalSource(a, c)?.id
      if (!grant || used.has(grant)) issues.push('No unused source · manual reference')
      else used.add(grant)
    }
    return issues
  })
  return {
    ...b,
    cohortHD,
    tameHD,
    open: b.conj - slots.size,
    warnings,
    unassigned: picks(a, 'Conjuration')
      .filter((f) => !used.has(f.id) && /\((form|type)\)/.test(f.name))
      .map((f) => ({ id: f.id, name: f.name })),
  }
}
export function animalSource(a: Actor, c: Actor) {
  const b = limits(a)
  return b.animals.find((p) =>
    c.details.Grant
      ? p.id === c.details.Grant ||
        (p.name === 'Animal Companion' && b.animalGrants.includes(c.details.Grant))
      : (p.name === 'Mount') === (c.details.Source === 'Mount'),
  )
}
export function summonOptions(a: Actor, c: Actor) {
  const cl = sphereLevel(a, 'Conjuration'),
    arch = archetypes(c)
  const reduction = (arch.includes('Familiar') ? 2 : 0) + Number(arch.includes('Puppet'))
  const greater = count(a, 'Conjuration', 'Greater Summoning')
  if (c.nums.DayRounds > 0) return [{ name: 'Day', rounds: c.nums.DayRounds, base: 0, cost: 0 }]
  const modes = [{ name: 'Concentration', rounds: 0, base: 1 }]
  if (!count(a, 'Conjuration', 'Constant Link')) {
    modes.push({ name: 'Sustained', rounds: cl * (greater ? 100 : 10), base: 2 })
    if (c.features.some((f) => !f.archived && f.name.startsWith('Lingering Companion')))
      modes.push({ name: greater ? 'Day' : 'Extended', rounds: greater ? 14400 : cl * 600, base: 3 })
  }
  return modes.map((m) => ({ ...m, cost: Math.max(0, m.base - reduction) }))
}
export function summon(a: Actor, c: Actor, mode: string) {
  const m = summonOptions(a, c).find((x) => x.name === mode)
  if (
    !m ||
    c.details.Source !== 'Conjuration' ||
    !c.details.Form ||
    !limits(a).conj ||
    c.hp <= 0 ||
    c.details.Defeated ||
    c.details.Summoned ||
    a.sp + a.tempSp < m.cost
  )
    return false
  const temp = Math.min(m.cost, Math.max(0, a.tempSp))
  a.tempSp -= temp
  a.sp -= m.cost - temp
  c.details.Summoned = m.name
  c.nums.Rounds = m.rounds
  if (mode === 'Day') c.nums.DayRounds = m.rounds
  return true
}
export function tickSummon(c: Actor, n: number) {
  if (!Number.isSafeInteger(n) || n < 1) return
  if (c.nums.DayRounds) c.nums.DayRounds = Math.max(0, c.nums.DayRounds - n)
  if (!c.details.Summoned || c.details.Summoned === 'Concentration') return
  c.nums.Rounds = Math.max(0, c.nums.Rounds - n)
  if (!c.nums.Rounds) delete c.details.Summoned
}
