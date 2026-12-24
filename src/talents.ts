import type { Actor } from './model.ts'
import spheres from './spheresData.json' with { type: 'json' }
import facts from './talentIndex.json' with { type: 'json' }
import { knownSpheres } from './play.ts'
import { bab, featureActive, sphereLevel } from './progression.ts'
import { automaticGrants } from './acquisitions.ts'
import { effectiveRanks } from './rules.ts'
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
export function requirements(a: Actor) {
  const known = new Set(knownSpheres(a))
  const active = [...automaticGrants(a), ...a.features.filter((f) => featureActive(a, f))]
  const attack = bab(a)
  const powers = classPowers(a)
  const talents = (sphere: string) =>
    active.filter(
      (f) =>
        f.category === catalog.get(sphere.toLowerCase())?.data.kind + ' talent' &&
        (!('skillSphere' in f) || f.skillSphere === sphere) &&
        (!('sphere' in f) || !f.sphere || a.spheres.some((s) => s.id === f.sphere && s.name === sphere)),
    )
  function check(raw: string, sphere: string): Result {
    const s = raw
      .trim()
      .replace(/[.]$/, '')
      .replace(/^either /i, '')
      .replace(/ or higher$/i, '')
    if (!s) return true
    const multiple = s.match(/^at least (\d+|one|two|three) of (?:the )?following(?: talents)?:? (.+)$/i)
    if (multiple) {
      const n = Number(multiple[1]) || ['', 'one', 'two', 'three'].indexOf(multiple[1].toLowerCase())
      const choices = parts(multiple[2], /[()]|,\s*(?:(?:and|or) )?| (?:and|or) /gi)
      return threshold(
        [...new Set(choices)].map((x) => check(x, sphere)),
        n,
      )
    }
    const and = parts(s, /[()]|[,;]\s*(?:and )?| and /gi)
    if (and.length > 1) {
      if (and.at(-1)?.startsWith('or '))
        return threshold(
          and.map((x) => check(x.replace(/^or /, ''), sphere)),
          1,
        )
      return threshold(
        and.map((x) => check(x, sphere)),
        and.length,
      )
    }
    const or = parts(s, /[()]| or /gi)
    if (or.length > 1)
      return threshold(
        or.map((x) => check(x, sphere)),
        1,
      )
    if (s.startsWith('(') && s.endsWith(')')) return check(s.slice(1, -1), sphere)
    const low = s.toLowerCase()
    const base = s.match(/^(?:base attack bonus|bab)\s*\+?(\d+)$/i)
    if (base) return attack >= Number(base[1])
    const cl =
      s.match(/^caster level\s*(\d+)(?:st|nd|rd|th)?$/i) ||
      s.match(/^(\d+)(?:st|nd|rd|th) caster level$/i)
    if (cl && catalog.get(sphere.toLowerCase())?.data.kind === 'Magic')
      return sphereLevel(a, sphere) >= Number(cl[1])
    const rank = s.match(/^(.+?) (\d+) ranks?$/i)
    const skill = rank && a.skills.find((x) => x.name.toLowerCase() === rank[1].toLowerCase())
    if (rank && skill) return effectiveRanks(a, skill.name) >= Number(rank[2])
    const required = s.match(/^(.+?) sphere(?:\s*\((.+)\))?$/i)
    if (required) {
      const target = catalog.get(required[1].toLowerCase())
      if (!target) return undefined
      return known.has(target.name) && (!required[2] || check(required[2], target.name))
    }
    const cross = s.match(/^(.+?) from the (.+?) sphere$/i)
    if (cross) return check(cross[2] + ' sphere (' + cross[1] + ')', sphere)
    const other = s.match(/^at least (\d+) other spheres known$/i)
    if (other) return [...known].filter((n) => n !== sphere).length >= Number(other[1])
    const tags = s.match(/^at least (one|\d+) (.+?) talents?$/i)
    if (tags) {
      const tag = tags[2].toLowerCase()
      if (!/^\(|^\[/.test(tag)) return undefined
      return (
        talents(sphere).filter((f) => f.name.toLowerCase().includes(tag)).length >=
        Number(tags[1] === 'one' ? 1 : tags[1])
      )
    }
    const pack = low.match(/^\((.+)\) package$/)
    if (pack) {
      const selected = a.details[sphere + ' package']
      if (
        sphere === 'Leadership' &&
        talents(sphere).some((f) => f.name.startsWith('Expanded Leadership'))
      )
        return true
      if (
        sphere === 'Beastmastery' &&
        talents(sphere).some((f) => f.name.startsWith('Extra Beastmastery Package'))
      )
        return true
      if (!selected) return undefined
      if (['Leadership', 'Beastmastery'].includes(sphere)) return selected.toLowerCase() === pack[1]
      return (
        selected.toLowerCase() === pack[1] ||
        talents(sphere).some(
          (f) =>
            f.name.includes('Package') &&
            (f as Actor['features'][number]).choices?.Package?.toLowerCase() === pack[1],
        ) ||
        undefined
      )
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
    if (catalog.get(sphere.toLowerCase())?.names.has(key(s)))
      return talents(sphere).some((f) => key(f.name) === key(s))
    if (active.some((f) => f.category === 'Feat' && key(f.name) === low)) return true
    return undefined
  }
  return { known, check, talents }
}
export function talentSearch(a: Actor) {
  const { known, check, talents } = requirements(a)
  return Object.entries(spheres)
    .filter(([name]) => known.has(name))
    .flatMap(([sphere, data]) => {
      const owned = talents(sphere)
      return Object.entries(data.talents).flatMap(([name, anchor]) => {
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
        const perCompanion = sphere === 'Conjuration' && /\((form|type)\)/.test(name)
        if (!perCompanion && !repeat && owned.some((f) => f.name.toLowerCase() === name.toLowerCase()))
          return []
        const requires = String(raw),
          qualified = check(requires, sphere)
        return qualified === false
          ? []
          : [{ sphere, name, requires, url: data.url + '#' + anchor, review: qualified === undefined }]
      })
    })
}
export function talentChoices(a: Actor) {
  return talentSearch(a).filter((x) => !x.review)
}
