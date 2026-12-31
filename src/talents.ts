import { leadershipSkill } from './ancestry.ts'
import { derived } from './derived.ts'
import { packageBonuses, tagged } from './packageBonuses.ts'
import { definition, packageAllows, packageName, spiritTalent } from './packages.ts'
import { effectiveRanks, sphereTraining } from './training.ts'
import { skillKey, tradeTradition } from './trade.ts'
import type { Actor } from './model.ts'
import spheres from './spheresData.json' with { type: 'json' }
import facts from './talentIndex.json' with { type: 'json' }
import { knownSpheres } from './play.ts'
import { bab, featureActive, sphereLevel } from './progression.ts'
import { baseGrants } from './acquisitions.ts'
import { classPowers } from './classPowers.ts'
const index = facts as Record<string, Record<string, (string | boolean)[]>>
const key = (s: string) =>
  s
    .split(/ \[| \(/)[0]
    .trim()
    .toLowerCase()
const catalog = new Map(
  Object.entries(spheres).map(([name, data]) => [
    name.toLowerCase(),
    { name, data, names: new Set(Object.keys(data.talents).map(key)) },
  ]),
)
type Result = boolean | undefined
// Keep unknowns distinct from unmet prerequisites even inside an inclusive OR.
function threshold(answers: Result[], n: number): Result {
  if (answers.filter((x) => x).length >= n) return true
  if (answers.filter((x) => x !== false).length < n) return false
  return undefined
}
function parts(s: string, re: RegExp) {
  let depth = 0,
    start = 0
  const out: string[] = []
  for (const m of s.matchAll(re)) {
    if (m[0] === '(') depth++
    else if (m[0] === ')') depth--
    else if (!depth) {
      out.push(s.slice(start, m.index).trim())
      start = m.index + m[0].length
    }
  }
  return [...out, s.slice(start).trim()].filter(Boolean)
}
export const requirements = derived(calculateRequirements)
function calculateRequirements(a: Actor) {
  const plan = tradeTradition(a)
  const known = new Set(knownSpheres(a))
  const grants = baseGrants(a, plan)
  const active = [...grants, ...a.features.filter((f) => featureActive(a, f))]
  const training = sphereTraining(a)
  const packages = new Map(training.map((r) => [r.sphere, r]))
  const links = training.flatMap((r) => r.links)
  function ranks(name: string, sphere: string) {
    if (sphere === 'Leadership' && name.toLowerCase() === 'diplomacy') name = leadershipSkill(a)
    const value = (n: string) => effectiveRanks(a, n, undefined, training)
    // Intermediate Vocation specialties accept ranks in any listed profession.
    const jobs = name.match(/^Profession \(([^()]+), or ([^()]+)\)$/i)
    if (jobs)
      return Math.max(...[...jobs[1].split(', '), jobs[2]].map((n) => value('Profession (' + n + ')')))
    if (/^associated skill$/i.test(name)) {
      const row = packages.get(sphere)
      if (!row) return undefined
      return Math.max(0, ...row.links.map((link) => (link.selected ? value(link.selected) : 0)))
    }
    if (/^perform \(any one skill\)$/i.test(name)) {
      const names = [...a.skills.map((s) => s.name), ...links.map((r) => r.selected)].filter((n) =>
        /^perform \(.+\)$/i.test(n),
      )
      return Math.max(0, ...names.map(value))
    }
    if (
      a.skills.some((s) => skillKey(s.name) === skillKey(name)) ||
      links.some((r) => skillKey(r.selected) === skillKey(name)) ||
      /^(?:Craft|Profession|Perform|Knowledge|Artistry|Lore) \(.+\)$/i.test(name)
    )
      return value(name)
  }
  const attack = bab(a)
  const powers = classPowers(a)
  const talents = (sphere: string) =>
    active.filter(
      (f) =>
        f.category === catalog.get(sphere.toLowerCase())?.data.kind + ' talent' &&
        (!('skillSphere' in f) || f.skillSphere === sphere) &&
        (!('sphere' in f) || !f.sphere || a.spheres.some((s) => s.id === f.sphere && s.name === sphere)),
    )
  function check(raw: string, sphere: string, spirit = false): Result {
    const nested = (raw: string, target = sphere) => check(raw, target, spirit)

    const s = raw
      .trim()
      .replace(/[.]$/, '')
      .replace(/^either /i, '')
      .replace(/ or higher$/i, '')
      .replace(/\)\)$/, (end) => (raw.split(')').length > raw.split('(').length ? ')' : end))
      .replace(/\(([^()]+)\) (and|or) \(([^()]+)\) package/gi, '($1) package $2 ($3) package')
      .replace(/^(.+?) sphere \(([^()]+)\) package$/i, '$1 sphere (($2) package)')
      .replace(/^(\d+) ranks in an associated skill$/i, 'Associated skill $1 ranks')
      .replace(
        /^(Knowledge \([^)]+\)) or (Knowledge \([^)]+\)) (\d+) ranks$/i,
        '$1 $3 ranks or $2 $3 ranks',
      )
    if (!s) return true
    const multiple = s.match(/^at least (\d+|one|two|three) of (?:the )?following(?: talents)?:? (.+)$/i)
    if (multiple) {
      const n = Number(multiple[1]) || ['', 'one', 'two', 'three'].indexOf(multiple[1].toLowerCase())
      const choices = parts(multiple[2], /[()]|,\s*(?:(?:and|or) )?| (?:and|or) /gi)
      return threshold(
        [...new Set(choices)].map((x) => nested(x)),
        n,
      )
    }
    const and = parts(s, /[()]|[,;]\s*(?:and )?| and /gi)
    if (and.length > 1) {
      if (and.at(-1)?.startsWith('or '))
        return threshold(
          and.map((x) => nested(x.replace(/^or /, ''))),
          1,
        )
      return threshold(
        and.map((x) => nested(x)),
        and.length,
      )
    }
    const or = parts(s, /[()]| or /gi)
    if (or.length > 1)
      return threshold(
        or.map((x) => nested(x)),
        1,
      )
    if (s.startsWith('(') && s.endsWith(')')) return nested(s.slice(1, -1))
    const low = s.toLowerCase()
    const base = s.match(/^(?:base attack bonus|bab)\s*\+?(\d+)$/i)
    if (base) return attack >= Number(base[1])
    const cl =
      s.match(/^caster level\s*(\d+)(?:st|nd|rd|th)?$/i) ||
      s.match(/^(\d+)(?:st|nd|rd|th) caster level$/i)
    if (cl && catalog.get(sphere.toLowerCase())?.data.kind === 'Magic')
      return sphereLevel(a, sphere) >= Number(cl[1])
    const rank = s.match(/^(.+?) (\d+) ranks?$/i) ?? s.match(/^(.+?) ranks? (\d+)$/i)
    if (rank) {
      const count = ranks(rank[1], sphere)
      if (count !== undefined) return count >= Number(rank[2])
    }
    const required = s.match(/^(.+?) sphere(?:\s*\((.+)\))?$/i)
    if (required) {
      const target = catalog.get(required[1].toLowerCase())
      if (!target) return undefined
      return known.has(target.name) && (!required[2] || nested(required[2], target.name))
    }
    const cross = s.match(/^(.+?) from the (.+?) sphere$/i)
    if (cross) return nested(cross[2] + ' sphere (' + cross[1] + ')')
    const other = s.match(/^at least (\d+) other spheres known$/i)
    if (other) return [...known].filter((n) => n !== sphere).length >= Number(other[1])
    const tags = s.match(/^at least (one|\d+) (.+?) talents?$/i)
    if (tags) {
      const tag = tags[2].toLowerCase()
      if (!/^\(|^\[/.test(tag)) return undefined
      return (
        talents(sphere).filter((f) =>
          tag.startsWith('(') ? tagged(f.name, tag.slice(1, -1)) : f.name.toLowerCase().includes(tag),
        ).length >= Number(tags[1] === 'one' ? 1 : tags[1])
      )
    }
    if (
      sphere === 'Faction' &&
      low === 'any talent granting a retainer profession with a combatant role'
    ) {
      // The combatant choices in the Role entries under each profession.
      return talents('Faction').some((f) =>
        /^(Armed|Bound|Fey|Inspector|Magical Mercenary|Skilled Mercenary|Survivalist) Retainer\b/i.test(
          f.name,
        ),
      )
    }
    const pack = low.match(/^\(?([^()]+?)\)? package$/)
    if (pack) {
      const name = packageName(sphere, pack[1])
      if (name) {
        const row = packages.get(sphere)
        return !!row && (row.packages.includes(name) || (spirit && row.spirit.includes(name)))
      }
    }
    if (
      ['animal companion', 'mount'].includes(low) &&
      talents('Beastmastery').some((f) => f.name === 'Animal Companion')
    )
      return true
    if (low === 'familiar' && talents('Beastmastery').some((f) => f.name === 'Pet')) return true
    if (
      ['animal companion', 'mount', 'familiar'].includes(low) &&
      powers.some((p) => p.name.toLowerCase() === low)
    )
      return true
    if (talents(sphere).some((f) => key(f.name) === key(s))) return true
    if (catalog.get(sphere.toLowerCase())?.names.has(key(s))) return false
    if (active.some((f) => f.category === 'Feat' && key(f.name) === low)) return true
    return undefined
  }
  const rows = training.map((row) => {
    const bonus = packageBonuses(
      a,
      row,
      plan,
      talents(row.sphere).map((f) => f.name),
      check,
    )
    return { ...row, bonuses: bonus.grants, choices: [...row.choices, ...bonus.choices] }
  })
  // Resolve the free selections only after calculating ranks. They are
  // available for prerequisites but never become purchases or spent talents.
  for (const row of rows) {
    active.push(...row.bonuses)
    grants.push(...row.bonuses)
  }
  return { known, check, talents, packages, training: rows, grants }
}
// An owned talent is absent from talentSearch, but still needs its
// prerequisites checked before it can use a restricted bonus.
export function qualifiesForTalent(a: Actor, sphere: keyof typeof spheres, name: string) {
  const choices: Record<string, string> = spheres[sphere].talents
  if (!Object.hasOwn(choices, name)) return false
  const raw = index[sphere]?.[choices[name]]?.[0]
  return !raw || requirements(a).check(String(raw), sphere) === true
}
export function talentSearch(a: Actor) {
  const { known, check, talents, packages } = requirements(a)
  return Object.entries(spheres)
    .filter(([name]) => known.has(name))
    .flatMap(([sphere, data]) => {
      const owned = talents(sphere)
      const state = packages.get(sphere)
      const def = definition(sphere)
      return Object.entries(data.talents).flatMap(([name, anchor]) => {
        if (state && !packageAllows(sphere, name, state.packages, state.spirit)) return []
        if (state?.full && def && key(name) === key(def.expansion)) return []
        const [raw, repeat] = index[sphere]?.[anchor] ?? ['', false]
        if (
          sphere === 'Leadership' &&
          name.startsWith('Greater Recruitment') &&
          owned.filter((f) => f.name.startsWith('Greater Recruitment')).length >= 3
        )
          return []
        if (
          sphere === 'Beastmastery' &&
          name === 'Animal Companion' &&
          owned.filter((f) => f.name === name).length >= 2
        )
          return []
        if (
          sphere === 'Vocation' &&
          name.includes('(trade)') &&
          key(name) !== 'dilettante' &&
          owned.filter((f) => key(f.name) === key(name)).length >= (repeat ? 2 : 1)
        )
          return []
        if (
          ((sphere === 'Nature' && key(name) === 'master of elements') ||
            (sphere === 'Faction' && key(name) === 'retainer detail')) &&
          owned.filter((f) => key(f.name) === key(name)).length >= 2
        )
          return []
        const perCompanion = sphere === 'Conjuration' && /\((form|type)\)/.test(name)
        if (!perCompanion && !repeat && owned.some((f) => f.name.toLowerCase() === name.toLowerCase()))
          return []
        const requires = String(raw),
          qualified = check(requires, sphere, sphere === 'Nature' && spiritTalent(name))
        return qualified === false
          ? []
          : [{ sphere, name, requires, url: data.url + '#' + anchor, review: qualified === undefined }]
      })
    })
}
export function talentChoices(a: Actor) {
  return talentSearch(a).filter((x) => !x.review)
}
