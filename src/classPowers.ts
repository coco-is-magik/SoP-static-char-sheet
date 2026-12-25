import { hedgePowers, domainLevel } from './hedgePowers.ts'
import { abilityMod, component, type Actor, saves, stat, calc } from './model.ts'
import { activeSpecs, progression, table, featureActive, guideFeat } from './progression.ts'

export interface Power {
  id: string
  source: string
  name: string
  scope: string
  level: number
  url?: string
  modifier?: number
  die?: number
  dice?: number
  choice?: string
  pool?: string
  uses?: number
  dc?: number
  cost?: number
}
export function classLevel(a: Actor, name: string) {
  return a.classes.reduce((v, c) => v + (c.name === name ? Math.max(0, c.level) : 0), 0)
}
// These facts only depend on active training. Do not consult calculated stats
// here: selecting a casting boon itself reads these prerequisites.
export function classPowers(a: Actor, cam = 0) {
  const powers: Power[] = []
  for (const c of a.classes) {
    const l = c.level
    if (l <= 0) continue
    const choices = c.choices ?? {}
    const push = (name: string, scope: string, extra: Partial<Power> = {}) =>
      powers.push({ id: c.id + '/' + name, source: c.name, name, scope, level: l, ...extra })
    const spec = activeSpecs(c)
    if (c.name === 'Paladin' && l >= 2) push('Divine Grace', 'Positive CHA modifier to every save')
    if (c.name === 'Fighter' && l >= 2)
      push('Bravery', '+' + (1 + Math.floor((l - 2) / 4)) + ' Will against fear')
    if (c.name === 'Cleric' || spec.includes('Channel Energy'))
      push('Channel Energy', 'Cleric channeling', {
        dice: Math.ceil(l / 2),
        choice: choices['Channel Energy'],
        pool: 'Pool ' + c.id + ' Channel Energy',
      })
    if ((c.name === 'Paladin' || spec.includes('Lay on Hands')) && l >= 2)
      push('Lay on Hands', 'Paladin healing', {
        dice: Math.floor(l / 2),
        pool: 'Pool ' + c.id + ' Lay on Hands',
      })
    if (c.name === 'Paladin' && l >= 4)
      push('Channel Energy', 'Positive energy · two uses of Lay on Hands', {
        dice: Math.ceil(l / 2),
        pool: 'Pool ' + c.id + ' Lay on Hands',
        cost: 2,
      })
    if (spec.includes('Cleric Domains')) {
      const domain = choices['Cleric Domains']
      push('Domain powers', 'Powers only · casting modifier instead of WIS', {
        choice: domain,
        level: domain ? domainLevel(a, domain) : l,
      })
    }
    if (spec.includes('Sorcerer Bloodline')) {
      const sorc = a.classes.find((x) => x.name === 'Sorcerer' && x.level)
      push('Bloodline powers', 'Powers only · higher of casting modifier and CHA', {
        choice: sorc?.choices?.Bloodline || choices['Sorcerer Bloodline'],
        level: l + (sorc?.level ?? 0),
      })
    }
    if (spec.includes('Merciful Healer')) push('Mercy', 'Paladin mercies on Life cure or Lay on Hands')
    if (spec.includes('Admixture Adept'))
      push('Admixture', 'Admixture savant pool only', { level: Math.max(1, Math.floor(l / 2)) })
    if (
      spec.includes('Familiar') ||
      spec.includes('Fey Servant') ||
      spec.includes('Omnimental Familiar') ||
      c.name === 'Witch' ||
      (c.name === 'Wizard' && choices.Bond === 'Familiar')
    )
      push('Familiar', 'Wizard familiar progression', { choice: choices.Familiar })
    const marine = c.name === 'Ranger' && l >= 4 && guideFeat(a, 'Sable Company Marine')
    if (
      marine ||
      (c.name === 'Druid' && choices.Bond === 'Animal Companion') ||
      (c.name === 'Ranger' && l >= 4 && choices.Bond === 'Animal Companion')
    )
      push(
        'Animal Companion',
        marine ? 'Sable Company Marine · Hippogriff' : 'Druid companion progression',
        { level: c.name === 'Ranger' ? l - 3 : l },
      )
    if (
      c.name === 'Cavalier' ||
      c.name === 'Samurai' ||
      (c.name === 'Paladin' && l >= 5 && choices.Bond === 'Mount')
    )
      push('Mount', 'Druid companion progression')
  }
  return [...powers, ...hedgePowers(a, cam)]
}
export function scaledPowers(a: Actor) {
  const cha = abilityMod(a, 'CHA'),
    cam = component(a, 'Concentration', 'CAM')
  return classPowers(a, cam).map((p) => {
    if (p.name === 'Bloodline powers') return { ...p, modifier: Math.max(cha, cam) }
    if (
      [
        'Domain powers',
        'Divine Portfolio',
        'Greater Divinity',
        'Hexcrafter',
        'Greater Hexcrafter',
        'Magus Arcana',
        'Temporal Mastery',
        'Gadgets',
      ].includes(p.name)
    )
      return { ...p, modifier: cam }
    if (p.uses !== undefined) return p
    const mod = p.source === 'Incanter' ? cam : cha
    if (p.name === 'Channel Energy')
      return {
        ...p,
        dc: 10 + Math.floor(p.level / 2) + mod,
        uses: Math.max(0, p.cost === 2 ? Math.floor(p.level / 2) + cha : 3 + mod),
      }
    if (p.name === 'Lay on Hands') return { ...p, uses: Math.max(0, Math.floor(p.level / 2) + mod) }
    return p
  })
}
export function grace(a: Actor, k: string) {
  if (
    a.details['Divine Grace'] === 'Manual' ||
    classLevel(a, 'Paladin') < 2 ||
    a.features.some(
      (f) =>
        featureActive(a, f) && /^divine grace$/i.test(f.name) && f.modifiers.some((m) => m.target === k),
    )
  )
    return 0
  return Math.max(0, abilityMod(a, 'CHA'))
}
export function saveBreakdown(a: Actor) {
  return saves.map((k, i) => ({
    name: k,
    classes: a.classes.map((c) => ({ name: c.name, base: progression(c).saves[i] })),
    base: component(a, k, 'Base'),
    grace: grace(a, k),
    calculated: calc(a, k),
    total: stat(a, k),
    override: a.overrides[k],
    legacyBase: a.classes.some((c) => table(c) || c.choices?.[k] !== undefined)
      ? a.nums[k + ' Base']
      : undefined,
  }))
}
