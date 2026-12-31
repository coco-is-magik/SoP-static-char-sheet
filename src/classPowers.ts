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
export function conscriptFlexibilityLimit(level: number) {
  return level >= 16 ? 3 : level >= 8 ? 2 : 1
}
// These facts only depend on active training. Do not consult calculated stats
// here: selecting a casting boon itself reads these prerequisites.
export function classPowers(a: Actor, cam = 0) {
  const powers: Power[] = []
  for (const c of a.classes) {
    const l = c.level
    if (l <= 0) continue
    const choices = c.choices ?? {}
    const push = (name: string, scope: string, extra: Partial<Power> = {}) => {
      const data = c.name === 'Conscript' ? table(c) : undefined
      const anchor = data?.specs?.[name]?.[1]
      powers.push({
        id: c.id + '/' + name,
        source: c.name,
        name,
        scope,
        level: l,
        ...(anchor ? { url: data!.url + '#' + anchor } : {}),
        ...extra,
      })
    }
    const spec = activeSpecs(c)
    if (c.name === 'Conscript') {
      const tier = 1 + Math.floor(l / 8)
      const half = Math.floor(l / 2)
      if (spec.includes('Dual Identity'))
        push(
          'Dual Identity',
          'Change identities out of sight in 1 minute · both alignments must qualify for abilities',
          { choice: choices['Dual Identity'] },
        )
      if (spec.includes('Monstrous Form (Ex/Su)'))
        push(
          'Monstrous Form',
          l >= 10
            ? 'Improved Transformation · Alteration without casting or sphere drawbacks'
            : 'Eternal Transformation · retrain Transformation or Hybrid Transformation',
          { choice: choices['Monstrous Form (Ex/Su)'] },
        )
      if (spec.includes('Ki Cultivator') && l >= 3)
        push('Ki Cultivator', 'Ki strike and ki powers · use practitioner modifier', {
          choice: choices['Ki Cultivator'],
        })
      if (spec.includes('Cavalier Training'))
        push(
          'Cavalier Training',
          `Guardian challenge · order level ${l + classLevel(a, 'Cavalier')} · order challenge at 3, order abilities at 6 and 16`,
          { choice: choices['Cavalier Training'] },
        )
      if (spec.includes('Coordinated Combatant'))
        push(
          'Coordinated Combatant',
          'Allies count as having your teamwork feats for your bonuses only · positioning still required',
        )
      if (spec.includes('Supply Line'))
        push(
          'Supply Line',
          'Faction · free courier or expert with Retainer, or equipped mount within resource limit with Supply',
        )
      if (spec.includes('Barbarian Training'))
        push('Barbarian Training', 'Use rage powers while berserking · choose powers at 3, 6 and 16', {
          choice: choices['Barbarian Training'],
        })
      if (spec.includes('Resolve'))
        push('Resolve', 'Recover one use per defeated target · Determined, Resolute or Unstoppable')
      if (spec.includes('Swashbuckler Training') && l >= 3)
        push(
          'Swashbuckler Training',
          'Dodging panache, menacing swordplay and initiative · spend panache for Parry And Riposte',
        )
      if (spec.includes('Blackpowder Training') && l >= 3)
        push(
          'Blackpowder Training',
          'Gunslinger initiative, quick clear and utility shot · spend grit to trip after melee firearm damage',
        )
      if (spec.includes('Mount'))
        push(
          'Mount',
          'Combat trained · Light Armor Proficiency · ignore Ride armor penalty on this mount',
          { choice: choices.Mount },
        )
      if (spec.includes('Sneak Attack') && l >= 3)
        push('Sneak Attack', 'Flanking or denied Dex · ranged within 30 ft.', {
          dice: Math.floor(l / 3),
        })
      if (spec.includes('Invulnerability') && l >= 2)
        push('Invulnerability', `DR ${half}/— · ${2 * half}/— against nonlethal damage`)
      if (spec.includes('Evasion') && l >= 3)
        push(
          l >= 10 ? 'Improved Evasion' : 'Evasion',
          'Light or no armor · not helpless · Reflex for half',
        )
      if (spec.includes('Banner') && l >= 2)
        push(
          'Banner',
          `+${Math.floor((l + 2) / 4)} morale vs fear and on charge attacks · visible within 60 ft.`,
        )
      if (spec.includes('Studied Target'))
        push(
          'Studied Target',
          `+${tier} attacks, damage, relevant skills and DCs · up to ${tier} targets`,
        )
      if (spec.includes('Bloodhound'))
        push(
          'Bloodhound',
          `+${1 + Math.floor(l / 10)} bleed damage · swift Heal +2 to stop bleeding${l >= 5 ? ' · blood identification' : ''}`,
        )
      if (spec.includes('Spell Drain') && l >= 3)
        push(
          'Spell Drain',
          `Expend focus · Will negates · +${Math.floor(l / 3)} deflection AC on failure`,
        )
      if (spec.includes('Vindictive Smite'))
        push('Vindictive Smite', `+${l} damage against smite target · PAM to AC (max ${l})`)
      if (spec.includes('Conscript Weapon Training') && l >= 6)
        push(
          'Conscript Weapon Training',
          `+${Math.floor((l - 2) / 4)} attack and damage with selected group`,
          { choice: choices['Conscript Weapon Training'] },
        )
      if (spec.includes('Gear Training'))
        push(
          'Gear Training',
          l >= 6
            ? 'Martial weapons, medium and heavy armor, all shields'
            : 'Martial weapons, medium armor, non-tower shields',
        )
      if (spec.includes('Inspiration') && l >= 2)
        push('Inspiration', '1 use for checks · 2 uses for attacks or saves', { dice: 1 })
      if (spec.includes('Martial Flexibility') && l >= 2) {
        const level = l + classLevel(a, 'Brawler')
        const limit = conscriptFlexibilityLimit(level)
        push(
          'Martial Flexibility',
          'Up to ' +
            limit +
            ' temporary combat feat' +
            (limit > 1 ? 's' : '') +
            ' for 1 minute · 1 use each · meet prerequisites',
          { level },
        )
      }
      if (spec.includes('Squadron Commander'))
        push(
          'Squadron Commander',
          `Squadron feats only · minimum War CL ${Math.max(1, half)} · may spend focus`,
        )
      if (spec.includes('Maneuver Training') && l >= 3)
        push(
          'Maneuver Training',
          `CMB and CMD in order: ${[3, 8, 12, 16, 20]
            .filter((n) => l >= n)
            .map((_, i) => '+' + (i + 1))
            .reverse()
            .join(', ')}`,
          { choice: choices['Maneuver Training'] },
        )
      for (const name of ['Favored Enemy', 'Favored Terrain'])
        if (spec.includes(name) && l >= (name === 'Favored Enemy' ? 2 : 3))
          push(name, `${tier} selections at +2 · ${tier - 1} additional +2 increases to assign`, {
            choice: choices[name],
          })
    }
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
    if (p.name === 'Spell Drain' || (p.name === 'Vindictive Smite' && p.level >= 20))
      return { ...p, dc: 10 + Math.floor(p.level / 2) + component(a, 'Talent save DC', 'PAM') }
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
