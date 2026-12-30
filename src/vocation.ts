import type { Actor } from './model.ts'
import { purchasedTrades, skillKey, tradeKey, tradeTradition, type TradeChoice } from './trade.ts'
import { sphereTraining } from './training.ts'
import tradeSkills from './tradeSkills.json' with { type: 'json' }

// https://spheresofpower.wikidot.com/vocation (trade talents).
// "Can use" adds an alternative. It never overwrites a skill's normal ability.
type Rule = {
  abilities: string[]
  skills?: string[]
  picks?: number
  allOnSecond?: boolean
  second?: { abilities: string[]; skills: string[] }
  condition?: string
}
const fixed = (skill: string, ...abilities: string[]): Rule => ({ skills: [skill], abilities })
const twice = (abilities: string[], skills?: string[]): Rule => ({
  abilities,
  skills,
  picks: 1,
  allOnSecond: true,
})
const choices = (skills: string[], abilities: string[], picks = 1): Rule => ({
  skills,
  abilities,
  picks,
})
const rules: Partial<Record<keyof typeof tradeSkills, Rule>> = {
  Athlete: twice(['DEX', 'STR']),
  Chronicler: { abilities: ['WIS', 'INT'], condition: 'Monster lore checks with Knowledge' },
  'Con Artist': choices(['Bluff', 'Knowledge (local)'], ['CHA', 'INT']),
  Dazzler: {
    ...twice(['CHA'], ['Fly', 'Stealth']),
    second: { abilities: ['DEX', 'CHA'], skills: tradeSkills.Dazzler },
  },
  Doctor: fixed('Heal', 'INT', 'WIS'),
  Engineer: fixed('Disable Device', 'DEX', 'INT'),
  Entertainer: {
    ...twice(['DEX', 'CHA']),
    condition: 'Entertain or interact with a creature aware of you',
  },
  Experimenter: fixed('Intimidate', 'INT', 'CHA'),
  Fabulist: { abilities: ['CHA', 'INT'], condition: 'Monster lore checks with Knowledge' },
  'Faith Healer': fixed('Heal', 'WIS', 'CHA'),
  'False Mage': fixed('Sleight of Hand', 'CHA'),
  'Fey Friend': fixed('Spellcraft', 'CHA'),
  Gambler: fixed('Appraise', 'CHA'),
  Geometer: choices(
    ['Knowledge (arcana)', 'Knowledge (engineering)', 'Knowledge (geography)'],
    ['CHA'],
    2,
  ),
  Gossip: fixed('Sense Motive', 'CHA'),
  Greenskeeper: choices(['Knowledge (geography)', 'Knowledge (nature)'], ['WIS']),
  Interlocutor: {
    abilities: ['WIS'],
    skills: ['Diplomacy', 'Bluff'],
    condition: 'Improve an attitude with Diplomacy or make a claim with Bluff',
  },
  Intuiter: twice(['WIS']),
  Loner: twice(['CON']),
  Medium: fixed('Diplomacy', 'INT', 'CHA'),
  Occultist: fixed('Use Magic Device', 'INT', 'CHA'),
  Philosopher: fixed('Sense Motive', 'INT', 'WIS'),
  'Plane-walker': choices(['Knowledge (planes)', 'Linguistics'], ['CHA']),
  Quicksilver: twice(['INT', 'WIS'], ['Acrobatics', 'Escape Artist']),
  Reliquarian: twice(['INT', 'WIS'], ['Stealth', 'Sleight of Hand']),
  'Sea Cultist': choices(['Knowledge (dungeoneering)', 'Knowledge (religion)'], ['CHA', 'WIS', 'INT']),
  Sleuth: fixed('Survival', 'INT'),
  Storyteller: choices(
    ['Knowledge (history)', 'Knowledge (local)', 'Knowledge (nobility)'],
    ['CHA', 'INT'],
    2,
  ),
  Strongarm: twice(['CON', 'STR']),
  Thug: fixed('Intimidate', 'STR'),
  Trapper: fixed('Craft (traps)', 'DEX', 'INT'),
  Veterinarian: twice(['INT'], ['Handle Animal', 'Ride']),
  Virtuoso: { abilities: ['DEX', 'CON'], picks: 1 },
  Wildsoul: twice(['CHA'], ['Knowledge (nature)', 'Survival']),
}

function trainedPerform(a: Actor, training: ReturnType<typeof sphereTraining>) {
  const skills = new Map<string, string>()
  const include = (name: string, ranks: number) => {
    if (ranks > 0 && /^perform \([^)]+\)$/i.test(name.trim())) skills.set(skillKey(name), name)
  }
  for (const row of training) for (const link of row.links) include(link.selected, link.ranks)
  for (const s of a.skills) include(s.name, s.ranks)
  return [...skills.values()]
}

export function vocation(
  a: Actor,
  plan = tradeTradition(a),
  training?: ReturnType<typeof sphereTraining>,
) {
  const talents = [...(plan?.trade ?? []), ...purchasedTrades(a, plan?.spheres.includes('Vocation'))]
  const choices: TradeChoice[] = []
  const adjustments: {
    talent: string
    skills: string[]
    abilities: string[]
    condition?: string
    key: string
    active: boolean
  }[] = []
  for (const talent of new Set(talents)) {
    const name = talent as keyof typeof tradeSkills
    const rule = rules[name]
    if (!rule) continue
    const all = rule.allOnSecond && talents.indexOf(talent) !== talents.lastIndexOf(talent)
    const effect = all && rule.second ? rule.second : rule
    const options =
      talent === 'Virtuoso'
        ? trainedPerform(a, training ?? sphereTraining(a))
        : ['Fabulist', 'Chronicler'].includes(talent)
          ? a.skills.map((s) => s.name).filter((n) => /^Knowledge \(/i.test(n))
          : (effect.skills ?? tradeSkills[name])
    const skills: string[] = []
    if (!rule.picks || all) skills.push(...options)
    else
      for (let i = 1; i <= rule.picks; i++) {
        const label = talent + ' skill' + (rule.picks > 1 ? ' ' + i : '')
        const key = tradeKey(plan?.name ?? 'Vocation', label)
        const available = options.filter((n) => !skills.includes(n))
        const selected = available.find((n) => skillKey(n) === skillKey(a.details[key] ?? '')) ?? ''
        choices.push({ key, label, options: available, selected })
        if (selected) skills.push(selected)
      }
    const key = tradeKey(plan?.name ?? 'Vocation', talent + ' condition')
    adjustments.push({
      talent,
      skills,
      abilities: effect.abilities,
      condition: rule.condition,
      key,
      active: !rule.condition || a.details[key] === 'yes',
    })
  }
  return { choices, adjustments }
}
