import type { Actor } from './model.ts'

// Faction, Retainer Package and Optional Detailed Statistics.
// https://spheresofpower.wikidot.com/faction
// Each row is HD, good/medium/poor BAB, good/poor save, by associated ranks.
export const retainerTable: number[][] = [
  [1, 1, 0, 0, 2, 0],
  [2, 2, 1, 1, 3, 0],
  [3, 3, 2, 1, 3, 1],
  [3, 3, 2, 1, 3, 1],
  [4, 4, 3, 2, 4, 1],
  [5, 5, 3, 2, 4, 1],
  [6, 6, 4, 3, 5, 2],
  [6, 6, 4, 3, 5, 2],
  [7, 7, 5, 3, 5, 2],
  [8, 8, 6, 4, 6, 2],
  [9, 9, 6, 4, 6, 3],
  [9, 9, 6, 4, 6, 3],
  [10, 10, 7, 5, 7, 3],
  [11, 11, 8, 5, 7, 3],
  [12, 12, 9, 6, 8, 4],
  [13, 13, 9, 6, 8, 4],
  [14, 14, 10, 7, 9, 4],
  [15, 15, 11, 7, 9, 5],
  [16, 16, 12, 8, 10, 5],
  [17, 17, 12, 8, 10, 5],
]
function job(scores: number[], die: number, good: number, bab: number, roles: string[], talent = '') {
  return {
    scores,
    die,
    bab,
    roles,
    talent,
    saves: [0, 1, 2].map((i) => (i === good ? 'good' : 'bad')),
    armor: 0,
    speed: '',
    attack: '',
  }
}
const expert = [10, 10, 10, 10, 10, 10]
const spy = ['1 · Local intelligence', '2 · Infiltration']
const warden = ['1 · Patrol', '2 · Defend or hunt (combatant)', '3 · Hazardous task (combatant)']
const ally = ['1 · Assistance', '3 · Defend area (combatant)', '5 · Hazardous task (combatant)']
export const jobs = {
  Courier: job([10, 10, 10, 14, 13, 12], 8, 1, 2, ['1 · Local delivery', '2 · Overland delivery']),
  Expert: job(expert, 8, 2, 2, ['1 · Skilled service']),
  Warden: job([11, 15, 10, 9, 12, 8], 10, 0, 1, warden, 'Armed Retainer'),
  Academician: job([8, 10, 10, 15, 12, 11], 6, 2, 3, ['1 · Arcane advice'], 'Dabbler Retainer'),
  Magician: job([8, 10, 10, 11, 13, 15], 6, 2, 3, ['1 · Magical performance'], 'Dabbler Retainer'),
  Priest: job([10, 8, 10, 11, 15, 12], 6, 2, 3, ['1 · Religious services'], 'Dabbler Retainer'),
  Sneak: job([8, 15, 10, 11, 10, 12], 8, 1, 2, spy, 'Roguish Retainer'),
  Trickster: job([10, 10, 8, 12, 11, 15], 8, 1, 2, spy, 'Roguish Retainer'),
  Driver: job(expert, 8, 2, 2, ['1 · Safe transport', '2 · Extraction'], 'Travel Papers'),
}
// These use an actual NPC / creature stat block instead of the profession table.
export const npcJobs: Record<string, { talent: string; roles: string[]; reference: string }> = {
  'Armed NPC': {
    talent: 'Armed Retainer',
    roles: warden,
    reference:
      'GM approval · Aristocrat or warrior. From 4 ranks, +1 maximum for either or use fighter or ranger.',
  },
  'Spirit Ally': {
    talent: 'Bound Retainer',
    roles: ally,
    reference: 'Outsider from summon monster · spell level equal to half ranks',
  },
  'Natural Ally': {
    talent: 'Fey Retainer',
    roles: ally,
    reference: 'Fey or giant from summon nature’s ally · spell level equal to half ranks',
  },
  Inspector: {
    talent: 'Inspector Retainer',
    roles: ['1 · Investigation', '2 · Infiltration', '3 · Pursuit (combatant)'],
    reference: 'NPC rogue or shadowdancer',
  },
  'Magical Mercenary': {
    talent: 'Magical Mercenary Retainer',
    roles: ['1 · Casting', '2 · Defend (combatant)', '3 · Fight (combatant)'],
    reference: 'NPC faction spellcaster',
  },
  'Skilled Mercenary': {
    talent: 'Skilled Mercenary Retainer',
    roles: ['2 · Defend (combatant)', '3 · Fight (combatant)'],
    reference: 'NPC assassin, bard, ninja or rogue',
  },
  Survivalist: {
    talent: 'Survivalist Retainer',
    roles: ['2 · Travel (combatant)', '3 · Dungeon (combatant)'],
    reference: 'NPC barbarian, druid, hunter or ranger',
  },
}
export function retainerJob(name: string) {
  return Object.hasOwn(jobs, name) ? jobs[name as keyof typeof jobs] : undefined
}
export function npcJob(name: string) {
  return Object.hasOwn(npcJobs, name) ? npcJobs[name] : undefined
}
export function professions(talents: string[], supply: boolean) {
  return Object.entries({ ...jobs, ...npcJobs })
    .filter(([, j]) => !j.talent || talents.includes(j.talent))
    .map(([name, j]) => ({ name, roles: j.roles.filter((r) => supply || !r.includes('(combatant)')) }))
    .filter((j) => j.roles.length)
}
export function role(c: Actor, available: ReturnType<typeof professions>) {
  const jobs = available.find((j) => j.name === c.details.Form)
  const roles = jobs?.roles ?? []
  const selected = roles.find((r) => r.startsWith(c.details.Role + ' ')) ?? roles[0] ?? ''
  return { roles, selected, combatant: selected.includes('(combatant)'), cost: Number(selected[0]) || 0 }
}
export function retainerLimits(
  cards: Actor[],
  options: ReturnType<typeof professions>,
  detail: number,
  ranks: number,
) {
  const active = cards.filter((c) => c.details.Source === 'Faction' && !c.details.Parked)
  const combatants = active.filter((c) => role(c, options).combatant).length
  const penalty = Number(detail > 0 && combatants > detail)
  const max = retainerTable[Math.min(20, Math.floor(ranks)) - 1]?.[0] ?? 0
  return {
    combatants,
    penalty,
    max,
    authorizations: active.reduce((n, c) => n + role(c, options).cost, 0),
  }
}
