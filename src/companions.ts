import { leadershipSkill } from './ancestry.ts'
import { bonded } from './bonded.ts'
import { animalSource, archetypes, magicJobs } from './roster.ts'
import { level } from './model.ts'
import spheres from './spheresData.json' with { type: 'json' }
import { type Actor, stat, hitPoints, abilityMod } from './model.ts'
import { sphereLevel } from './progression.ts'
import { effectiveRanks } from './rules.ts'

const savesOf = (c: Actor) => [stat(c, 'Fortitude'), stat(c, 'Reflex'), stat(c, 'Will')]
export const sources = ['Conjuration', 'Leadership'] as const
export function template(c: Actor) {
  const source = sources.find((n) => n === c.details.Source)
  return source ? spheres[source] : undefined
}
export function companionStats(a: Actor, c: Actor) {
  if (['Mount', 'Familiar', 'Beastmastery', 'Pet'].includes(c.details.Source)) {
    const p = bonded(a, c)
    if (p) return p
  }
  const leadership = c.details.Source === 'Leadership',
    t = template(c)
  const key = c.details.Form
  const base = t && Object.hasOwn(t.bases, key) ? t.bases[key as keyof typeof t.bases] : undefined
  let scale = leadership ? effectiveRanks(a, leadershipSkill(a)) : sphereLevel(a, 'Conjuration')
  if ((c.details.Source === 'Mount' || c.details.Source === 'Beastmastery') && key === 'Hippogriff')
    scale = animalSource(a, c)?.level ?? 0
  const forms = c.features.filter(
    (f) =>
      !f.archived &&
      (!f.choices?.Purchase ||
        a.features.some((p) => p.id === f.choices?.Purchase && !p.archived && p.name === f.name)),
  )
  if (!leadership && forms.some((f) => f.name.startsWith('Boon Companion')))
    scale = Math.max(scale, Math.min(level(a), scale + 1 + Math.floor(level(a) / 5)))
  const has = (name: string) => !leadership && archetypes(c).includes(name)
  const familiar = has('Familiar'),
    mage = has('Mage') || (leadership && magicJobs.includes(key)),
    mindless = has('Mindless')
  const small = !leadership && c.details.Size === 'Small'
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
      hd: c.nums.HD || 0,
      bab: c.nums.BAB || 0,
      saves: savesOf(c),
      scores: [],
      abilities: '',
      maximum,
      ac: stat(c, 'Armor class'),
      scale,
      summary: '',
      speed: c.details.Speed || '',
      attack: c.details.Attack || '',
    }
  const form = base as typeof spheres.Conjuration.bases.Biped
  const hd =
    parseInt(row[1]) + (Number(mindless) + Number(has('Unwilling [Apoc]'))) * Math.floor(scale / 4)
  const scores = [...form.scores]
  if (has('Beast')) scores[3] = 2
  if (small) {
    scores[0] -= 2
    scores[1] += 2
  }
  for (let i = 4; i <= hd; i += 4) {
    const k = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'].indexOf(c.details['Increase ' + i])
    if (k >= 0) scores[k]++
  }
  if (!leadership)
    for (const [i, name] of ['Powerful', 'Quick', 'Fortified', 'Sage', 'Willful'].entries()) {
      if (
        forms.some((f) => f.name === name + ' Companion (form)') &&
        !(i === 3 && (mindless || has('Beast')))
      )
        scores[i] += 2 + Math.floor(hd / 2)
    }
  const magical = !leadership && forms.some((f) => f.name.startsWith('Magical Companion (form)'))
  if (magical) scores[5] += Math.max(1, Math.floor(hd / 2))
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
    Number(small) +
    (forms.some((f) => f.name === 'Armored Companion (form)') ? 2 + Math.floor((hd - 1) / 2) : 0) +
    (leadership ? 0 : parseInt(row[5]))
  const die = mage ? 6 : form.die
  const hp = Math.max(
    hd,
    Math.floor((hd * ((die + 1) / 2 + mods[2])) / (familiar && scale === 1 ? 2 : 1)),
  )
  const castingMod =
    mods[
      leadership
        ? key === 'Acolyte'
          ? 4
          : key === 'Mage'
            ? 3
            : 5
        : mage && c.details['Casting ability'] === 'INT'
          ? 3
          : mage && c.details['Casting ability'] === 'WIS'
            ? 4
            : 5
    ]
  const casting =
    mage || magical
      ? {
          level: Math.floor(hd * (mage && !leadership ? 0.75 : 0.5)),
          max: Math.max(0, (mage ? hd : 0) + castingMod),
        }
      : undefined
  const training = leadership
    ? mage
      ? +row[6] +
        2 +
        ' magic talents · CL ' +
        Math.floor(hd / 2) +
        ' · ' +
        (hd + mods[key === 'Acolyte' ? 4 : key === 'Mage' ? 3 : 5]) +
        ' SP'
      : row[6] + ' combat talents'
    : mindless
      ? '0 skill points'
      : row[3] + ' skill points'
  const summary = `${hd}d${die} · BAB ${mage ? '+' + Math.floor(hd / 2) : row[2]} · saves ${saves.join(' / ')} · ${mindless ? 0 : row[leadership ? 3 : 4]} feats · ${training} · ${scores.map((x, i) => (mindless && i === 3 ? '—' : x)).join(' / ')}`
  const speed = has('Aquatic')
    ? form.speed.replace(/^\d+/, (n) => String(Math.max(0, Number(n) - 20))) + ' · Swim 20 ft'
    : form.speed
  const abilities = t!.companion
    .slice(1, index + 1)
    .map((r) => r.at(-1))
    .filter(
      (n) =>
        n &&
        n !== '-' &&
        n !== '—' &&
        !(has('Warrior') && n.includes('Multiattack')) &&
        !(has('Martial Companion') && /evasion|devotion|multiattack/i.test(n)),
    )
    .join(' · ')
  return {
    bab: mage ? Math.floor(hd / 2) : parseInt(row[2]),
    casting,
    saves,
    scores,
    abilities,
    hp,
    hd,
    maximum,
    ac,
    scale,
    summary,
    speed,
    attack: has('Warrior') ? 'Battle Creature ×2' : form.attack,
  }
}
