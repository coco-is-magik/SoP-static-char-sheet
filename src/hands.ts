import { loss } from './oaths.ts'
import type { Actor } from './model.ts'
import { equipped } from './effects.ts'
import { naturalWeapon } from './gear.ts'
type Item = Actor['items'][number]
export function grip(a: Actor, i: Item) {
  const chain = /\b(spiked chain|chain,? spiked)\b/i.test(i.name)
  const coat =
    chain && a.items.some((c) => equipped(a, c) && /\b(chain coat|coat,? chain)\b/i.test(c.name))
  const shield = i.category === 'Shield' || i.slot === 'Shield'
  const ranged = /ranged/i.test(i.stats.Type)
  const two =
    chain ||
    /two[- ]handed/i.test(i.stats.Type) ||
    (ranged && /bow|rifle|musket|blowgun/i.test(i.name) && !/crossbow, hand|hand crossbow/i.test(i.name))
  const none =
    naturalWeapon(i) ||
    /buckler|armor spikes|spiked armor|gauntlet|unarmed strike|shield spikes/i.test(i.name)
  const natural = none ? 0 : two && !coat ? 2 : 1
  const choices = chain ? (coat ? [1, 2] : [2]) : shield || none ? [0, 1] : [0, 1, 2]
  const override = Number(i.stats.Grip)
  const used = i.stats.Grip && choices.includes(override) ? override : natural
  return {
    used,
    natural,
    choices,
    coat,
    chain,
    selected: i.stats.Grip && choices.includes(override) ? String(override) : '',
  }
}
export function hands(a: Actor) {
  const lost = loss(a)
  const total = Math.max(
    0,
    Math.trunc(a.nums.Hands ?? 2) - (lost === 'Hand' ? 1 : lost === 'Both hands' ? 2 : 0),
  )
  const held = a.items
    .filter(
      (i) =>
        equipped(a, i) &&
        [i.category, i.slot].some((k) => k === 'Weapon' || k === 'Shield' || k === 'Held'),
    )
    .map((i) => ({ id: i.id, name: i.name, ...grip(a, i) }))
  const used = held.reduce((n, i) => n + i.used, 0)
  return { total, held, used, free: Math.max(0, total - used), over: Math.max(0, used - total) }
}
