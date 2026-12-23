import spheres from './spheresData.json' with { type: 'json' }
import { type Actor, stat, hitPoints, abilityMod } from './model.ts'
import { sphereLevel } from './progression.ts'
import { effectiveRanks } from './rules.ts'

export const sources = ['Conjuration', 'Leadership'] as const
export function template(c: Actor) {
  const source = sources.find((n) => n === c.details.Source)
  return source ? spheres[source] : undefined
}
export function companionStats(a: Actor, c: Actor) {
  const leadership = c.details.Source === 'Leadership',
    t = template(c)
  const key = c.details.Form
  const base = t && Object.hasOwn(t.bases, key) ? t.bases[key as keyof typeof t.bases] : undefined
  const scale = leadership ? effectiveRanks(a, 'Diplomacy') : sphereLevel(a, 'Conjuration')
  const archetype = leadership ? '' : c.details.Archetype
  const familiar = archetype === 'Familiar',
    mage = archetype === 'Mage',
    mindless = archetype === 'Mindless'
  const index = Math.min(20, Math.floor(familiar ? Math.max(1, scale / 2) : scale))
  const maximum = Number(t?.companion[index]?.[1]) || 0
  const requested = leadership ? Math.max(1, Math.floor(c.nums['Cohort HD'] || maximum)) : maximum
  const row =
    leadership && requested < maximum
      ? t?.companion.slice(1, index + 1).find((r) => Number(r[1]) === requested)
      : t?.companion[index]
  if (!base || !row || scale < 1)
    return {
      hp: hitPoints(c).max,
      hd: 0,
      maximum,
      ac: stat(c, 'Armor class'),
      scale,
      summary: '',
      speed: '',
      attack: '',
    }
  const form = base as typeof spheres.Conjuration.bases.Biped
  const hd = parseInt(row[1]) + (mindless ? Math.floor(scale / 4) : 0)
  const scores = [...form.scores]
  if (archetype === 'Beast') scores[3] = 2
  if (!leadership)
    for (const [i, name] of ['Powerful', 'Quick', 'Fortified', 'Sage', 'Willful'].entries()) {
      if (
        c.features.some((f) => !f.archived && f.name === name + ' Companion (form)') &&
        !(i === 3 && (mindless || archetype === 'Beast'))
      )
        scores[i] += 2 + Math.floor(hd / 2)
    }
  const mods = scores.map(
    (x, i) => Math.floor((x - 10) / 2) + abilityMod(c, ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'][i]),
  )
  const saves = form.saves.map(
    (s, i) => parseInt(row[(leadership ? 4 : 6) + Number(s === 'bad')]) + mods[[2, 1, 4][i]],
  )
  const ac =
    stat(c, 'Armor class') +
    Math.floor((scores[1] - 10) / 2) +
    form.armor +
    (leadership ? 0 : parseInt(row[5]))
  const die = mage ? 6 : form.die
  const hp = Math.max(
    hd,
    Math.floor((hd * ((die + 1) / 2 + mods[2])) / (familiar && scale === 1 ? 2 : 1)),
  )
  const training = leadership
    ? row[6] + ' combat talents'
    : mindless
      ? '0 skill points'
      : row[3] + ' skill points'
  const summary = `${hd}d${die} · BAB ${mage ? '+' + Math.floor(hd / 2) : row[2]} · saves ${saves.join(' / ')} · ${mindless ? 0 : row[leadership ? 3 : 4]} feats · ${training} · ${scores.map((x, i) => (mindless && i === 3 ? '—' : x)).join(' / ')}`
  const speed =
    archetype === 'Aquatic'
      ? form.speed.replace(/^\d+/, (n) => String(Math.max(0, Number(n) - 20))) + ' · Swim 20 ft'
      : form.speed
  return {
    hp,
    hd,
    maximum,
    ac,
    scale,
    summary,
    speed,
    attack: archetype === 'Warrior' ? 'Battle Creature ×2' : form.attack,
  }
}
