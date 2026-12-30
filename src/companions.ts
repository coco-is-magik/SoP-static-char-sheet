import { archetypeState } from './companionArchetypes.ts'
import { innateCurse } from './innateCurse.ts'
import { rewardSource } from './drawbacks.ts'
import { companionTitle } from './featCatalog.ts'
import { casterPicks, companionPicks, featReminders } from './companionPicks.ts'
import { bonded } from './bonded.ts'
import {
  animalSource,
  archetypes,
  archetypeTrades,
  magicJobs,
  limits,
  cohortKind,
  mindlessCohort,
  count,
  picks,
} from './roster.ts'
import { level, abilities, type Actor, stat, hitPoints, abilityScore, signed } from './model.ts'
import { type CardTraining, trainingActor } from './cardTraining.ts'
import { sphereLevel, drawbackPoints } from './progression.ts'
import { contributions, type Adjustment } from './effects.ts'
import spheres from './spheresData.json' with { type: 'json' }
import { npcJob, retainerJob, retainerLimits, retainerTable, role } from './retainers.ts'
import { resolveForms, formNotes, short, planarBenefits, formBody } from './companionForms.ts'
import { armors, shields, offense, featName, featChoice } from './companionCombat.ts'
import { preset, races, racialChoices, sizes } from './presets.ts'

export const sources = ['Conjuration', 'Leadership'] as const
export function template(c: Actor) {
  const source = sources.find((n) => n === c.details.Source)
  return source ? spheres[source] : undefined
}
export function enhancementSlots(hd: number) {
  return [5, 9, 13].filter((n) => hd >= n).map((n) => Math.min(6, 2 + 2 * Math.floor((hd - n) / 4)))
}
const modifiers = (scores: number[]) => scores.map((n) => Math.floor((n - 10) / 2))
const sizeBonus = [8, 4, 2, 1, 0, -1, -2, -4, -8]
const saves = ['Fortitude', 'Reflex', 'Will']
const practitioner: Record<string, string> = {
  Student: 'INT',
  Thief: 'INT',
  Warrior: 'CON',
  Woodsman: 'WIS',
}
function manual(c: Actor, scale: number, maximum: number) {
  const scores = abilities.map((_, i) => abilityScore(c, i))
  const mods = modifiers(scores)
  const effects = contributions(c)
  const bonus = (k: string) =>
    effects.filter((m) => m.target === k && !m.suppressed).reduce((s, m) => s + m.value, 0)
  const bab = c.nums.BAB || 0
  const hd = c.nums.HD || 0
  const ac = c.overrides['Armor class']
  return {
    scale,
    maximum,
    hd,
    bab,
    scores,
    hp:
      hitPoints(c).max +
      Number(!!c.features.find((f) => !f.archived && f.name === 'Toughness')) * Math.max(0, hd - 3),
    ac: ac == null ? stat(c, 'Armor class') : ac + bonus('Armor class'),
    saves: saves.map((n) => stat(c, n as 'Will') + (c.nums[n] || 0)),
    abilities: '',
    summary: '',
    speed: c.details.Speed || '',
    attack: c.details.Attack || '',
    temporary: hitPoints(c).temporary,
    melee: bab + mods[0] + bonus('Attack'),
    ranged: bab + mods[1] + bonus('Attack'),
    damage: bonus('Damage'),
  }
}

export function companionStats(a: Actor, c: Actor, cards: Actor[] = [c]) {
  const d = c.details,
    key = d.Form,
    source = d.Source
  const leadership = source === 'Leadership',
    faction = source === 'Faction',
    conj = source === 'Conjuration'
  const chosen = c.features.filter((f) => !f.archived && f.category === 'Feat')
  const extra = {
    archetypes: conj ? archetypeState(c) : undefined,
    featSlots: null as number | null,
    progression: '',
    training: undefined as CardTraining | undefined,
    companionOptions: [] as string[],
    casterFeats: [] as string[],
    inactiveFeats: [] as string[],
    drawbackFeats: [] as string[],
    extraWeapons: [] as string[],
    racialSummary: '',
    sizeSummary: '',
    inactiveForms: Object.create(null) as Record<string, string>,
    sizeNotes: Object.create(null) as Record<string, string>,
    inactiveFeatReasons: Object.create(null) as Record<string, string>,
    feats: chosen.map((f) => f.name),
    notes: [] as string[],
    battle: false,
    battleForms: 0,
    bonusForms: [] as Actor['features'],
    fighterLevel: 0,
    shieldBearer: false,
    regenerating: false,
    naturalCount: 0,
    natural: [] as string[],
    weapons: [] as string[],
    size: '',
    armor: '',
    shield: '',
    initiative: 0,
    touch: 0,
    flat: 0,
    cmb: 0,
    cmd: 0,
    temporary: 0,
    casting: undefined as { level: number; max: number } | undefined,
    melee: 0,
    ranged: 0,
    damage: 0,
    absent: [] as string[],
    squad: false,
  }
  if (!leadership && !conj && !faction) {
    if (['Mount', 'Familiar', 'Beastmastery', 'Pet'].includes(source)) {
      const p = bonded(a, c)
      if (p) return { ...extra, ...p }
    }
    const scale = key === 'Hippogriff' ? (animalSource(a, c)?.level ?? 0) : 0
    return { ...extra, ...manual(c, scale, 0) }
  }
  const b = limits(a)
  const cohort = leadership ? cohortKind(a, c) : ''
  const type = template(c)
  const job = faction ? retainerJob(key) : undefined
  const base =
    job ??
    (type && Object.hasOwn(type.bases, key) ? type.bases[key as keyof typeof type.bases] : undefined)
  const exotic = cohort === 'Exotic'
  const body = exotic ? formBody(c) : c
  const bodyName = body.details.Form
  const bodies = spheres.Conjuration.bases
  const creature =
    exotic && Object.hasOwn(bodies, bodyName) ? bodies[bodyName as keyof typeof bodies] : undefined
  const { forms, inactive, bonusForms } = resolveForms(a, c, cards)
  extra.inactiveForms = inactive
  const copies = (name: string) => forms.filter((f) => short(f) === name).length
  const arch = (n: string) => conj && archetypes(c).includes(n)
  const familiar = arch('Familiar') && !(copies('Empower Familiar') && d.Empower === 'yes')
  const mindless = arch('Mindless') || (leadership && mindlessCohort(a, c))
  const undead = cohort === 'Undead',
    construct = cohort === 'Construct'
  const mage = arch('Mage') || (leadership && magicJobs.includes(key))
  let scale = leadership ? b.dip : faction ? b.ranks : sphereLevel(a, 'Conjuration')
  if (copies('Boon Companion'))
    scale = Math.max(scale, Math.min(level(a), scale + 1 + Math.floor(level(a) / 5)))
  const table = type?.companion ?? []
  const index = Math.min(table.length - 1, Math.floor(familiar ? Math.max(1, scale / 2) : scale))
  const retain = retainerLimits(cards, b.jobs, b.detail, b.ranks)
  const penalty = faction && role(c, b.jobs).combatant ? retain.penalty : 0
  const maximum = faction ? Math.max(0, retain.max - penalty) : Number(table[index]?.[1]) || 0
  if (
    !base ||
    (exotic && !creature) ||
    !maximum ||
    scale < 1 ||
    cohort === 'Advanced' ||
    (faction && !b.jobs.some((j) => j.name === key))
  ) {
    const ref = faction ? npcJob(key)?.reference : undefined
    return { ...extra, ...manual(c, scale, maximum), notes: ref ? [ref] : [] }
  }
  const selected = leadership ? c.nums['Cohort HD'] : 0
  const hd = leadership
    ? Math.max(1, Math.min(maximum, Math.floor(selected || maximum)))
    : maximum + (Number(arch('Mindless')) + Number(arch('Unwilling [Apoc]'))) * Math.floor(scale / 4)
  // Leadership and Conjuration refer to ranks/CL for the ceiling, then
  // use the actual creature's HD for progression and feat slots.
  const row = table.find((r) => Number(r[1]) === hd) ?? table[index]
  const ret = retainerTable.find((r) => r[0] === hd)
  const bab = mage ? Math.floor(hd / 2) : job ? ret![job.bab] : hd
  const freeFeats = copies('Capable Companion')
  const chartFeats = Math.ceil(hd / 2)
  const guile = conj && archetypeTrades(c).guile
  const lost = arch('Martial Companion') || (guile && d.Exchange !== 'Attacks')
  const notes = extra.notes
  const featsFromRace = leadership && !construct && !exotic && d.Race === 'Human' ? 1 : 0
  const featSlots =
    (mindless
      ? 0
      : Math.max(0, chartFeats - (faction ? 2 : Number(exotic && d.TradeFeat === 'yes'))) +
        featsFromRace) + freeFeats
  // Preserve saved picks if HD or a bonus slot disappears. Reapply them
  // in the same order when the companion qualifies for the slots again.
  const qualified = conj ? companionPicks(a, c, forms, hd) : []
  const granted = casterPicks(a, c, qualified)
  const casterFeats = granted.map((f) => f.name)
  const used = new Set(granted.map((f) => companionTitle(f.name)))
  const inactiveFeats: string[] = []
  const magical = !!copies('Magical Companion') || arch('Mage')
  const dabbler = job?.talent === 'Dabbler Retainer' && d.Magic === 'Spheres'
  const drawbackFeats: string[] = []
  let paid = 0
  const slotted = chosen.filter((f) => {
    if (f.drawbackId && rewardSource(c, f)) drawbackFeats.push(f.id)
    else if (++paid > featSlots) {
      extra.inactiveFeatReasons[f.id] = 'No feat slot available at the current HD.'
      inactiveFeats.push(f.id)
      return false
    }
    return true
  })
  const canCast =
    mage || magical || dabbler || slotted.some((f) => featName(f) === 'Basic Magic Training')
  const local = slotted.filter((f) => {
    if (
      !canCast &&
      ['Advanced Magic Training', 'Extra Magic Talent', 'Extra Spell Points'].includes(featName(f))
    ) {
      extra.inactiveFeatReasons[f.id] = 'Requires casting or Basic Magic Training.'
      inactiveFeats.push(f.id)
      return false
    }
    const title = companionTitle(f.name)
    if (!title) return true
    if (!qualified.includes(title) || used.has(title)) {
      extra.inactiveFeatReasons[f.id] = used.has(title)
        ? 'Already granted to this companion.'
        : title === 'Variable Size (Companion)'
          ? 'Requires an active Altered Size on this Conjuration companion.'
          : 'Companion feat prerequisites are unmet.'
      inactiveFeats.push(f.id)
      return false
    }
    used.add(title)
    return true
  })
  const feats = [...local, ...granted]
  const companionOptions = qualified.filter((n) => !used.has(n))
  const has = (name: string) => feats.some((f) => featName(f) === name)

  const scores = [...(creature ?? base).scores]
  const mods: Adjustment[] = granted.flatMap((f) => f.modifiers)
  const grant = (target: string, value: number, type: Adjustment['type']) => {
    if (value) mods.push({ target, type, value })
  }
  const race =
    (leadership && !construct && !exotic) || faction
      ? races.find((r) => r.toLowerCase() === (d.Race || '').trim().toLowerCase())
      : undefined
  // An explicit card race replaces a saved ancestry from a full actor import.
  const savedAncestry = race ? undefined : c.ancestry
  const choices = race ? racialChoices(race) : []
  const ancestry =
    race && (!choices.length || choices.includes(d.Racial)) ? preset(race, d.Racial) : undefined

  if (faction && ['Driver', 'Expert'].includes(key) && abilities.includes(d.Specialty))
    scores[abilities.indexOf(d.Specialty)] = 15
  // A retainer profession already includes the human +2 on its highest
  // score. Remove it before applying a replacement race, before HD increases.
  const racial: string[] = []
  if (ancestry) {
    if (faction && race !== 'Human') {
      const highest = scores.indexOf(Math.max(...scores))
      if (scores[highest] > 10) {
        scores[highest] -= 2
        racial.push(abilities[highest] + ' −2 (replace human)')
      }
    }
    if (!faction || race !== 'Human') {
      mods.push(...ancestry.modifiers)
      for (const m of ancestry.modifiers)
        if (abilities.includes(m.target)) racial.push(m.target + ' ' + signed(m.value))
    }
  }
  const racialSummary =
    faction && (!d.Race || race === 'Human')
      ? 'Human · +2 included in profession scores'
      : ancestry
        ? [race, ...racial, ancestry.senses].filter(Boolean).join(' · ')
        : race && choices.length
          ? 'Choose a racial ability for ' + race
          : ''
  if (arch('Beast')) scores[3] = 2
  for (let i = 4; i <= hd; i += 4) {
    const k = abilities.indexOf(d['Increase ' + i])
    if (k >= 0 && !(construct && k === 2)) scores[k]++
  }
  if (leadership) {
    const used = new Set<string>()
    enhancementSlots(hd).forEach((n, i) => {
      const k = d['Enhancement ' + i]
      if (abilities.includes(k) && !used.has(k) && !(construct && k === 'CON'))
        grant(k, n, 'Enhancement')
      used.add(k)
    })
  }
  const gain = guile && d.Exchange === 'Both' ? d.GuileBonus : ''
  for (const [i, n] of ['Powerful', 'Quick', 'Fortified', 'Sage', 'Willful'].entries()) {
    if (
      (copies(n + ' Companion') || gain === n + ' Companion') &&
      !(i === 3 && (mindless || arch('Beast')))
    )
      scores[i] += 2 + Math.floor(hd / 2)
  }
  const skillful =
    !mindless && !arch('Beast') && (!!copies('Skillful Companion') || gain === 'Skillful Companion')
  if (skillful) scores[3] += 3
  if (magical) scores[5] += Math.max(1, Math.floor(hd / 2))
  const rage = copies('Raging Companion') && d.Rage === 'yes'
  if (rage) {
    grant('STR', 4, 'Morale')
    grant('CON', 4, 'Morale')
    grant('Will', 2, 'Morale')
    for (const n of ['Armor class', 'Touch', 'Flat-footed']) grant(n, -2, 'Untyped')
  }
  const battleForms = copies('Battle Creature')
  const battle = battleForms > 0
  const crafts = leadership && !!count(a, 'Leadership', 'Craftsmen')
  const mystic = leadership && !!count(a, 'Leadership', 'Mystic Craftsman')
  const equipmentBonus = Math.min(5, Math.floor(hd / 3))
  const exchange = (slot: string) =>
    has('Variable Armaments')
      ? Math.max(0, Math.min(equipmentBonus - 1, Math.floor(c.nums[slot] || 0)))
      : 0
  const enhance =
    conj && battle
      ? equipmentBonus - exchange('Weapon exchange')
      : crafts && mystic
        ? Math.min(2, Math.floor(scale / 7))
        : 0
  const extraWeapons = Array.from(
    { length: has('Armory') ? 1 + Math.floor(sphereLevel(a, 'Conjuration') / 4) : 0 },
    (_, i) => 'Armory ' + (i + 1),
  )
  const defaultArmor =
    key === 'Warrior'
      ? 'Scale mail'
      : ['Thief', 'Woodsman'].includes(key)
        ? 'Studded leather'
        : 'Leather'
  const armor = conj ? undefined : armors.find((i) => i.name === (d.Armor ?? defaultArmor))
  const shield =
    conj && !copies('Shield Bearer')
      ? undefined
      : shields.find((i) => i.name === (d.Shield ?? (copies('Shield Bearer') ? 'Buckler' : '')))
  const armorBonus = armor
    ? Number(armor.stats.AC) +
      (crafts && mystic ? enhance : 0) +
      Number(feats.some((f) => featName(f) === 'Armor Focus' && featChoice(f) === armor.name))
    : 0
  grant(
    'Armor class',
    Math.max(armorBonus, copies('Armored Companion') ? 2 + Math.floor((hd - 1) / 2) : 0),
    'Armor',
  )
  if (shield)
    grant(
      'Armor class',
      Number(shield.stats.AC) +
        Number(has('Shield Focus')) +
        (copies('Shield Bearer') ? equipmentBonus - exchange('Shield exchange') : 0),
      'Shield',
    )
  const nat =
    (creature ?? base).armor +
    (conj ? parseInt(table[index][5]) : 0) +
    Number(undead) +
    feats.filter((f) => featName(f) === 'Improved Natural Armor').length
  grant('Armor class', nat, 'Natural armor')
  const fixedAbility =
    leadership && mage ? (key === 'Acolyte' ? 'WIS' : key === 'Mage' ? 'INT' : 'CHA') : ''
  const greaterDabbler = job?.talent === 'Dabbler Retainer' && b.greaterDabbler && d.Greater === 'yes'
  if (greaterDabbler)
    notes.push('Greater dabbler · extra authorization for NPC gear to use more than half of slots or SP')
  if (job?.talent === 'Dabbler Retainer' && d.Magic === 'Spell slots')
    notes.push((greaterDabbler ? 'Druid' : 'Adept') + ' spell slots · level ' + hd)
  if (dabbler) notes.push('Two faction magic spheres')
  const basic = has('Basic Magic Training') && !mage && !magical && !dabbler
  const advanced = basic && has('Advanced Magic Training')
  const cl = greaterDabbler ? hd : basic && !advanced ? 1 : Math.floor(hd * (arch('Mage') ? 0.75 : 0.5))
  const trained = leadership ? Number(row[6]) : 0
  const talented = leadership
    ? picks(a, 'Leadership').filter((f) => f.name.startsWith('Talented (') && f.choices?.Cohort === c.id)
        .length
    : 0
  const extras = (kind: string) =>
    local.filter((f) => featName(f) === 'Extra ' + kind + ' Talent').length
  const initial = (leadership && mage) || dabbler ? 2 : basic ? 1 : 0
  const profile: CardTraining = {
    Feats: featSlots,
    bonusForms,
    inactiveFeatures: [...inactiveFeats, ...Object.keys(inactive)],
    hd,
    bab,
    cl: mage || magical || dabbler || advanced ? cl : 0,
    casting: mage || basic,
    martial: (leadership && !mage) || battleForms >= 2 || has('Martial Tradition'),
    practitioner: arch('Martial Companion')
      ? (['INT', 'WIS', 'CHA'].find((n) => n === (d.Practitioner || d['Practitioner ability'])) ?? '')
      : undefined,
    trade: faction || guile || !!copies('Trade Expertise'),
    ability: fixedAbility,
    initial,
    student: leadership && key === 'Student',
    Magic: initial + (leadership && mage ? trained : dabbler ? cl : 0) + extras('Magic'),
    Combat:
      talented +
      (leadership && !mage
        ? trained + (mindless ? chartFeats : 0)
        : arch('Martial Companion')
          ? Math.floor(hd / 2)
          : 0) +
      extras('Combat'),
    Skill: extras('Skill'),
  }
  const trainedCard = trainingActor(c, profile)
  // Calculate the card's effects, feat modifiers and equipment together so
  // typed bonuses compete. Neither the hero nor another card is modified.
  const effects = contributions({
    ...trainedCard,
    ancestry: savedAncestry,
    features: c.features.filter((f) =>
      f.category === 'Feat' ? feats.includes(f) : f.category !== 'Companion talent' || forms.includes(f),
    ),
    conditions: [
      ...c.conditions,
      {
        id: 'card',
        name: 'Companion',
        source: '',
        active: true,
        rounds: '',
        concentrating: false,
        extend: 0,
        notes: '',
        modifiers: mods,
      },
    ],
  })
  const bonus = (target: string) =>
    effects.filter((m) => m.target === target && !m.suppressed).reduce((n, m) => n + m.value, 0)
  const start =
    conj || construct || exotic || cohort === 'Planar'
      ? d.Size === 'Small'
        ? 3
        : 4
      : Math.max(0, sizes.indexOf(savedAncestry?.size || ancestry?.size || d.Size || 'Medium'))
  let size = start
  const suppressed = has('Variable Size') && d.SuppressSize === 'yes'
  const altered = forms.filter((f) => short(f) === 'Altered Size')
  const greater = forms.filter((f) => short(f) === 'Greater Altered Size')
  const sizeNotes = extra.sizeNotes
  if (suppressed) {
    for (const f of [...altered, ...greater])
      sizeNotes[f.id] =
        'Variable Size is suppressing this change. Uncheck Suppress Altered Size under Feats.'
  } else {
    // Each pick contributes one step. Apply the limits to the net change so
    // opposite directions cancel even if a bound is reached along the way.
    let delta = 0
    for (const f of altered) {
      if (f.choices?.Option === 'Increase') delta++
      else if (f.choices?.Option === 'Decrease') delta--
      else sizeNotes[f.id] = 'Choose Increase or Decrease to apply this pick.'
    }
    if (delta) size = Math.max(1, Math.min(6, start + delta))
    if (size !== start + delta) {
      for (const f of altered)
        if (f.choices?.Option === (delta > 0 ? 'Increase' : 'Decrease'))
          sizeNotes[f.id] =
            'Altered Size stops at ' + sizes[size] + '. Further changes require Greater Altered Size.'
    }
    for (const f of greater) {
      if (size === 1) size = 0
      else if (size === 6 || size === 7) size++
      else
        sizeNotes[f.id] =
          size === 0 || size === 8
            ? 'Already at ' + sizes[size] + '.'
            : 'Greater Altered Size requires Diminutive, Huge or Gargantuan. Currently ' +
              sizes[size] +
              '.'
    }
  }
  const swarm = !!copies('Swarm Companion')
  if (swarm) {
    size = Math.max(scale >= 15 ? 0 : scale >= 10 ? 1 : 2, Math.min(2, sizes.indexOf(d.Swarm || 'Tiny')))
    for (const f of [...altered, ...greater])
      sizeNotes[f.id] = 'Swarm Companion sets member size. Use the Swarm size selector.'
  }
  if (conj || construct || exotic) {
    scores[0] += 2 * (size - 4)
    scores[1] -= 2 * (size - 4)
  }
  size = Math.max(0, Math.min(8, size + bonus('Size')))
  const sizeSummary = altered.length
    ? sizes[start] + ' → ' + sizes[size] + (suppressed ? ' · suppressed' : '')
    : ''
  const sizeMod = sizeBonus[size]
  for (const [i, n] of abilities.entries()) {
    const s = c.scores[i]
    scores[i] =
      s.total !== ''
        ? s.total
        : Math.max(
            1,
            scores[i] +
              s.base -
              10 +
              s.misc +
              s.temp +
              s.enhance +
              (c.ancestry ? 0 : s.racial) +
              bonus(n),
          )
  }
  const absent = [...(mindless ? ['INT'] : []), ...(undead ? ['CON'] : [])]
  const m = modifiers(scores).map((v, i) => (c.scores[i].mod === '' ? v : Number(c.scores[i].mod)))
  const [str, dex, con, , wis, cha] = m
  if (conj) {
    profile.skills = {
      ranks: mindless ? 0 : hd * (Math.max(1, 2 + m[3]) + Number(skillful)),
      modifiers: m,
      size,
      camouflaged: !!copies('Camouflaged Companion'),
      crafting: !!copies('Crafting Creature'),
      skillful,
      classes: profile.trade
        ? []
        : [
            'Fly',
            'Knowledge (Planes)',
            'Stealth',
            ...(mage ? ['Knowledge (Arcana)', 'Spellcraft'] : ['Climb', 'Swim']),
          ],
    }
  }
  const fort = undead ? cha : con
  const die = mage ? 6 : base.die
  const average = Math.floor(hd * (faction ? Math.ceil((die + 1) / 2) : (die + 1) / 2))
  const hpBonus = hd * fort
  const hp = Math.max(
    hd,
    average + hpBonus + (has('Toughness') ? Math.max(3, hd) : 0) + bonus('Maximum HP'),
  )
  const hpMax = familiar && scale === 1 ? Math.max(1, Math.floor(hp / 2)) : hp
  const temporary = Math.max(
    0,
    ...effects.filter((m) => m.target === 'Temporary HP').map((m) => m.value),
  )
  if (leadership) {
    profile.cohort = {
      die,
      average,
      hpAbility: undead ? 'CHA' : 'CON',
      hpBonus,
      max: hpMax,
      temporary,
      practitioner: practitioner[key] ?? '',
      modifiers: m,
    }
  }
  const values = base.saves.map((s, i) => {
    const bad = Number(s === 'bad')
    const value = job
      ? ret![4 + bad]
      : row
        ? Number(row[(leadership ? 4 : 6) + bad])
        : bad
          ? Math.floor(hd / 3)
          : 2 + Math.floor(hd / 2)
    return value + [fort, dex, wis][i] + bonus(saves[i])
  })
  const cap = Math.min(
    ...[armor, shield].map((i) =>
      i?.stats['Max DEX'] && Number.isFinite(Number(i.stats['Max DEX']))
        ? Number(i.stats['Max DEX'])
        : Infinity,
    ),
  )
  const agility = Math.min(dex, cap)
  const ac = 10 + sizeMod + agility + bonus('Armor class')
  const touch = 10 + sizeMod + agility + bonus('Touch')
  const flat = 10 + sizeMod + Math.min(0, dex) + bonus('Flat-footed')
  const ab = copies('Aberrant Companion')
  const maneuver = ab ? 1 + Math.floor(hd / (ab > 1 ? 3 : 5)) : 0
  const cmb = bab + (size <= 2 ? dex : str) - sizeMod + bonus('CMB') + maneuver
  const cmd = 10 + bab + str + dex - sizeMod + bonus('CMD') + maneuver
  const squad = leadership && b.squad && d.Squad === 'yes'
  const multi = conj && !lost && !arch('Warrior') && hd >= 7
  const curse = innateCurse(trainedCard)
  if (curse?.active) notes.push('Innate Curse · ' + curse.name + ' · ' + curse.hindrance)
  const combat = offense({
    curse,
    c,
    body,
    extraWeapons,
    exotic,
    forms,
    feats,
    hd,
    bab,
    str,
    dex,
    size: size - 4,
    sizeMod,
    multi,
    attack: bonus('Attack'),
    damage: bonus('Damage'),
    battle,
    enhance,
    masterwork: crafts,
    squad,
    dip: b.dip,
    level: level(a),
  })
  const caster =
    m[
      abilities.indexOf(
        fixedAbility ||
          ((mage || !magical) && ['INT', 'WIS', 'CHA', 'CON'].includes(d['Casting ability'])
            ? d['Casting ability']
            : 'CHA'),
      )
    ]
  const traditionPoints = profile.casting && (!basic || advanced) ? drawbackPoints(trainedCard) : 0
  const pool = dabbler
    ? Math.floor(hd / 2)
    : basic
      ? advanced
        ? Math.max(1, caster)
        : 1
      : (mage ? hd : 0) + caster
  const casting =
    mage || magical || dabbler || basic
      ? {
          level: cl,
          max: Math.max(
            0,
            pool +
              traditionPoints +
              2 * local.filter((f) => f.name === 'Extra Spell Points').length +
              bonus('Spell points'),
          ),
        }
      : undefined
  const adjustment = hd >= 5 && conj && !lost
  if (conj) {
    if (d.Bound) notes.push('Bound creature · no summon cost')
    if (arch('Martial Companion'))
      notes.push(
        'Proficient · ' +
          Math.floor(hd / 2) +
          ' combat talents' +
          (profile.practitioner
            ? ' · practitioner ' + profile.practitioner
            : ' · choose INT, WIS or CHA'),
      )
    if (!lost && hd >= 2) notes.push(hd >= 11 ? 'Improved evasion' : 'Evasion')
    if (adjustment) notes.push('Devotion · +4 morale Will vs charm and enchantment')
    if (multi)
      notes.push(combat.naturalCount >= 3 ? 'Multiattack' : 'Multiattack · one extra attack at −5')
    if (mindless) notes.push('Mindless · immune to mind-affecting')
    if (battleForms >= 2)
      notes.push(
        (d['Martial tradition']
          ? 'Martial tradition · ' + d['Martial tradition']
          : 'Martial weapon proficiency') +
          ' · fighter level ' +
          hd +
          ' for feat prerequisites',
      )
    if (battle)
      notes.push(
        'Battle Creature ' +
          battleForms +
          '/2' +
          (bonusForms.length ? ' · ' + bonusForms[0].source + ' bonus' : '') +
          ' · simple weapon proficiency · masterwork weapons' +
          (enhance ? ' ' + signed(enhance) : ''),
      )
    if (copies('Shield Bearer')) notes.push('Shield Proficiency · masterwork shield')

    if ((arch('Mage') && archetypeTrades(c).implement) || copies('Implement Bearer'))
      notes.push(
        'Implement ' +
          (forms.find((f) => short(f) === 'Implement Bearer')?.choices?.Option ||
            d.ImplementSphere ||
            '') +
          ' +' +
          Math.max(1, equipmentBonus),
      )
    if (guile) notes.push('Trade Expertise')
  }
  if (conj || exotic) {
    if (bodyName === 'Vermin') notes.push('+6 CMD vs trip')
    if (['Orb', 'Ooze'].includes(bodyName) && !forms.some((f) => f.choices?.Option === 'Two legs'))
      notes.push('Immune to trip without legs')
    if (copies('Mystical Companion'))
      notes.push(
        'Ki pool ' + Math.max(1, Math.floor(hd / 2) + wis) + ' · magic strikes while ki remains',
      )
    notes.push(...featReminders(feats.map(featName), hd, con))
    const manifested = has('Manifestation') && d.Manifest === 'yes'
    notes.push(...formNotes(forms, hd, con, manifested))
  }
  if (leadership) {
    if (cohort === 'Planar') notes.push(planarBenefits(d.Plane, hd, [d.Benefit, d.Second]))
    if (exotic) notes.push(bodyName + ' · ' + (d.Subtype || 'Strange Bedfellows'))
    if (crafts) notes.push('Masterwork starting equipment')
    if (mystic) notes.push('Starting weapons count as magic vs DR')
    if (undead) notes.push('Undead · DR 5/' + (d.DR || 'bludgeoning'))
    if (construct) notes.push('Construct · destroyed at 0 HP')
    if (key === 'Student') notes.push('Alchemy sphere')
    if (key === 'Warrior') notes.push('Athlete · +' + Math.floor(hd / 2) + ' on Constitution checks')
    if (squad && count(a, 'Leadership', 'Healers'))
      notes.push('Self-heal ' + Math.max(1, Math.floor(hd / 2)) + 'd6')
    if (squad && count(a, 'Leadership', 'Messengers')) notes.push('Up to two messengers')
  }
  if (squad || copies('Troop Companion'))
    notes.push(
      'Troop · no flanking, single-target effects, trip, grapple or bull rush · +50% area damage',
    )
  if (squad) notes.push('Healing · single ×¼ (min 1), multiple ×½, area ×1½')
  if (faction)
    notes.push(
      Math.min(2, chartFeats) + ' skill feat(s) included in profession · normal choices from 5 HD',
    )
  for (const f of feats)
    if (/^Improved (Iron Will|Great Fortitude|Lightning Reflexes)$/.test(f.name))
      notes.push(f.name + ' · reroll once/day')
  if (has('Combat Reflexes')) notes.push(1 + Math.max(0, dex) + ' attacks of opportunity per round')
  const speed = companionSpeed(
    body,
    creature?.speed || (conj ? base.speed : (ancestry?.speed || savedAncestry?.speed || 30) + ' ft.'),
    hd,
    forms.map(short),
    bonus,
    arch('Aquatic'),
    armor?.stats.Type ?? '',
    curse,
  )
  const training = [
    profile.Magic ? profile.Magic + ' magic talents' : '',
    casting ? 'CL ' + casting.level : '',
    profile.Combat ? profile.Combat + ' combat talents' : '',
    profile.Skill ? profile.Skill + ' skill talents' : '',
  ]
    .filter(Boolean)
    .join(' · ')
  const progression = [hd + 'd' + die, training].filter(Boolean).join(' · ')
  const summary = [
    hd + 'd' + die,
    'BAB ' + signed(bab),
    'saves ' + values.join(' / '),
    featSlots + ' feats',
    training,
    scores.map((v, i) => (absent.includes(abilities[i]) ? '—' : v)).join(' / '),
  ]
    .filter(Boolean)
    .join(' · ')
  return {
    ...extra,
    ...combat,
    progression,
    training: profile,
    feats: local.map((f) => f.name),
    casterFeats,
    companionOptions,
    inactiveFeats,
    drawbackFeats,
    extraWeapons,
    racialSummary,
    sizeSummary,
    regenerating: !!copies('Regenerating Companion') && d.Suppressed !== 'yes',
    battle,
    battleForms,
    bonusForms,
    fighterLevel: battleForms >= 2 ? hd : 0,
    shieldBearer: !!copies('Shield Bearer'),
    bab,
    casting,
    saves: values,
    scores,
    abilities: notes.join(' · '),
    hp: hpMax,
    hd,
    maximum,
    ac,
    scale,
    summary,
    speed,
    featSlots,
    notes,
    absent,
    armor: armor?.name || '',
    shield: shield?.name || '',
    size: sizes[size],
    touch,
    flat,
    cmb,
    cmd,
    temporary,
    initiative: dex + bonus('Initiative'),
    squad,
    damage: bonus('Damage'),
  }
}

function companionSpeed(
  c: Actor,
  base: string,
  hd: number,
  names: string[],
  bonus: (target: string) => number,
  aquatic: boolean,
  armor: string,
  curse: ReturnType<typeof innateCurse>,
) {
  const half = Math.floor(hd / 2),
    has = (n: string) => names.includes(n)
  const speeds: Record<string, number> = { Speed: parseInt(base) || 0 }
  if (aquatic) {
    speeds.Speed -= 20
    speeds.Swim = 20
  }
  if (curse?.active && curse.name === 'Lame') speeds.Speed -= speeds.Speed >= 30 ? 10 : 5
  if (curse?.active && curse.name === 'Deep One') speeds.Speed -= 5
  if (has('Animal Creature')) speeds.Speed += 20 + 10 * half
  if (c.details.Form === 'Avian') speeds.Fly = 15
  if (c.details.Form === 'Vermin') speeds.Climb = 20
  if (has('Water Being')) speeds.Swim = 30 + half * 10 + Number(aquatic) * 10
  if (has('Climbing Companion')) speeds.Climb = speeds.Climb ? 30 : 20
  if (has('Avian Creature')) speeds.Fly = 30 + half * 10
  if (has('Earth Creature')) speeds.Burrow = 15 + half * 5
  for (const n of ['Speed', 'Fly', 'Burrow', 'Climb', 'Swim']) speeds[n] = (speeds[n] || 0) + bonus(n)
  if (curse?.mastery && curse.name === 'Deep One')
    speeds.Swim = speeds.Swim ? speeds.Swim + 10 : speeds.Speed
  const ignoreArmor = curse?.mastery && curse.name === 'Lame' && curse.msb >= 10
  if (!ignoreArmor && /heavy|medium/i.test(armor) && c.details.Race !== 'Dwarf')
    speeds.Speed = Math.floor(Math.ceil(((speeds.Speed / 5) * 2) / 3) * 5)
  const parts = Object.entries(speeds)
    .filter(([, v]) => v > 0)
    .map(([n, v]) => (n === 'Speed' ? '' : n + ' ') + v + ' ft')
  if (c.details.Form === 'Orb') parts.push('Hover 30 ft')
  return parts.join(' · ')
}
