import type { Actor } from './model.ts'
import { signed } from './model.ts'
import catalog from './equipment.json' with { type: 'json' }
import { natural, baseAttacks, short, type Feature } from './companionForms.ts'
import { magicJobs, archetypeTrades } from './roster.ts'
export const gearOptions = (category: string) => catalog.filter((i) => i.category === category)
export const weapons = gearOptions('Weapon')
export const armors = gearOptions('Armor')
export const shields = gearOptions('Shield')
export const companionFeats = [
  'Iron Will',
  'Great Fortitude',
  'Lightning Reflexes',
  'Toughness',
  'Dodge',
  'Improved Initiative',
  'Weapon Finesse',
  'Weapon Focus',
  'Improved Natural Armor',
  'Improved Natural Attack',
  'Multiattack',
  'Power Attack',
  'Combat Reflexes',
  'Shield Focus',
  'Armor Focus',
  'Shield Proficiency',
  'Tower Shield Proficiency',
  'Spell Attack',
  'Improved Iron Will',
  'Improved Great Fortitude',
  'Improved Lightning Reflexes',
  'Run',
  'Endurance',
  'Skill Focus',
]
export const featTargets = ['Weapon Focus', 'Improved Natural Attack', 'Armor Focus']
export function featName(f: Feature) {
  return f.name.split(' (')[0].trim()
}
export function featChoice(f: Feature) {
  return (
    f.choices?.Target ||
    (featTargets.includes(featName(f)) ? f.name.match(/\(([^)]+)\)/)?.[1] : '') ||
    ''
  )
}
export const damage = (dice: string, mod: number) => dice + (mod ? signed(mod) : '')
export function resize(dice: string, steps: number) {
  const diceSteps = [
    '1',
    '1d2',
    '1d3',
    '1d4',
    '1d6',
    '1d8',
    '2d6',
    '3d6',
    '4d6',
    '6d6',
    '8d6',
    '12d6',
    '16d6',
  ]
  const other = [
    '1',
    '1d2',
    '1d3',
    '1d4',
    '1d6',
    '1d8',
    '1d10',
    '2d8',
    '3d8',
    '4d8',
    '6d8',
    '8d8',
    '12d8',
  ]
  const table = /^(1d10|[2-9]d8)$/.test(dice) ? other : diceSteps
  const i = table.indexOf(dice)
  return i < 0 ? dice : table[Math.min(table.length - 1, Math.max(0, i + steps))]
}
export function squadAttack(key: string, ranks: number, level: number) {
  const step = Math.floor(ranks / 5)
  const dice = 1 + Math.floor(ranks / 3)
  const die = key === 'Warrior' ? 10 : key === 'Thief' ? 8 : magicJobs.includes(key) ? 4 : 6
  const extra =
    key === 'Warrior'
      ? 'Batter · battered until end of troop’s next turn'
      : key === 'Thief'
        ? 'Low Blow · Reflex or staggered through next turn'
        : key === 'Student' || key === 'Woodsman'
          ? (key === 'Student' ? 'Bomb · acid or fire' : 'Volley · piercing') +
            ' ' +
            (1 + Math.floor(level / 3)) +
            'd6 · ' +
            (10 + 5 * step) +
            ' ft radius · range ' +
            (key === 'Student' ? 30 + 5 * step : 100) +
            ' ft · Reflex half'
          : 'Channel with Spell Attack · Healing with cure · Spell Bombardment with destructive blast'
  return (
    'Troop ' +
    dice +
    'd' +
    die +
    (ranks >= 5 ? ' magic' : '') +
    ' · standard action, no attack roll · ' +
    extra
  )
}
type Combat = {
  c: Actor
  body: Actor
  extraWeapons: string[]
  exotic: boolean
  forms: Feature[]
  feats: Feature[]
  hd: number
  bab: number
  str: number
  dex: number
  size: number
  sizeMod: number
  multi: boolean
  curse?: { active: boolean; name: string; weaponPenalty: number }
  attack: number
  damage: number
  battle: boolean
  enhance: number
  masterwork: boolean
  squad: boolean
  dip: number
  level: number
}
// A simple masterwork weapon makes the exchange immediately playable.
// Undefined is the initial state. An explicit "None" must stay empty.
export function primaryWeapon(c: Actor) {
  if (c.details.Weapon !== undefined) return c.details.Weapon
  if (c.details.Source !== 'Conjuration') return 'Dagger'
  return archetypeTrades(c).battle ? 'Dagger' : ''
}
export function offense(x: Combat) {
  const {
    c,
    forms,
    feats,
    hd,
    bab,
    str,
    dex,
    size,
    sizeMod,
    multi,
    attack,
    battle,
    enhance,
    masterwork,
  } = x
  const conj = c.details.Source === 'Conjuration'
  const has = (n: string) => feats.some((f) => featName(f) === n)
  const focused = (n: string, t: string) =>
    feats.some(
      (f) =>
        featName(f) === n &&
        featChoice(f).toLowerCase().replace(/s$/, '') === t.toLowerCase().replace(/s$/, ''),
    )
  const naturalNames =
    conj || x.exotic
      ? [
          ...baseAttacks(x.body),
          ...forms
            .filter((f) => short(f) === 'Bestial')
            .map((f) => f.choices?.Option || '')
            .filter((n) => Object.hasOwn(natural, n)),
        ]
      : []
  if (forms.some((f) => short(f) === 'Thorned Companion')) naturalNames.push('Spikes')
  const names = naturalNames.flatMap((n) => (natural[n]?.pair ? [n, n] : [n]))
  const base = bab + sizeMod + attack
  const melee = base + str,
    ranged = base + dex
  const special = forms.find((f) => short(f) === 'Elemental Creature')?.choices?.Option
  const extra = special
    ? ' + ' +
      ['1d3', '1d4', '1d6', '1d8', '1d10', '1d12'][Math.min(5, Math.floor(hd / 5))] +
      ' ' +
      special
    : ''
  const power =
    has('Power Attack') && c.details.Power === 'yes' && bab >= 1 && str >= 1
      ? 1 + Math.floor(bab / 4)
      : 0
  const useDex = has('Weapon Finesse') && dex > str
  const lines: string[] = []
  const weaponNames =
    conj && !battle
      ? []
      : [
          ...new Set(
            [primaryWeapon(c), c.details.Secondary, ...x.extraWeapons.map((n) => c.details[n])].filter(
              Boolean,
            ),
          ),
        ]
  const traits = forms.map(short)
  if (x.squad) lines.push(squadAttack(c.details.Form, x.dip, x.level))
  else if (traits.includes('Troop Companion') || traits.includes('Swarm Companion')) {
    const troop = traits.includes('Troop Companion')
    lines.push(
      (troop ? 'Troop ' : 'Swarm ') +
        damage(1 + Math.floor(hd / 3) + 'd6', x.damage + (troop ? enhance : 0)) +
        (names.length ? extra : ''),
    )
  } else {
    for (const name of new Set(names)) {
      const secondary = (!!natural[name]?.secondary || name === 'Spikes') && names.length > 1
      const die = name === 'Bite' && x.body.details.Form === 'Avian' ? 4 : (natural[name]?.die ?? 6)
      const times = names.filter((n) => n === name).length
      const bonus =
        base +
        (useDex ? dex : str) +
        Number(focused('Weapon Focus', name)) -
        (secondary ? (has('Multiattack') || (multi && names.length >= 3) ? 2 : 5) : 0) -
        power
      const scale = secondary ? 0.5 : names.length === 1 ? 1.5 : 1
      const dmg = (str > 0 ? Math.floor(str * scale) : str) + x.damage + power * scale * 2
      const roll = damage(
        resize('1d' + die, size + Number(focused('Improved Natural Attack', name))),
        dmg,
      )
      const repeat =
        multi &&
        names.length < 3 &&
        name === (names.includes(c.details.Repeat) ? c.details.Repeat : names[0])
      lines.push(
        (times > 1 ? times + ' ' : '') +
          name.toLowerCase() +
          ' ' +
          signed(bonus) +
          (repeat ? '/' + signed(bonus - 5) : '') +
          ' (' +
          roll +
          extra +
          ')' +
          (name === 'Talons' ? ' airborne' : ''),
      )
    }
    if (traits.filter((n) => n === 'Thorned Companion').length > 1)
      lines.push(
        'Thrown spines ' +
          signed(ranged) +
          ' (' +
          damage(resize('1d6', size), str + x.damage) +
          ' · 20 ft)',
      )
    for (const name of weaponNames) {
      const w = weapons.find((i) => i.name === name)
      if (!w) continue
      const type = w.stats.Type || ''
      const range = type.startsWith('Ranged')
      const two = type.startsWith('Two-Handed')
      const finesse = useDex && (/Light|Unarmed/.test(type) || /Rapier|Whip|Spiked chain/i.test(name))
      const broken = x.curse?.active && x.curse.name === 'Wrecker'
      const plus = enhance + Number(!enhance && (masterwork || battle))
      const roll =
        base +
        (range || finesse ? dex : str) +
        plus +
        (x.curse?.weaponPenalty ?? 0) -
        (broken ? 2 : 0) +
        Number(focused('Weapon Focus', name)) -
        (range ? 0 : power)
      const seq = Array.from({ length: Math.max(1, Math.min(4, Math.ceil(bab / 5))) }, (_, i) =>
        signed(roll - 5 * i),
      ).join('/')
      const strBonus = !range
        ? two && str > 0
          ? Math.floor(str * 1.5)
          : str
        : /crossbow|blowgun/i.test(name)
          ? 0
          : /bow/i.test(name)
            ? Math.min(0, str)
            : str
      const dice = (size === -1 && w.stats['Small damage']) || resize(w.stats.Damage || '—', size)
      lines.push(
        name +
          ' ' +
          seq +
          ' (' +
          damage(
            dice,
            strBonus + enhance + x.damage - (broken ? 2 : 0) + (range ? 0 : power * (two ? 3 : 2)),
          ) +
          ' · ' +
          (broken ? '20/×2 · Broken (Wrecker)' : w.stats.Critical) +
          (range ? ' · ' + w.stats.Range : '') +
          ')',
      )
    }
  }
  return {
    melee,
    ranged,
    attack: lines.join(' · '),
    naturalCount: names.length,
    natural: [...new Set(names)],
    weapons: weaponNames,
  }
}
