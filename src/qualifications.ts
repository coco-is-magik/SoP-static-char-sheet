import { selectPackages } from './packages.ts'
import type { Actor } from './model.ts'
import { featureActive, grantedSpheres, sphereActive, specialization } from './progression.ts'
import { classPowers } from './classPowers.ts'
import { hedge, training } from './hedge.ts'
import data from './associatedFeats.json' with { type: 'json' }
import spheres from './spheresData.json' with { type: 'json' }
// Spheres of Might, Associated Feats. These count for feat prerequisites and
// compatible modifications. They never enter the list of acquired feats.
export function associatedFeats(a: Actor) {
  const active = a.features.filter((f) => featureActive(a, f))
  const granted = grantedSpheres(a)
  const known = a.spheres.filter((s) => sphereActive(a, s))
  return data.flatMap((rule) => {
    const s = known.find((x) => x.name === rule.sphere)
    const training = rule.talent === 'Finesse Fighting' && specialization(a, 'Finesse Training')
    if (!s && !granted.includes(rule.sphere) && !training) return []
    const matches = s ? active.filter((f) => f.sphere === s.id) : []
    if (rule.talent) {
      if (
        Number(!!training) +
          matches.filter((f) => f.category === 'Combat talent' && f.name === rule.talent).length <
        rule.count
      )
        return []
    } else {
      if (
        rule.sphere === 'Beastmastery' &&
        !selectPackages(a, 'Beastmastery', 'Beastmastery', []).selected.includes('Ride')
      )
        return []
    }
    const review = !rule.talent && matches.some((f) => f.source === 'Sphere drawback')
    return [
      { ...rule, review, url: spheres[rule.sphere as keyof typeof spheres].url + '#' + rule.anchor },
    ]
  })
}
export function qualifications(a: Actor) {
  const h = hedge(a),
    powers = classPowers(a)
  return {
    combatFeatFighterLevels:
      training(a, 'Fighter') + (h.access.includes('Combat') ? Math.floor(h.level / 2) : 0),
    channelDice: Math.max(
      0,
      ...powers.filter((p) => p.name === 'Channel Energy').map((p) => p.dice ?? 0),
    ),
    modifyingFeats: powers
      .filter((p) => ['Lay on Hands', 'Touch of Corruption', 'Channel Energy'].includes(p.name))
      .map((p) => ({ id: p.id, name: p.name, scope: p.scope })),
    associated: associatedFeats(a),
  }
}
