import { derived } from './derived.ts'
import type { Actor } from './model.ts'

// Oathbound Casting references a sworn oath. Its printed value sets the
// casting drawback credit, and never grants the oath or allocates oath boons.
export const oathboundRules = 'https://spheresofpower.wikidot.com/casting-traditions#toc42'
export function creditLabel(credits: number) {
  return credits + (credits === 1 ? ' drawback credit' : ' drawback credits')
}
export const forbidden = 'Oath of Forbidden Knowledge'
export const customOath = 'Other oath or code (GM approval)'
export const oathList: [string, number, number, string][] = [
  ['Oath against Harm', 4, 5, 'Do not kill living creatures or deal lethal damage to them.'],
  ['Oath against Mercy', 2, 7, 'Take no prisoners and kill defeated enemies who fought you.'],
  [
    'Oath of Loyalty',
    1,
    19,
    'Serve your patron, follow their tenets and stay within one alignment step.',
  ],
  ['Oath of Secrecy', 1, 24, 'Conceal your real name and face.'],
  ['Oath of Silence', 2, 25, 'Speak no words. Nonverbal warnings and writing are allowed.'],
  [forbidden, 0, 3, 'One permanent severance. Recovering strain never makes it dormant.'],
  [
    'Oath against Artifice',
    1,
    4,
    'Respect nature. Avoid metal armor and shields, firearms and charged technology.',
  ],
  [
    'Oath against Magic',
    3,
    6,
    'No spellcasting, magic talents, spell-like abilities or willing spell targeting. Conflicts with casting.',
  ],
  [
    'Oath of Abstention',
    1,
    8,
    'Basic food and drink worth at most 1 gp only. No potions, drugs or consumable benefits.',
  ],
  ['Oath of Burdens', 1, 9, 'Maintain at least a medium load.'],
  [
    'Oath of Candor',
    1,
    10,
    'Never communicate a deliberate falsehood. You may remain silent to prevent harm.',
  ],
  [
    'Oath of Celibacy',
    1,
    11,
    'No intimate attachments, giving or willingly receiving aid another, or willingly receiving morale bonuses from others.',
  ],
  [
    'Oath of the Cryptkeeper',
    1,
    12,
    'Never defile or loot respectful resting places. Give proper funeral rites to corpses of creatures with INT 3 or more.',
  ],
  ['Oath of Deliberation', 4, 13, 'No voluntary swift or immediate actions.'],
  [
    'Oath of Devotion',
    1,
    14,
    'Respect your chosen person, keep promises, accept their gestures of friendship and honor requests.',
  ],
  [
    'Oath of Expedience',
    3,
    15,
    'In combat, do not willingly perform full-round or longer actions or take 10 or 20.',
  ],
  ['Oath of Honor', 2, 16, 'Follow your code and keep honor at least three times your level.'],
  ['Oath of Humility', 1, 17, 'No followers, minions, titles or excess land.'],
  ['Oath of Ignorance', 1, 18, 'Cannot read text.'],
  [
    'Oath of Offerings',
    7,
    20,
    'Donate excess belongings to your cause. Keep at most half normal wealth.',
  ],
  [
    'Oath of Poverty',
    10,
    21,
    'Limit valuable items to twice your level, each worth at most 80 gp × level² (32,000 gp cap).',
  ],
  [
    'Oath of Ritual',
    1,
    23,
    'Spend an hour daily on the ritual. Only the base tier permits paying with maximum HP.',
  ],
  ['Oath of Wardenship', 3, 26, 'Never leave your designated ward, an area no larger than a city.'],
]
type Choices = Record<string, string>
type Severance = {
  tier: 'Lesser' | 'Greater'
  points: 2 | 4
  toc: number
  effect: string
  detail?: string
}
export const severances = new Map<string, Severance>()
function entry(toc: number, name: string, effect: string, detail?: string) {
  const greater = toc > 32
  severances.set(name, {
    toc,
    tier: greater ? 'Greater' : 'Lesser',
    points: greater ? 4 : 2,
    effect,
    detail,
  })
}
entry(
  11,
  'Casting Blockage',
  'A GM-selected drawback worth at most one point applies to every tradition without granting credit.',
  'Imposed drawback',
)
entry(12, 'Cravings', 'Moderate addiction to a food or drug consumed this week (DC 16).', 'Substance')
entry(
  13,
  'Dead Senses',
  '−2 on STR, DEX and CON checks, Fortitude and Reflex. +4 on saves against pain.',
)
entry(
  14,
  'Defeatism',
  'After failing an attack, skill check or save (except this save), or all targets saving, Will DC 16 or −1 to d20 rolls and ability DCs for 2d6 rounds per failure. Track overlapping penalties separately.',
)
entry(15, 'Delusion', 'Contradictory evidence cannot dislodge this belief.', 'Belief')
entry(
  16,
  'Fascination',
  'Visible obsession within 30 ft: Will DC 14 each round or rush to interact. Satisfying it or succeeding by 5 grants a minute of respite.',
  'Obsession',
)
entry(17, 'Fractured Concentration', '−2 on INT and WIS checks. Cannot take 10 or 20.')
entry(
  18,
  'Fugue',
  '−2 on Will and all skills. Past memories are inaccessible, but training and languages remain.',
)
entry(
  19,
  'Hallucination',
  'False sensory experiences. −4 on Will saves against illusions or to disbelieve them.',
)
entry(20, 'Halted Movements', 'All speeds halved. No 5-foot steps.')
entry(21, 'Instinctive Defiance', 'When commanded, Will DC 14 or become antagonized toward the speaker.')
entry(
  22,
  'Isolation Terror',
  'On becoming blind or deaf, Will DC 18 or shaken for 1d6 rounds. Failed retries escalate to scared, then frightened.',
)
entry(23, 'Lethargic Surrender', '−2 initiative. Positive morale bonuses are halved, rounded down.')
entry(24, 'Mimicry', '−4 on d20 rolls for actions not seen performed by someone else in the last round.')
entry(
  25,
  'Mutterings',
  '−4 on CHA skills. Beating a Sense Motive check against you by 5 reveals your surface thoughts.',
)
entry(
  26,
  'Night Terrors',
  'Nightly Will DC 16 or wake fatigued and unable to prepare spells from that rest.',
)
entry(
  27,
  'Overkill',
  'On reducing a creature to 0 HP or less, Will DC 16 or spend your next turn delivering a coup de grace or destroying the body if able.',
)
entry(
  28,
  'Paranoia',
  '−2 Bluff, Diplomacy and Sense Motive. +2 against charm. GM rolls Sense Motive secretly. Will DC 17 to give or accept aid or receive friendly effects.',
)
entry(
  29,
  'Performance Anxiety',
  'At the start of each combat turn, Will DC 14 or risk a 25% chance of losing the turn.',
)
entry(
  30,
  'Perpetual Discomfort',
  'Armor or heavy clothing makes you shaken even if immune. −2 attacks, saves, skills and ability checks.',
)
entry(
  31,
  'Phobia',
  'When the trigger is visible within 30 ft, Will DC 14 each round or shaken. Failed retries escalate to scared, then frightened.',
  'Trigger',
)
entry(
  33,
  'Catatonia',
  'Cowering continuously (not fear). No actions. −2 AC and loss of positive DEX and dodge to defense.',
)
entry(
  34,
  'Cognitive Block',
  '−10 concentration. Cannot speak or write, use command-word, spell-trigger or spell-completion items, cast spells with verbal or thought components, or prepare spells from a spellbook.',
)
entry(35, 'Death Wish', '−10 AC and CMD. −4 on all saving throws.')
entry(
  36,
  'Dissonant Realities',
  '−4 on WIS and CHA checks. Cannot take 10 or 20. Under stress, Will DC 22 or confused for 1d6 rounds.',
)
entry(
  37,
  'Extreme Measures',
  'Alignment becomes evil. +10 competence on Bluff to conceal this severance. Once daily, Will DC 22 can suppress the effect for 24 hours.',
)
entry(38, 'Halted Activity', 'Roll every d20 twice and use the lower roll.')
entry(
  39,
  'Passenger in the Mind',
  '−6 Will and WIS checks. Will DC 20 on waking or regaining consciousness to retain control. Track personality changes with the GM.',
  'Other personalities',
)
entry(
  40,
  'Severed Senses',
  'The GM chooses a lost sense, limb function or special speed until cured. Ordinary restorative magic cannot restore it.',
  'GM ruling',
)
export const losses = [
  'Blinded',
  'Deafened',
  'Hand',
  'Both hands',
  'Fly',
  'Swim',
  'Climb',
  'Burrow',
  'Other sense or limb',
]
export type Sworn = Actor['oaths'][number]
export function recordedOath(a: Actor, name?: string) {
  return a.oaths.find((o) => o.name === (name === 'Forbidden Knowledge' ? forbidden : name))
}
export function oathTerms(o: Sworn) {
  return { ...o.choices, Oath: o.name } as Choices
}
// One set of terms even when an actual oath is also the casting focus.
// Selecting a focus alone never creates a sworn oath or spends oath points.
export function focusTerms(a: Actor, choice: Choices = {}): Choices {
  const record = recordedOath(a, choice.Oath)
  if (!record) return choice
  return { ...oathTerms(record), Suspended: record.status === 'Kept' ? choice.Suspended || '' : 'yes' }
}
export function castingFocus(c: Choices = {}) {
  const name = c.Oath === 'Forbidden Knowledge' ? forbidden : c.Oath
  if (name === customOath) {
    const points = c.Code?.trim() && /^[1-9]\d?$/.test(c.Points) ? Number(c.Points) : 0
    return { name, drawbackCredits: points, summary: c.Code || '', toc: 2 }
  }
  const oath = oathList.find((o) => o[0] === name)
  if (!oath) return
  let [, points, toc, summary] = oath
  if (name === forbidden) points = severances.get(c.Severance)?.points ?? 0
  if (['Oath of Ritual', 'Oath against Artifice'].includes(name) && ['2', '3'].includes(c.Tier))
    points = Number(c.Tier)
  return { name, drawbackCredits: points, toc, summary }
}
// Use the first creditable row, just like the non-repeatable casting drawback.
// Do not call the casting calculator from modifiers (it reads ability scores).
export const oathboundChoices = derived(calculateOathboundChoices)
function calculateOathboundChoices(a: Actor) {
  const f = a.features.find(
    (f) =>
      !f.archived &&
      !f.sphere &&
      f.source !== 'Sphere drawback' &&
      f.category === 'Drawback' &&
      /^Oathbound Casting(?:\s*\[.*\])?$/i.test(f.name.trim()) &&
      castingFocus(focusTerms(a, f.choices))?.drawbackCredits,
  )
  return f && focusTerms(a, f.choices)
}
export function ritual(a: Actor) {
  const o = recordedOath(a, 'Oath of Ritual')
  if (o) return o.status === 'Kept' ? oathTerms(o) : undefined
  const c = oathboundChoices(a)
  return c?.Oath === 'Oath of Ritual' ? c : undefined
}
export function permanent(a: Actor) {
  const o = recordedOath(a, forbidden)
  if (o) return o.status === 'Kept' && severances.has(o.choices.Severance) ? oathTerms(o) : undefined
  const c = oathboundChoices(a)
  return c && (c.Oath === forbidden || c.Oath === 'Forbidden Knowledge') ? c : undefined
}
export function loss(a: Actor) {
  const c = permanent(a)
  return c?.Severance === 'Severed Senses' && losses.includes(c.Loss) ? c.Loss : ''
}
export function deniesDex(a: Actor) {
  return permanent(a)?.Severance === 'Catatonia' || loss(a) === 'Blinded'
}
export function alignment(a: Actor) {
  const base = a.details.Alignment || ''
  const c = permanent(a)
  if (c?.Severance !== 'Extreme Measures' || c.Suppressed === 'yes') return base
  if (/^[LCN][GEN]$/.test(base)) return base[0] + 'E'
  return /lawful/i.test(base)
    ? 'Lawful Evil'
    : /chaotic/i.test(base)
      ? 'Chaotic Evil'
      : /neutral/i.test(base)
        ? 'Neutral Evil'
        : 'Evil'
}
export function checkPenalty(c: Choices, ability: string) {
  switch (c.Severance) {
    case 'Dead Senses':
      return ['STR', 'DEX', 'CON'].includes(ability) ? -2 : 0
    case 'Fractured Concentration':
      return ['INT', 'WIS'].includes(ability) ? -2 : 0
    case 'Dissonant Realities':
      return ['WIS', 'CHA'].includes(ability) ? -4 : 0
    case 'Passenger in the Mind':
      return ability === 'WIS' ? -6 : 0

    default:
      return 0
  }
}
export function skillPenalty(c: Choices, s: Actor['skills'][number]) {
  switch (c.Severance) {
    case 'Severed Senses':
      return c.Loss === 'Blinded' && ['STR', 'DEX'].includes(s.ability) ? -4 : 0
    case 'Fugue':
      return -2
    case 'Mutterings':
      return s.ability === 'CHA' ? -4 : 0
    case 'Paranoia':
      return ['Bluff', 'Diplomacy', 'Sense Motive'].includes(s.name.trim()) ? -2 : 0
    default:
      return checkPenalty(c, s.ability)
  }
}
