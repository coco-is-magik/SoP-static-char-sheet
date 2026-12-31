import { sizes } from './presets.ts'
import { activeAlternates, racialGift } from './ancestry.ts'
import { innateCurse } from './innateCurse.ts'
import { racialUses } from './traits.ts'
import { hedgePools } from './hedgePowers.ts'
import { hedge, hedgeClass } from './hedge.ts'
import {
  type Actor,
  abilityMod,
  component,
  effectiveSize,
  signed,
  currency,
  sizeModifier,
} from './model.ts'
import { bonus, equipped, contributions, weaponModifiers } from './effects.ts'
import { gear, finesseKind, isWeapon } from './gear.ts'
import { bab, grantedSpheres, has, sphereLevel, activeSpecs, specialization } from './progression.ts'
import spheres from './spheresData.json' with { type: 'json' }
import { sphereActive, featureActive, guideFeat } from './progression.ts'
import { grip } from './hands.ts'
const actions = new Set<string>(Object.values(spheres).flatMap((s) => s.actions))
export const knownSpheres = (a: Actor) => [
  ...new Set([...grantedSpheres(a), ...a.spheres.filter((s) => sphereActive(a, s)).map((s) => s.name)]),
]
type HitPart = { source: string; value: number; type?: string; suppressed?: boolean }
const sumParts = (parts: HitPart[]) => parts.reduce((n, m) => (m.suppressed ? n : n + m.value), 0)
export function attacks(a: Actor) {
  const result: {
    name: string
    detail: string
    special: boolean
    itemId?: string
    toHit?: { total: number; parts: HitPart[] }
  }[] = []
  const curse = innateCurse(a)
  const common = [{ source: 'BAB', value: bab(a) }, sizeModifier(a, 'Armor class')]
  const shared = contributions(a).filter((m) => m.target === 'Attack' || m.target === 'Damage')
  const base = sumParts(common) + sumParts(shared.filter((m) => m.target === 'Attack'))
  const str = abilityMod(a, 'STR'),
    dex = abilityMod(a, 'DEX')
  const training = specialization(a, 'Finesse Training')
  const canFinesse =
    !!training ||
    has(a, 'Weapon Finesse') ||
    has(a, 'Finesse Fighting') ||
    a.optionalRules?.elephantInTheRoom
  const finesseWeapons = training
    ? (training.choices?.['Finesse Training'] ?? '')
        .toLowerCase()
        .split(/[,;]/)
        .map((n) => n.trim())
        .slice(0, [4, 12, 18].filter((n) => training.level >= n).length)
    : []
  for (const item of a.items) {
    if (!equipped(a, item) || !isWeapon(item)) continue
    const quality = gear(item),
      s = quality.stats,
      ranged = /ranged/i.test(s.Type) || (!s.Type && parseFloat(s.Range) > 0)
    const kind = finesseKind(item)
    const finesse = kind !== 'Neither' && canFinesse
    const damageMod = !ranged && finesse && finesseWeapons.includes(item.name.toLowerCase()) ? dex : str
    const useDex =
      ranged ||
      (finesse && s['Attack ability'] !== 'STR' && (dex > str || s['Attack ability'] === 'DEX'))
    const hands = grip(a, item).used
    const broken = curse?.active && curse.name === 'Wrecker' && hands > 0
    const mods = weaponModifiers(shared, item, quality.attack)
    const ability = useDex ? 'DEX' : 'STR'
    const override = a.scores[useDex ? 1 : 0].mod !== ''
    const parts: HitPart[] = [
      ...common,
      { source: ability + (override ? ' (override)' : ''), value: useDex ? dex : str },
    ]
    if (curse?.weaponPenalty) parts.push({ source: curse.name, value: curse.weaponPenalty })
    if (broken) parts.push({ source: 'Wrecker', value: -2 })
    const manual = Number(s['Attack modifiers'])
    if (manual) parts.push({ source: 'Attack modifiers (manual)', value: manual })
    for (const { target, source, type, value, suppressed } of mods)
      if (target === 'Attack' && value) parts.push({ source, type, value, suppressed })
    const hit = sumParts(parts)
    const damage = (effectiveSize(a) === 'Small' && s['Small damage']) || s.Damage
    const modifier =
      sumParts(mods.filter((m) => m.target === 'Damage')) +
      quality.damage -
      (broken ? 2 : 0) +
      (ranged && !/sling|javelin|dart|throw|shoanti bola/i.test(item.name)
        ? 0
        : hands === 2 && kind !== 'Finesse' && damageMod > 0
          ? Math.floor(damageMod * 1.5)
          : damageMod)
    result.push({
      itemId: item.id,
      toHit: { total: hit, parts },
      name: item.name,
      detail: [
        signed(hit),
        damage && damage + (modifier ? signed(modifier) : ''),
        broken ? '20/×2 · Broken (Wrecker)' : s.Critical,
        s.Range,
        s['Damage type'],
        hands + 'H',
        ability,
        !ranged && finesse && kind,
        quality.label,
      ]
        .filter(Boolean)
        .join(' · '),
      special: false,
    })
  }
  if (a.ancestry?.name === 'Kobold' && activeAlternates(a).includes('Dragonmaw')) {
    const useDex = canFinesse && dex > str
    const parts: HitPart[] = [...common, { source: useDex ? 'DEX' : 'STR', value: useDex ? dex : str }]
    for (const { target, source, type, value, suppressed } of shared)
      if (target === 'Attack' && value) parts.push({ source, type, value, suppressed })
    const hit = sumParts(parts)
    const trained = finesseWeapons.some((n) => ['bite', 'dragonmaw', 'dragonmaw bite'].includes(n))
    const damage = (trained ? dex : str) + bonus(a, 'Damage')
    const energy = racialUses(a).find((r) => r.trait === 'Dragonmaw')
    result.push({
      name: 'Bite',
      toHit: { total: hit, parts },
      special: false,
      detail: [
        signed(hit),
        '1d4' + (damage ? signed(damage) : ''),
        'Dragonmaw',
        energy && energy.detail + ' 1/day',
      ]
        .filter(Boolean)
        .join(' · '),
    })
  }
  if (curse?.mastery && ['Hunger', 'Wolfscarred Face'].includes(curse.name)) {
    const hunger = curse.name === 'Hunger'
    const step = hunger ? Number(curse.msb >= 10) : [5, 10, 15].filter((n) => n <= curse.msb).length - 1
    const dice = ['1', '1d2', '1d3', '1d4', '1d6', '1d8', '2d6', '3d6', '4d6', '6d6', '8d6']
    const die = dice[Math.max(0, sizes.indexOf(effectiveSize(a)) + step)]
    const secondary = hunger ? (has(a, 'Multiattack') ? 2 : 5) : 0
    const bite = base - secondary + (canFinesse && dex > str ? dex : str)
    const extra = (hunger && str > 0 ? Math.floor(str / 2) : str) + bonus(a, 'Damage')
    result.push({
      name: 'Bite',
      special: false,
      detail: [
        signed(bite),
        die + (extra ? signed(extra) : ''),
        curse.name,
        hunger ? 'Secondary · piercing' : 'Primary',
        hunger && curse.msb >= 5 && 'Grab smaller targets',
        hunger && curse.msb >= 15 && 'Blood drain 1d2 CON',
      ]
        .filter(Boolean)
        .join(' · '),
    })
  }
  if (knownSpheres(a).includes('Destruction')) {
    const cl = sphereLevel(a, 'Destruction')
    const incanter = specialization(a, 'Sphere Specialization')
    const intense =
      incanter?.choices?.['Sphere Specialization'] === 'Destruction' && incanter.level >= 3
        ? Math.floor(incanter.level / 2)
        : 0
    const breath = racialGift(a, 'Destruction')
    const damage = `${Math.max(1, Math.ceil(cl / 2))}d6${intense ? signed(intense) : ''}`
    result.push({
      name: 'Destructive Blast',
      detail:
        breath?.trait === 'Dragon’s Breath'
          ? `Sculpt Blast · ${breath.extraTalent ?? 'Choose energy'} · ${damage}`
          : `Melee touch ${signed(base + str)} / ranged touch ${signed(base + dex)} · ${damage} · ${25 + 5 * Math.floor(cl / 2)} ft`,
      special: false,
    })
  }
  for (const [sphere, name] of [
    ['Barrage', 'Barrage'],
    ['Berserker', 'Brutal Strike'],
    ['Sniper', 'Deadly Shot'],
  ])
    if (knownSpheres(a).includes(sphere))
      result.push({
        name,
        detail: sphere + ' sphere · ' + (sphere === 'Berserker' ? 'Melee' : 'Ranged'),
        special: true,
      })
  const strikes = []
  for (const f of a.features.filter((f) => featureActive(a, f))) {
    if (/\[strike\]|\(strike\)|\bStrike$/i.test(f.name) && f.category.includes('talent')) {
      strikes.push(f.name)
      result.push({
        name: f.name,
        detail:
          'Weapon attack + strike · ' + (a.spheres.find((s) => s.id === f.sphere)?.name || f.source),
        special: false,
      })
    } else if (
      actions.has(f.name) ||
      /special attack action/i.test(f.name) ||
      f.category === 'Special attack action'
    )
      result.push({ name: f.name, detail: f.notes || f.source, special: true })
    else if (f.category === 'Attack') result.push({ name: f.name, detail: f.notes, special: false })
  }
  if (has(a, 'Spell Attack'))
    result.push({
      name: 'Spell Attack',
      detail: strikes.join(', ') || 'Requires a strike talent',
      special: true,
    })
  return result
}
export function pools(a: Actor) {
  const result: { name: string; max: number; key: string }[] = []
  const cam = component(a, 'Concentration', 'CAM'),
    cha = abilityMod(a, 'CHA'),
    wis = abilityMod(a, 'WIS'),
    int = abilityMod(a, 'INT')
  for (const c of a.classes) {
    const l = c.level,
      half = Math.floor(l / 2)
    if (!l) continue
    const add = (name: string, max: number) =>
      result.push({ name, max: Math.max(0, max), key: 'Pool ' + c.id + ' ' + name })
    const spec = activeSpecs(c)
    if (spec.includes('Channel Energy')) add('Channel Energy', 3 + cam)
    if (spec.includes('Lay on Hands') && l >= 2) add('Lay on Hands', half + cam)
    if (spec.includes('Admixture Adept')) add('Admixture', Math.max(1, half))
    if (c.name === 'Conscript' && spec.length) {
      const pam = component(a, 'Talent save DC', 'PAM')
      const combined = (name: string) => l + (a.classes.find((row) => row.name === name)?.level ?? 0)
      if (spec.includes('Resolve')) add('Resolve', Math.ceil(l / 2))
      if (spec.includes('Vindictive Smite')) add('Vindictive Smite', Math.min(7, Math.ceil(l / 3)))
      if (spec.includes('Barbarian Training')) add('Rage', 2 + l + pam)
      if (l >= 2 && spec.includes('Inspiration'))
        add('Inspiration', Math.floor(combined('Investigator') / 2))
      if (l >= 2 && spec.includes('Martial Flexibility'))
        add('Martial Flexibility', 3 + Math.floor(combined('Brawler') / 2))
      if (l >= 3) {
        if (spec.includes('Ki Cultivator')) add('Ki', half + pam)
        const deeds = []
        if (spec.includes('Blackpowder Training')) deeds.push('Grit')
        if (spec.includes('Swashbuckler Training')) deeds.push('Panache')
        if (deeds.length) add(deeds.join(' / '), deeds.length * Math.max(1, pam))
      }
    }
    if (c.name === 'Sage') add('Ki', l + wis)
    if (c.name === 'Cleric') add('Channel Energy', 3 + cha)
    if (c.name === 'Paladin' && l >= 2) add('Lay on Hands', half + cha)
    if (c.name === 'Magus' && !hedge(a).full.includes('Combat'))
      add('Arcane Pool', Math.max(1, half) + int)
    if (c.name === 'Gunslinger') add('Grit', Math.max(1, wis))
    if (c.name === 'Swashbuckler') add('Panache', Math.max(1, cha))
    if (c.name === 'Bard') add('Bardic Performance', 4 + cha + 2 * (l - 1))
    if (c.name === 'Barbarian') add('Rage', 4 + abilityMod(a, 'CON') + 2 * (l - 1))
    if ((c.name === 'Monk' && l >= 4) || (c.name === 'Unchained Monk' && l >= 3)) add('Ki', half + wis)
  }
  if (guideFeat(a, 'Harrowed')) result.push({ name: 'Harrowed', key: 'Pool Harrowed', max: 1 })
  if (a.ancestry?.name === 'Dwarf' && activeAlternates(a).includes('Iron Within')) {
    const ki = result.find((p) => p.name === 'Ki')
    if (ki) ki.max++
    else result.push({ name: 'Ki', key: 'Pool Racial Ki', max: 1 })
  }
  return [...result, ...hedgePools(a, cam), ...racialUses(a)]
}
// Pay in whole copper, breaking larger denominations only when necessary.
export function payment(a: Actor, gp: number) {
  let due = Math.round(gp * 100)
  const amounts = currency.map((k) => a.nums[k] ?? 0)
  if (
    !Number.isSafeInteger(due) ||
    due < 0 ||
    Math.abs(gp * 100 - due) > 1e-7 ||
    amounts.some((n) => !Number.isSafeInteger(n) || n < 0)
  )
    return null
  const units = [1000, 100, 10, 1]
  for (let i = 0; i < 4; i++) {
    const n = Math.min(amounts[i], Math.floor(due / units[i]))
    amounts[i] -= n
    due -= n * units[i]
  }
  if (due) {
    const i = [2, 1, 0].find((n) => amounts[n] > 0) ?? -1
    if (i < 0) return null
    amounts[i]--
    let change = units[i] - due
    for (let j = i + 1; j < 4; j++) {
      amounts[j] += Math.floor(change / units[j])
      change %= units[j]
    }
  }
  return Object.fromEntries(currency.map((k, i) => [k, amounts[i]]))
}
