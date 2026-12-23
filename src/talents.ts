import type { Actor } from './model.ts'
import spheres from './spheresData.json' with { type: 'json' }
import facts from './talentIndex.json' with { type: 'json' }
import { knownSpheres } from './play.ts'
import { bab, featureActive, sphereLevel } from './progression.ts'
import { automaticGrants } from './acquisitions.ts'
import { effectiveRanks } from './rules.ts'
const index = facts as Record<string, Record<string, (string | boolean)[]>>
const key = (s: string) =>
  s
    .split(/ \[| \(/)[0]
    .trim()
    .toLowerCase()
export function talentChoices(a: Actor) {
  const known = new Set(knownSpheres(a))
  const active = [...automaticGrants(a), ...a.features.filter((f) => featureActive(a, f))].filter((f) =>
    /talent$/i.test(f.category),
  )
  const owned = new Set(active.map((f) => key(f.name)))
  const attack = bab(a)
  return Object.entries(spheres)
    .filter(([sphere]) => known.has(sphere))
    .flatMap(([sphere, data]) => {
      const local = new Set(Object.keys(data.talents).map(key))
      const cl = data.kind === 'Magic' ? sphereLevel(a, sphere) : 0
      function missing(part: string): boolean {
        if (/\bor\b/i.test(part)) return false
        const base = part.match(/^(?:base attack bonus|bab)\s*\+?(\d+)/i)
        if (base) return attack < Number(base[1])
        const caster = part.match(/^caster level\s*(\d+)/i)
        if (caster && data.kind === 'Magic') return cl < Number(caster[1])
        const rank = part.match(/^(.+?) (\d+) ranks?$/i)
        const skill = rank && a.skills.find((s) => s.name.toLowerCase() === rank[1].toLowerCase())
        if (rank && skill) return effectiveRanks(a, skill.name) < Number(rank[2])
        const required = part.match(/^(.+?) sphere\b(?:\s*\((.+)\))?$/i)
        if (required) {
          const target = Object.keys(spheres).find((n) => n.toLowerCase() === required[1].toLowerCase())
          return (
            !!target &&
            (!known.has(target) || (!!required[2] && target === sphere && missing(required[2])))
          )
        }
        return local.has(key(part)) && !owned.has(key(part))
      }
      return Object.entries(data.talents).flatMap(([name, anchor]) => {
        const [raw, repeat] = index[sphere]?.[anchor] ?? ['', false]
        const requires = String(raw)
        if (
          !repeat &&
          active.some(
            (f) =>
              f.category === data.kind + ' talent' &&
              f.name.toLowerCase() === name.toLowerCase() &&
              (!('sphere' in f) ||
                !f.sphere ||
                a.spheres.some((s) => s.id === f.sphere && s.name === sphere)),
          )
        )
          return []
        if (requires.split(/[,;]\s*/).some(missing)) return []
        return [{ sphere, name, requires, url: data.url + '#' + anchor }]
      })
    })
}
