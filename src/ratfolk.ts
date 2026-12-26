import type { Actor } from './model.ts'
import pf from './alternates.json' with { type: 'json' }
import base from './racialBase.json' with { type: 'json' }

export const bosavian = 'Bosavian (Ratfolk)'
export const mousegard = 'Mousegard (Ratfolk)'
export const ratfolk = (race?: string) => race === 'Ratfolk' || race === bosavian || race === mousegard
const spheres = {
  'Alchemical Dabbler': ['Tinker'],
  'Familial Ties': ['Swarming'],
  Gourmand: ['Rodent Empathy'],
  'Hop and Jump': ['Tinker'],
  'Riverside Innovation': ['Rodent Empathy'],
}

// Remap only explicitly exchangeable abilities. Medium replaces Slow Speed
// without permission to trade it again, so Surface Sprinter is unavailable.
function heritage(rows: string[], aliases: Record<string, string>) {
  const rename = (name: string) => aliases[name] ?? name
  const abilities = rows.map(rename)
  const options = Object.fromEntries(
    Object.entries({ ...pf.Ratfolk, ...spheres })
      .map(([name, costs]) => [name, costs.map(rename)] as const)
      .filter(([, costs]) => costs.every((cost) => abilities.includes(cost))),
  )
  return { abilities, options }
}
export const ratHeritages = {
  Ratfolk: heritage(base.Ratfolk, {}),
  [bosavian]: heritage(
    ['+2 Strength, +2 Intelligence, -2 Charisma', 'Ratfolk', 'Medium', ...base.Ratfolk.slice(4)],
    { Swarming: 'Bravado' },
  ),
  [mousegard]: heritage(['-2 Strength, +2 Constitution, +2 Charisma', ...base.Ratfolk.slice(1)], {
    'Rodent Empathy': 'Brave',
    Tinker: 'Jolly Explorers',
  }),
}

const descriptions: Record<string, string> = {
  Ratfolk: 'Humanoid (ratfolk).',
  Small: '+1 AC and attacks, −1 CMB and CMD, +4 Stealth.',
  Medium: '30 ft. land speed. No size adjustment.',
  'Slow Speed': '20 ft. land speed.',
  Darkvision: 'See in darkness to 60 ft.',
  Languages:
    'Common. Intelligence options: Aklo, Draconic, Dwarven, Gnoll, Gnome, Goblin, Halfling, Orc and Undercommon.',
  'Rodent Empathy': '+4 Handle Animal when influencing rodents.',
  Swarming: 'Two ratfolk may occupy one square and flank a foe they both attack from there.',
  Tinker: '+2 Craft (alchemy), Perception and Use Magic Device.',
  Bravado:
    'Swift: mark a visible foe. +1 to attacks against it until it dies, falls unconscious or you change targets. May accompany a similar single-target ability costing at least a swift action (GM discretion).',
  Brave: 'Fear lasts 1 round less, minimum 1 round.',
  'Jolly Explorers': '+2 Diplomacy, Sense Motive and Survival.',
  'Cheek Pouches':
    'Capacity 10 lb. and 1 cubic foot. Swift to stow or retrieve one item; move to empty everything at your feet (provokes). Contents impair speech and cause 20% verbal spell failure.',
  Cleanliness: '+2 saves vs. disease. Beat the recovery DC by 5 to count two consecutive successes.',
  'Cornered Fury': '+2 melee attacks and AC at half HP or less with no conscious ally within 30 ft.',
  'Lab Rat':
    '+1 saves vs. poison, alchemical weapons and harmful drinks (potions or elixirs). Once daily boost a potion or remedy for yourself.',
  'Market Dweller': '+2 Bluff, Sense Motive and Sleight of Hand.',
  Scent: 'Gain scent. −2 Perception when relying primarily on hearing or sight.',
  Skulk: '+2 Stealth. Hiding after a Bluff diversion incurs −5 instead of −10.',
  'Surface Sprinter': '30 ft. land speed and low-light vision.',
  Unnatural:
    'Animals start one attitude step worse. −4 Charisma skills against them; +2 dodge AC against them.',
  'Alchemical Dabbler': 'Extra Combat Talent grants Alchemy.',
  'Familial Ties':
    'Extra Combat Talent grants Leadership. You may recruit ratfolk even where unavailable locally. Ratfolk cohorts and followers cannot take this trait.',
  Gourmand:
    'Choose one level 1 Iron Chef recipe. Prepare for at least 30 minutes; benefits last an hour or until the next meal. With Recipes, also gain Extra Smithing Insight for a recipe option outside the usual feat limit.',
  'Hop and Jump': 'Extra Combat Talent grants Athletics (Leap). +4 Acrobatics only for jumps.',
  'Riverside Innovation':
    'Gain the Tinker sphere as a bonus talent, separate from the racial skill bonus.',
}
export function ratRule(race: string, name: string) {
  const anchor = Object.hasOwn(spheres, name)
    ? 43
    : !name && race === bosavian
      ? 44
      : !name && race === mousegard
        ? 45
        : 0
  return {
    description: Object.hasOwn(descriptions, name) ? descriptions[name] : '',
    source: anchor ? 'Spheres' : 'Pathfinder',
    url: anchor
      ? 'https://spheresofpower.wikidot.com/alternate-racial-traits#toc' + anchor
      : 'https://www.aonprd.com/RacesDisplay.aspx?ItemName=Ratfolk',
  }
}
export function hasRecipes(a: Actor) {
  return (
    a.features.some(
      (f) =>
        !f.archived &&
        ['Archetype feature', 'Class feature'].includes(f.category) &&
        /^Recipes(?: \(Ex\))?$/i.test(f.name.trim()),
    ) || a.classes.some((c) => c.level > 0 && /^(?:Iron Chef|Blacksmith \(Iron Chef\))$/i.test(c.name))
  )
}
