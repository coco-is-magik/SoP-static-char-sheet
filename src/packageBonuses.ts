import type { Actor } from './model.ts'
import type { Trade, TradeChoice, TradeGrant } from './trade.ts'
import type { sphereTraining } from './training.ts'
import { packageExpansions } from './packages.ts'
import spheres from './spheresData.json' with { type: 'json' }
import index from './talentIndex.json' with { type: 'json' }

type Training = ReturnType<typeof sphereTraining>[number]
const bonusSpheres = [
  'Body Control',
  'Artifice',
  'Performance',
  'Alchemy',
  'Survivalism',
  'Herbalism',
  'Navigation',
] as const
type BonusSphere = (typeof bonusSpheres)[number]
type Offer = { pack: string; names: string[]; fixed?: boolean }
type Check = (raw: string, sphere: string) => boolean | undefined
const short = (n: string) => n.split(/ \[| \(/)[0].toLowerCase()
export const tagged = (name: string, tag: string) =>
  Array.from(name.matchAll(/\(([^)]+)\)/g)).some((m) =>
    m[1].toLowerCase().split(/,\s*/).includes(tag.toLowerCase()),
  )

// Use the package name, not its position, so a removed expansion cannot
// move a bonus onto a different package. Grant: details are omitted from print.
const bonusKey = (sphere: string, pack: string) => 'Grant: ' + sphere + ' · ' + pack + ' bonus talent'

function eligiblePick(sphere: 'Artifice' | 'Performance', pack: string, name: string) {
  return (
    !spheres[sphere].exceptional.includes(name) &&
    tagged(name, pack) &&
    (sphere === 'Performance' || tagged(name, 'function'))
  )
}

const controlPick = (name: string) =>
  tagged(name, 'control') && !spheres['Body Control'].exceptional.includes(name)
export function isPackagePick(a: Actor, sphere: string, packs: string[], name: string) {
  if (sphere === 'Body Control')
    return a.details[bonusKey(sphere, 'Control')] === name && controlPick(name)
  if (sphere !== 'Artifice' && sphere !== 'Performance') return false
  return packs.some(
    (pack) => a.details[bonusKey(sphere, pack)] === name && eligiblePick(sphere, pack, name),
  )
}

function offers(sphere: BonusSphere, packages: string[], base: string): Offer[] {
  if (sphere === 'Navigation') return [{ pack: 'Pathing', names: ['Clear Shot (pathing)'], fixed: true }]
  const data = spheres[sphere]
  const pool = Object.keys(data.talents)
  if (sphere === 'Body Control') {
    return [{ pack: 'Control', names: pool.filter(controlPick) }]
  }
  const out: Offer[] = []
  for (const pack of packages) {
    if (sphere === 'Artifice' || sphere === 'Performance') {
      const names = pool.filter((n) => eligiblePick(sphere, pack, n))
      out.push({ pack, names })
    } else if (sphere === 'Alchemy' && pack === 'Formulae') {
      out.push({ pack, names: pool.filter((n) => tagged(n, 'formulae')) })
    } else if (sphere === 'Herbalism' && pack === 'Herbal' && base === 'Herbalism (Rancher)') {
      out.push({
        pack: 'Rancher',
        names: pool.filter((n) => ['domestic botany', 'large batch'].includes(short(n))),
      })
    } else if (sphere === 'Survivalism') {
      const name =
        pack === 'Dredge'
          ? 'Disrupt Terrain (ground)'
          : base === 'Survivalism (Hunter, Meat)'
            ? 'Meat (harvest) [utility] [DRS]'
            : 'Talisman (harvest)'
      out.push({ pack, names: [name], fixed: true })
    }
  }
  return out
}

// These benefits are printed in the base ability sections outside the catalog
// of purchasable talents. See Navigation (Pathing) and Survivalism (Packages).
const baseAnchors: Record<string, string> = {
  'Clear Shot (pathing)': 'toc2',
  'Disrupt Terrain (ground)': 'toc3',
  'Talisman (harvest)': 'toc5',
}

export function packageBonuses(
  a: Actor,
  row: Training,
  plan: Trade | undefined,
  owned: string[],
  check: Check,
) {
  const grants: TradeGrant[] = []
  const choices: TradeChoice[] = []
  const sphere = bonusSpheres.find((name) => name === row.sphere)
  if (!sphere) return { grants, choices }
  const data = spheres[sphere]
  const base = plan?.bases.find((n) => n.split(' (')[0] === sphere) ?? sphere
  const anchors: Record<string, string> = data.talents
  const facts: Record<string, (string | boolean)[]> = index[sphere]
  const { granted, extras } = packageExpansions(a, sphere, plan?.grants ?? [])
  const levels = [
    plan?.grants.find((g) => g.skillSphere === sphere && g.category === 'Skill sphere')?.level ?? '',
    ...[...granted, ...extras].map((f) => f.level),
  ] as const
  const taken = new Set(owned.map(short))
  const slots = offers(sphere, row.packages, base).map(({ pack, names, fixed }) => {
    const key = bonusKey(sphere, pack)
    const options = names.filter((name) => {
      if (fixed) return true
      const [requires, repeat] = facts[anchors[name]] ?? ['', false]
      return (
        (repeat || !taken.has(short(name))) && (!requires || check(String(requires), sphere) === true)
      )
    })
    const selected = fixed ? names[0] : options.includes(a.details[key]) ? a.details[key] : ''
    return { pack, key, label: sphere + ' · ' + pack + ' bonus talent', options, selected, fixed }
  })
  // Instrumental and Lyric share a pool. Respect either order of selection
  // and resolve duplicate imported picks in package order.
  const assigned = new Set<string>()
  for (const slot of slots) {
    if (assigned.has(slot.selected)) slot.selected = ''
    if (slot.selected) assigned.add(slot.selected)
  }
  for (const slot of slots) {
    const { pack, key, label, selected, fixed } = slot
    if (!fixed)
      choices.push({
        key,
        label,
        selected,
        bonus: true,
        options: slot.options.filter((n) => n === selected || !assigned.has(n)),
      })
    if (!selected) continue
    // A package without a bonus (e.g. Poison) still occupies its original slot.
    const i = Math.max(0, row.packages.indexOf(pack))
    grants.push({
      skillSphere: sphere,
      category: data.kind + ' talent',
      name: selected,
      level: levels[i] ?? '',
      source:
        sphere + ' · ' + pack + (['Pathing', 'Rancher', 'Control'].includes(pack) ? '' : ' package'),
      url: data.url + '#' + (anchors[selected] ?? baseAnchors[selected]),
    })
  }
  return { grants, choices }
}
