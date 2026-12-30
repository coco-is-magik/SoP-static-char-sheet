import { cardBudgets } from './cardTraining.ts'
import { derived } from './derived.ts'
import { professions, role, retainerLimits } from './retainers.ts'
import { leadershipSkill, racialGift } from './ancestry.ts'
import { sphereTraining } from './training.ts'
import { hedge, hedgeClass } from './hedge.ts'
import { type Actor, level, actor, add } from './model.ts'
import { bab, boundCreatureGrant, featureActive, sphereLevel } from './progression.ts'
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
  picks(a, s).filter((f) => f.name.split(/ [([]/)[0] === n).length +
  Number(s === 'Conjuration' && n === 'Extra Companion' && boundCreatureGrant(a) === n)
export const archetypes = (c: Actor) =>
  [c.details.Archetype, ...(c.details.ExtraArchetypes || '').split('|')].filter(Boolean)
export function conflict(c: Actor, n: string) {
  const has = (x: string) => archetypes(c).includes(x)
  return (
    (n === 'Warrior' &&
      (c.details.Form !== 'Biped' || (has('Mage') && c.details.Implement === 'yes'))) ||
    (n === 'Martial Companion' &&
      has('Guileful Companion [LotS]') &&
      c.details.Exchange !== 'Attacks') ||
    (n === 'Guileful Companion [LotS]' &&
      has('Martial Companion') &&
      !archetypeTrades(c).canTradeAttacks) ||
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
      ['Warrior', 'Guileful Companion [LotS]'],
    ].some((pair) => pair.includes(n) && pair.some((x) => x !== n && has(x)))
  )
}
// Companion Archetypes (Conjuration): each replaced ability can only
// pay for one exchange. Keep conflicting old picks editable for repair.
export function archetypeTrades(c: Actor) {
  const arch = archetypes(c)
  const warrior = arch.includes('Warrior')
  const martial = arch.includes('Martial Companion')
  const guile = arch.includes('Guileful Companion [LotS]')
  const mageTrade = arch.includes('Mage') && c.details.Implement === 'yes'
  const battleTrade = martial && c.details.Battle === 'yes'
  const guileTrade = guile && ['Attacks', 'Both'].includes(c.details.Exchange)
  const attacks = [warrior, mageTrade, battleTrade, guileTrade].filter(Boolean).length
  const special = martial || warrior
  return {
    canBattle: !warrior && !mageTrade && !guileTrade,
    canImplement: !warrior && !battleTrade && !guileTrade,
    canTradeAttacks: !warrior && !mageTrade && !battleTrade,
    canTradeSpecial: !special,
    battle: attacks === 1 && battleTrade,
    implement: attacks === 1 && mageTrade,
    traded: warrior || guileTrade || attacks === 1,
    issue:
      attacks > 1
        ? 'Only one archetype can trade away base natural attacks.'
        : guile && special && c.details.Exchange !== 'Attacks'
          ? 'Guileful Companion must trade attacks because the special abilities are already replaced.'
          : '',
  }
}
export function bonusBattleForms(c: Actor) {
  if (c.details.Source !== 'Conjuration') return 0
  const arch = archetypes(c)
  if (arch.includes('Warrior')) return 2
  return Number(archetypeTrades(c).battle)
}
// Conjuration #toc14–15. A type is one distinct selection even when improved.
export function formLimit(name: string, c?: Actor) {
  if (c && name.startsWith('Battle Creature (form)')) return 2 - bonusBattleForms(c)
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
export function freeForms(c: Actor) {
  if (c.details.Source === 'Leadership') return 1 + Number(c.details.TradeFeat === 'yes')
  return 1 + Number(archetypes(c).includes('Beast'))
}
// Mage reserves the original free pick for Magical Companion. Beast adds a
// separate pick, so the order of those two records must not decide eligibility.
export function freeFormSlots(c: Actor) {
  const mage = c.details.Source === 'Conjuration' && archetypes(c).includes('Mage')
  const free = c.features.filter(
    (f) =>
      !f.archived &&
      f.category === 'Companion talent' &&
      !f.choices?.Purchase &&
      !archInvalid(c, f.name),
  )
  const required = mage ? free.find((f) => f.name === 'Magical Companion (form)') : undefined
  const ordinary = free.filter((f) => f.id !== required?.id)
  const available = freeForms(c) - Number(mage)
  const allowed = new Set(ordinary.slice(0, available).map((f) => f.id))
  if (required) allowed.add(required.id)
  const missingMage = mage && !required
  return {
    allowed,
    missingMage,
    remaining: freeForms(c) - allowed.size,
    accepts: (name: string) =>
      (missingMage && name === 'Magical Companion (form)') || ordinary.length < available,
  }
}
export function formAllowed(c: Actor, name: string, free: boolean) {
  const forms = c.features.filter((f) => !f.archived && f.category === 'Companion talent')
  if (archInvalid(c, name)) return false
  if (free && !freeFormSlots(c).accepts(name)) return false
  if (
    (name.startsWith('Troop Companion') && forms.some((f) => f.name.startsWith('Swarm Companion'))) ||
    (name.startsWith('Swarm Companion') && forms.some((f) => f.name.startsWith('Troop Companion')))
  )
    return false
  if (name.includes('(type)') && forms.some((f) => f.name !== name && f.name.includes('(type)')))
    return false
  return /\((form|type)\)/.test(name) && forms.filter((f) => f.name === name).length < formLimit(name, c)
}
export const limits = derived((a: Actor) => {
  const known = knownSpheres(a)
  const associations = sphereTraining(a)
  const dip = effectiveRanks(a, leadershipSkill(a), undefined, associations)
  const handle = effectiveRanks(a, 'Handle Animal', undefined, associations)
  const leadership = associations.find((t) => t.sphere === 'Leadership')?.packages ?? []
  const beastmastery = associations.find((t) => t.sphere === 'Beastmastery')?.packages ?? []
  const bm = known.includes('Beastmastery')
  const cohort = leadership.includes('Cohort')
  const faction = associations.find((t) => t.sphere === 'Faction')
  const retainer = faction?.packages.includes('Retainer') ?? false
  const supply = faction?.packages.includes('Supply') ?? false
  const skill = faction?.links.find((l) => l.package === 'Retainer')?.selected ?? ''
  const ranks = skill ? effectiveRanks(a, skill, undefined, associations) : 0
  const detail = retainer ? Math.min(2, count(a, 'Faction', 'Retainer Detail')) : 0
  const jobs = professions(
    picks(a, 'Faction').map((f) => f.name.split(/ [([]/)[0]),
    supply,
  )
  const greaterDabbler = ranks >= 5 && count(a, 'Faction', 'Dabbler Retainer') >= 2
  const recruitment = cohort ? Math.min(3, count(a, 'Leadership', 'Greater Recruitment')) : 0
  const gift = racialGift(a, 'Leadership')
  const construct = cohort
    ? count(a, 'Leadership', 'Constructor') + Number(gift?.talent === 'Constructor (cohort)')
    : 0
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
    recruitment,
    construct,
    constructOnly:
      gift?.drawback === 'Construct Controller' || !!count(a, 'Leadership', 'Construct Controller'),
    undead: cohort ? count(a, 'Leadership', 'Master Of The Dead') : 0,
    squad: cohort && !!count(a, 'Leadership', 'Squad'),
    planar: cohort && !!count(a, 'Leadership', 'Friends In High Places'),
    exotic: cohort && !!count(a, 'Leadership', 'Strange Bedfellows'),
    advanced: cohort && !!count(a, 'Leadership', 'Advanced Cohorts'),
    retainer,
    skill,
    ranks,
    detail,
    jobs,
    supply,
    greaterDabbler,
    followers,
    people: followers ? dip * 5 : 0,
    dip,
    handle,
    tame: beastmastery.includes('Handle Animal') ? handle : 0,
    magic: cohort && !!count(a, 'Leadership', 'Magic Cohort'),
    total: cohort ? dip * (1 + recruitment) : 0,
    individual: cohort
      ? Number(
          spheres.Leadership.companion[
            Math.min(spheres.Leadership.companion.length - 1, Math.floor(dip))
          ]?.[1],
        ) || 0
      : 0,
    conj: conj ? 1 + count(a, 'Conjuration', 'Extra Companion') : 0,
  }
})
export function newCard(source: string) {
  return actor.parse({
    skills: source === 'Conjuration' ? undefined : [],
    budgets: [],
    details: { Source: source, Card: 'Compact' },
  })
}
export function roster(a: Actor, cards: Actor[]) {
  const b = limits(a),
    used = new Set<string>(),
    slots = new Set<string>()
  const retainers = retainerLimits(cards, b.jobs, b.detail, b.ranks)
  let cohortHD = 0,
    tameHD = 0
  const warnings = cards.map((c) => {
    const s = c.details.Source,
      issues: string[] = []
    if (c.details.Parked) return issues
    if (s === 'Faction') {
      if (!b.retainer) issues.push('Requires Retainer package')
      else if (!b.skill) issues.push('Choose the Faction associated skill in Spheres')
      if (c.details.Form && !b.jobs.some((j) => j.name === c.details.Form))
        issues.push('Retainer profession unavailable')
      if (role(c, b.jobs).combatant && retainers.combatants > 1 + b.detail)
        issues.push('Over combatant retainer limit')
    } else if (s === 'Leadership') {
      const hd = c.nums['Cohort HD'] || b.individual
      if (!b.cohort) issues.push('Requires Cohort package')
      if (hd > b.individual) issues.push('Above individual HD limit')
      if (magicJobs.includes(c.details.Form) && !b.magic) issues.push('Requires Magic Cohort')
      if (c.details.Squad && !b.squad) issues.push('Requires Squad')
      if (c.details.Kind === 'Construct' && !b.construct) issues.push('Requires Constructor')
      if (c.details.Kind === 'Undead' && !b.undead) issues.push('Requires Master Of The Dead')
      if (c.details.Kind === 'Advanced' && (!b.advanced || 2 * (c.nums.CR || 1) > b.dip))
        issues.push('Check Advanced Cohorts and CR limit')
      if (c.details.Kind === 'Exotic' && !b.exotic) issues.push('Requires Strange Bedfellows')
      if (c.details.Kind === 'Planar' && !b.planar) issues.push('Requires Friends In High Places')
      if (c.details.Form && !cohortJobs(a, c).includes(c.details.Form))
        issues.push('Cohort profession unavailable')
      if (c.details.Kind === 'Advanced') cohortHD += 2 * (c.nums.CR || 1)
      else if (!c.details.Roster || c.details.Form) cohortHD += hd
    } else if (s === 'Conjuration') {
      const slot =
        c.details.Slot ||
        String(Array.from({ length: b.conj }, (_, i) => i + 1).find((i) => !slots.has(String(i))) ?? 0)
      if (!/^[1-9]\d*$/.test(slot) || Number(slot) > b.conj || slots.has(slot))
        issues.push('No available companion slot')
      else slots.add(slot)
      if (archetypes(c).some((n) => conflict(c, n))) issues.push('Incompatible archetypes or base form')
      const exchange = archetypeTrades(c).issue
      if (exchange) issues.push(exchange)
      const free = freeFormSlots(c)
      const forms = c.features.filter((f) => !f.archived && f.category === 'Companion talent')
      if (forms.some((f) => !f.choices?.Purchase && !archInvalid(c, f.name) && !free.allowed.has(f.id)))
        issues.push('Link extra talents to paid selections')
      if (new Set(forms.filter((f) => f.name.includes('(type)')).map((f) => f.name)).size > 1)
        issues.push('Only one type talent')
      for (const n of new Set(forms.map((f) => f.name)))
        if (forms.filter((f) => f.name === n).length > formLimit(n, c))
          issues.push('Repeat limit · ' + n)
      if (free.missingMage) issues.push('Mage requires Magical Companion as its free talent')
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
    retainers,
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
  if (c.details.Bound || (boundCreatureGrant(a) && limits(a).conj === 1)) return []
  const cl = sphereLevel(a, 'Conjuration'),
    arch = archetypes(c)
  const reduction = (arch.includes('Familiar') ? 2 : 0) + Number(arch.includes('Puppet'))
  const greater = count(a, 'Conjuration', 'Greater Summoning')
  if (c.nums.DayRounds > 0) return [{ name: 'Day', rounds: c.nums.DayRounds, base: 0, cost: 0 }]
  const modes = [{ name: 'Concentration', rounds: 0, base: 1 }]
  if (!count(a, 'Conjuration', 'Constant Link')) {
    modes.push({ name: 'Sustained', rounds: cl * (greater ? 100 : 10), base: 2 })
    if (
      c.features.some(
        (f) =>
          !f.archived &&
          f.name.startsWith('Lingering Companion') &&
          (!f.choices?.Purchase ||
            picks(a, 'Conjuration').some((p) => p.id === f.choices?.Purchase && p.name === f.name)),
      )
    )
      modes.push({ name: greater ? 'Day' : 'Extended', rounds: greater ? 14400 : cl * 600, base: 3 })
  }
  return modes.map((m) => ({ ...m, cost: Math.max(0, m.base - reduction) }))
}
export function summon(a: Actor, c: Actor, mode: string) {
  const m = summonOptions(a, c).find((x) => x.name === mode)
  if (
    !m ||
    c.details.Parked ||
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
  if (c.details.Bound || !Number.isSafeInteger(n) || n < 1) return
  if (c.nums.DayRounds) c.nums.DayRounds = Math.max(0, c.nums.DayRounds - n)
  if (!c.details.Summoned || c.details.Summoned === 'Concentration') return
  c.nums.Rounds = Math.max(0, c.nums.Rounds - n)
  if (!c.nums.Rounds) delete c.details.Summoned
}

export function cohortKind(a: Actor, c: Actor) {
  const b = limits(a)
  if (b.constructOnly) return 'Construct'
  const k = c.details.Kind
  return (k === 'Exotic' && b.exotic) ||
    (k === 'Planar' && b.planar) ||
    (k === 'Construct' && b.construct) ||
    (k === 'Undead' && b.undead) ||
    (k === 'Advanced' && b.advanced)
    ? k
    : 'Standard'
}
export function mindlessCohort(a: Actor, c: Actor) {
  const k = cohortKind(a, c)
  return (
    (k === 'Construct' || k === 'Undead') &&
    ((k === 'Construct' ? limits(a).construct : limits(a).undead) < 2 || c.details.Mindless === 'yes')
  )
}
export function cohortJobs(a: Actor, c: Actor) {
  if (mindlessCohort(a, c)) return ['Warrior', 'Woodsman']
  return Object.keys(spheres.Leadership.bases).filter((n) => !magicJobs.includes(n) || limits(a).magic)
}
export function archInvalid(c: Actor, n: string) {
  if (c.details.Source === 'Leadership')
    return /^(Battle Creature|Boon Companion|Lingering Companion|Staff Wielding Companion|Implement Bearer) /.test(
      n,
    )
  const arch = archetypes(c)
  return (
    (arch.includes('Mindless') && /^(Skillful|Sage|Capable) Companion/.test(n)) ||
    (arch.includes('Warrior') &&
      /^(Battle Creature|Bestial|Monstrous Attacks|Magic Attacks|Elemental Creature) \(form\)/.test(
        n,
      )) ||
    (n.startsWith('Empower Familiar') && !arch.includes('Familiar'))
  )
}
export function addForm(c: Actor, name: string, purchase?: string) {
  const anchors: Record<string, string> = spheres.Conjuration.talents
  if (!Object.hasOwn(anchors, name) || !formAllowed(c, name, !purchase)) return
  return add(c, 'features', {
    name,
    category: 'Companion talent',
    source: 'Conjuration',
    choices: purchase ? { Purchase: purchase } : {},
    wiki: spheres.Conjuration.url + '#' + anchors[name],
  })
}
export function requiresSetup(c: Actor) {
  return (
    ['Conjuration', 'Leadership', 'Faction'].includes(c.details.Source) &&
    !c.details.Form &&
    c.details.Kind !== 'Advanced'
  )
}
export function cardTitle(c: Actor, i: number) {
  const s = c.details.Source
  return (
    c.name.trim() ||
    (s === 'Faction' ? 'Retainer' : s === 'Leadership' ? 'Cohort' : 'Companion') + ' ' + (i + 1)
  )
}

// Materialize grants once. Only generated cards are parked on loss of a source.
// Existing manual or imported cards fill the same slots before creating new ones.
export function syncRoster(a: Actor, cards: Actor[]) {
  const b = limits(a)
  for (const c of cards) {
    const d = c.details
    if (!d.Tradition || !['Conjuration', 'Leadership'].includes(d.Source)) continue
    const key =
      d.Source === 'Conjuration' || magicJobs.includes(d.Form)
        ? 'Casting tradition'
        : 'Martial tradition'
    d[key] ??= d.Tradition
    delete d.Tradition
  }
  const counts = {
    Conjuration: b.conj,
    Leadership: b.cohort ? 1 + b.recruitment : 0,
    Faction: b.retainer ? 1 + b.detail : 0,
  }
  for (const [source, n] of Object.entries(counts)) {
    const group = cards.filter((c) => c.details.Source === source)
    const existing = group.filter((c) => !c.details.Roster)
    const generated = group.filter((c) => c.details.Roster)
    const occupied = new Set(
      group
        .map((c) => Number((source === 'Conjuration' && c.details.Slot) || c.details.Roster))
        .filter(Boolean),
    )
    let manual = existing.filter((c) => !(source === 'Conjuration' && c.details.Slot)).length
    for (const c of generated) {
      const slot = Number((source === 'Conjuration' && c.details.Slot) || c.details.Roster)
      if (slot > n) {
        if (!c.details.Parked) c.details.Parked = 'yes'
      } else if (c.details.Parked) delete c.details.Parked
    }
    for (let slot = 1; slot <= n; slot++) {
      if (occupied.has(slot)) continue
      if (manual > 0) {
        manual--
        continue
      }
      if (a.details['Grant: omit ' + source + ' ' + slot]) continue
      const c = newCard(source)
      c.details.Roster = String(slot)
      if (source === 'Conjuration') c.details.Slot = String(slot)
      cards.push(c)
    }
  }
  // Old compact cards have no budgets. Persist the IDs referenced by
  // local feat and talent purchases, including sphere drawback rewards.
  for (const c of cards) {
    if (!['Conjuration', 'Leadership', 'Faction'].includes(c.details.Source)) continue
    if (c.details.Source === 'Conjuration' && c.details.Card === 'Compact' && !c.skills.length)
      c.skills = actor.parse({}).skills
    for (const name of cardBudgets)
      if (!c.budgets.some((b) => b.name === name)) add(c, 'budgets', { name })
    const feats = c.budgets.find((b) => b.name === 'Feats')!
    for (const f of c.features) if (f.category === 'Feat' && !f.budget) f.budget = feats.id
  }
  // One possible recipient needs no routing. With multiple companions the
  // player assigns each paid purchase explicitly by its stable feature ID.
  const summons = cards.filter((c) => c.details.Source === 'Conjuration' && !c.details.Parked)
  // Bound Creature supplies either the first card or an extra slot. Keep the
  // same creature bound when the player buys more companions or reorders cards.
  const grant = boundCreatureGrant(a)
  const slot = grant === 'Conjuration' ? 1 : b.conj
  const bound =
    grant && b.conj
      ? (summons.find((c) => c.details.Bound) ??
        summons.find((c) => c.details.Slot === String(slot)) ??
        summons[slot - 1])
      : undefined
  for (const c of cards) {
    if (c !== bound) {
      if (c.details.Bound) delete c.details.Bound
      continue
    }
    c.details.Bound = 'yes'
    // Migrate previously timed summons without spending or refunding any SP.
    delete c.details.Summoned
    delete c.details.Defeated
    delete c.nums.Rounds
    delete c.nums.DayRounds
  }
  if (b.conj === 1 && summons.length === 1) {
    for (const f of picks(a, 'Conjuration')) {
      if (
        !/\((form|type)\)/.test(f.name) ||
        a.details['Grant: assign ' + f.id] ||
        cards.some((c) => c.features.some((t) => t.choices?.Purchase === f.id))
      )
        continue
      // A replacement purchase has a new ID. Repair a lost assignment on
      // this sole recipient without losing its direction or other choices.
      // Keep archived purchases intact so they can be reactivated separately.
      const card = summons[0]
      const slots = freeFormSlots(card)
      const previous = card.features.find((t) => {
        if (t.archived || t.category !== 'Companion talent' || t.name !== f.name) return false
        const id = t.choices?.Purchase
        return id ? !a.features.some((p) => p.id === id) : !slots.allowed.has(t.id)
      })
      if (previous && !archInvalid(card, f.name)) {
        previous.choices = { ...previous.choices, Purchase: f.id }
      } else addForm(card, f.name, f.id)
    }
  }
}
