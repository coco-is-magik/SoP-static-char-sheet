import type { Actor } from './model.ts'
import type { Lighten } from './lighten.ts'
import { sizes } from './presets.ts'
import catalog from './equipment.json' with { type: 'json' }
const listed = new Set(catalog.map((i) => i.name.toLowerCase()))
type Item = Actor['items'][number]
export type Gear = Pick<Item, 'name' | 'weight' | 'value'> & Partial<Item>
const materials = [
  'Darkwood',
  'Mithral',
  'Darkleaf cloth',
  'Adamantine',
  'Dragonhide',
  'Cold iron',
  'Alchemical silver',
  'Custom',
]
const agile = /\b(elven curve blade|curve blade,? elven|rapier|spiked chain|chain,? spiked|whip)\b/i
export function isWeapon(item: Item) {
  return item.category === 'Weapon' || item.slot === 'Weapon' || item.stats.Blade === 'Klar'
}
export function naturalWeapon(item: Gear) {
  return (
    /\b(natural|unarmed)\b/i.test(item.stats?.Type ?? '') ||
    /^(unarmed strike|strike, unarmed|bite|claws?|gore|slam|talons?|sting|tail slap|tentacle|hoof|hooves|pincers?|wings?|tentacles)\b/i.test(
      item.name,
    )
  )
}
export function finesseKind(item: Gear) {
  const s = item.stats ?? {}
  if (['Finesse', 'Agile', 'Neither'].includes(s.Finesse)) return s.Finesse
  if (
    naturalWeapon(item) ||
    (/\b(light|finesse)\b/i.test(s.Type) && !/ranged/i.test(s.Type)) ||
    /^gauntlet$/i.test(item.name)
  )
    return 'Finesse'
  return agile.test(item.name) || /\bagile\b/i.test(s.Type) ? 'Agile' : 'Neither'
}
export function isBackpack(item: Gear) {
  return /^(masterwork )?backpack(, masterwork)?( \(empty\))?$/i.test(item.name.trim())
}
export function gearCategory(item: Gear) {
  return ['Weapon', 'Shield', 'Armor', 'Ammunition'].includes(item.category ?? '')
    ? item.category
    : item.slot || item.stats?.Slot || item.category
}
// Core table 6–9, footnote 1. Ordinary goods are not resized.
function markedGoods(name: string) {
  const n = name
    .trim()
    .replaceAll('’', "'")
    .replace(/ \((empty|per day)\)$/i, '')
  return (
    /^(bedroll|blanket, winter|winter blanket|pouch, belt|belt pouch|sack|rations, trail|trail rations|tent|waterskin|climber's kit|disguise kit|musical instrument, (common|masterwork)|cleric's vestments)$/i.test(
      n,
    ) ||
    /^(artisan's|cold-weather|courtier's|entertainer's|explorer's|monk's|noble's|peasant's|royal|scholar's|traveler's) outfit$/i.test(
      n,
    )
  )
}
export function gear(item: Gear, wearer = 'Medium', lighten?: Lighten['mode']) {
  const stats = { ...item.stats }
  const backpack = isBackpack(item)
  const category = gearCategory(item)
  const ammo = category === 'Ammunition' || /^Darts, blowgun/i.test(item.name)
  const weapon = category === 'Weapon' && !ammo,
    armor = category === 'Armor',
    shield = category === 'Shield'
  const defense = armor || shield
  const tier = /heavy/i.test(stats.Type)
    ? 3
    : /medium/i.test(stats.Type)
      ? 2
      : /light/i.test(stats.Type)
        ? 1
        : 0
  const count = Number(item.name.match(/\((\d{1,5})\)$/)?.[1]) || 1
  const double =
    /double|two-bladed|urgrosh|dire flail|flail, dire|hooked hammer|hammer, gnome hooked|quarterstaff/i.test(
      item.name + ' ' + stats.Type,
    )
  const fee = ammo ? 6 * count : weapon ? (double ? 600 : 300) : defense ? 150 : 0
  const known = listed.has(item.name.toLowerCase()) || /^(chain coat|hide shirt)$/i.test(item.name)
  const wood = /wooden|tower|bow|spear|club|javelin|arrow|bolt|blowgun|lance|sling staff/i.test(
    item.name,
  )
  const hide = /^(padded|leather|studded leather|hide|hide shirt)$/i.test(item.name)
  const metal = !known || !(hide || wood || /^(whip|net|sap)$/i.test(item.name))
  const metalHead = metal || ammo || /spear|javelin|lance/i.test(item.name)
  const options = materials.filter((m) => {
    if (backpack) return m === 'Custom'
    switch (m) {
      case 'Darkwood':
        return !known || wood
      case 'Darkleaf cloth':
        return (
          !shield &&
          !weapon &&
          !ammo &&
          (!armor || tier === 1 || tier === 2) &&
          (!known || hide || /outfit|clothing/i.test(item.name))
        )
      case 'Adamantine':
        return metalHead && (weapon || ammo || (armor && tier > 0))
      case 'Mithral':
        return metal && (!armor || tier > 0)
      case 'Dragonhide':
        return (
          defense &&
          (!known ||
            /^(hide|banded mail|half-plate|breastplate|full plate|shield, (light|heavy).*)$/i.test(
              item.name,
            ))
        )
      case 'Cold iron':
      case 'Alchemical silver':
        return (weapon || ammo) && metalHead
      default:
        return true
    }
  })
  const material = options.includes(stats.Material) ? stats.Material : ''
  const included = ['Adamantine', 'Darkwood', 'Dragonhide', 'Mithral', 'Darkleaf cloth'].includes(
    material,
  )
  const namedPack = backpack && /masterwork/i.test(item.name)
  const masterwork = included || (stats.Masterwork == null ? namedPack : stats.Masterwork === 'yes')
  let weight = item.weight,
    value = item.value + (masterwork ? fee : 0),
    damage = 0,
    dr = 0
  let reduction = masterwork ? 1 : 0
  if (backpack && !material) {
    if (masterwork) {
      value = 50
      weight = 4
    }
  }
  switch (material) {
    case 'Darkwood':
      weight /= 2
      value += item.weight * 10
      if (shield) reduction = 2
      break
    case 'Darkleaf cloth':
    case 'Mithral': {
      const cloth = material === 'Darkleaf cloth'
      weight /= 2
      value =
        item.value +
        (cloth
          ? armor
            ? tier * 750
            : /outfit|clothing/i.test(item.name)
              ? 500
              : item.weight * 375
          : armor
            ? [0, 1000, 4000, 9000][tier]
            : shield
              ? 1000
              : item.weight * 500)
      reduction = 3
      if (armor && !cloth)
        stats.Type = stats.Type.replace(/medium|heavy/i, (m) =>
          m.toLowerCase() === 'heavy' ? 'Medium' : 'Light',
        )
      if (defense) {
        const dex = parseFloat(stats['Max DEX']),
          failure = parseFloat(stats['Spell failure'])
        if (Number.isFinite(dex)) stats['Max DEX'] = String(dex + 2)
        if (Number.isFinite(failure))
          stats['Spell failure'] = Math.max(cloth ? 5 : 0, failure - 10) + '%'
      }
      break
    }
    case 'Adamantine':
      value = item.value + (armor ? tier * 5000 : ammo ? count * 60 : 3000)
      if (armor) dr = tier
      break
    case 'Dragonhide':
      value *= 2
      break
    case 'Cold iron':
      value += item.value
      break
    case 'Alchemical silver':
      value += ammo
        ? 2 * count
        : /light|finesse/i.test(stats.Type)
          ? 20
          : double || /two.hand/i.test(stats.Type)
            ? 180
            : 90
      if (/\b(P|S|piercing|slashing)\b/i.test(stats['Damage type'])) damage = -1
      break
  }
  const fitKey = backpack ? 'Pack size' : 'Made for'
  const fit = sizes.includes(stats[fitKey]) ? stats[fitKey] : wearer
  const fittedGoods = backpack || markedGoods(item.name)
  const fitOptions = defense
    ? sizes
    : weapon || ammo
      ? ['Small', 'Medium', 'Large']
      : fittedGoods
        ? ['Small', 'Medium']
        : []
  const factor = defense
    ? ([0.1, 0.1, 0.1, 0.5, 1, 2, 5, 8, 12][sizes.indexOf(fit)] ?? 1)
    : weapon || ammo
      ? fit === 'Small'
        ? 0.5
        : fit === 'Large'
          ? 2
          : 1
      : fittedGoods && fit === 'Small'
        ? 0.25
        : 1
  weight *= factor
  if (lighten) {
    weight *= lighten === 'Half' ? 0.5 : 0
    if (armor) {
      const steps = lighten === 'Half' ? 1 : 2
      reduction += steps
      const dex = parseFloat(stats['Max DEX']),
        failure = parseFloat(stats['Spell failure'])
      if (Number.isFinite(dex)) stats['Max DEX'] = String(dex + steps)
      if (Number.isFinite(failure)) stats['Spell failure'] = Math.max(0, failure - 5 * steps) + '%'
    }
  }
  const acp = parseFloat(stats['Check penalty']?.replace(/[−–]/g, '-'))
  const basePenalty = Number.isFinite(acp) ? Math.abs(acp) : 0
  const checkPenalty = Math.max(0, basePenalty - (defense ? reduction : 0))
  if (defense && reduction && Number.isFinite(acp)) stats['Check penalty'] = String(-checkPenalty)
  const label = [
    factor !== 1 ? `${fit} ×${factor}` : '',
    lighten ? `Lighten · ${lighten === 'Half' ? 'Half weight' : lighten}` : '',
    material === 'Custom' ? stats['Custom material'] || 'Custom' : material,
    masterwork ? 'Masterwork' : '',
    backpack && masterwork ? '+1 carrying STR while worn' : '',
    dr ? `DR ${dr}/—` : '',
  ]
    .filter(Boolean)
    .join(' · ')
  return {
    fitKey,
    fitOptions,
    fit,
    factor,
    lighten,
    weight,
    value: material || masterwork ? Math.round(value * 10000) / 10000 : item.value,
    stats,
    options,
    label,
    masterwork,
    carryingStr: backpack && masterwork ? 1 : 0,
    included,
    attack: masterwork && (weapon || ammo) ? 1 : 0,
    damage,
    dr,
    weapon,
    armor,
    shield,
    basePenalty,
    checkPenalty,
    defense,
  }
}
