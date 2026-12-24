import type { Actor } from './model.ts'
import { activeSpecs } from './progression.ts'
import type { Power } from './classPowers.ts'
import { hedge, training, paths, hedgeLink, hedgeClass } from './hedge.ts'
export function domainLevel(a: Actor, name: string, h = hedge(a)) {
  if (!name) return 0
  const same = (key?: string) => key?.trim().toLowerCase() === name.trim().toLowerCase()
  const actual = a.classes
    .filter(
      (c) =>
        (c.name === 'Cleric' && [c.choices?.Domain, c.choices?.['Second domain']].some(same)) ||
        (c.name === 'Druid' && c.choices?.Bond === 'Domain' && same(c.choices?.Domain)) ||
        (activeSpecs(c).includes('Cleric Domains') && same(c.choices?.['Cleric Domains'])),
    )
    .reduce((v, c) => v + c.level, 0)
  return (
    actual +
    (h.slots.some((s) => s.active && s.name === 'Divine Portfolio' && same(s.choice)) ? h.level : 0)
  )
}
const descriptions: Record<string, [string, string, string]> = {
  Academia: [
    'Class level for item creation and rituals',
    'Bonus secret and spell points',
    '+2 mental ability',
  ],
  Astrology: ['Light sphere', 'Celestial auras', '+5 levels for celestial auras'],
  'Black Magic': [
    'Oracle curse · spell point substitution',
    'Curses',
    'Grand witch hex · casting modifier replaces INT',
  ],
  Charlatanism: ['Versatile performance', 'Guile', '+6 to a skill check with guile'],
  Combat: [
    'Martial tradition or equipment · ½ level as fighter for combat feat prerequisites',
    'Arcane Pool',
    '+2 physical ability',
  ],
  Covenant: ['Cleric aura and opposite alignment detection', 'Covenant', 'd8 healing, harm and channel'],
  Dreamwalker: ['Dreamspace', 'Merge dreams', 'Merge dreams without spending a spell point'],
  Exorcism: ['Knowledge to identify · see sanctions', 'Sanctions', 'Sanction defense'],
  'Font Of Inspiration': ['Divination sphere', 'Inspiration', '+2 casting ability'],
  Fortune: ['Fate sphere', 'Fortune dice', 'Low fortune die recovery'],
  'Green Magic': [
    'Wild empathy and woodland stride',
    'Animal Companion',
    'Companion SR 31 and summoning',
  ],
  Herbology: ['Distill Compound', 'Concoctions', 'Maximized healing and poison'],
  Lamentation: ['Banshee’s Sotto Voce', 'Miseries', 'Banshee form'],
  Magonian: ['Reduced weather severity', 'Attunement', 'Swift activation'],
  Spiritualism: ['Untrained Knowledge · roll twice', 'Spirit allies', 'Swift channeling'],
  Technomancer: ['Technomancy or Tinker', 'Construct channel', 'Accelerated activation'],
  'Tempest-Tost': ['Weather sphere', 'Volatile states', 'All states once per day'],
  'Temporal Traveler': ['Time sphere', 'Insight', 'Take 20 on Knowledge'],
  Tinker: ['Rogue trapfinding', 'Gadgets', '+2 mental ability'],
  Transmuter: ['Class level for create effects', 'Transmutation', 'Spell point exchanges'],
  Umbral: ['Stealth and Disguise', 'Shadowstuff', 'One permanent illusion'],
}
const extras: Record<string, string> = {
  'Black Magic': 'Curses',
  Charlatanism: 'Extra Guile',
  Combat: 'Extra Arcane Pool',
  Covenant: 'Extra Healing',
  'Font Of Inspiration': 'Extra Inspiration',
  Herbology: 'Extra Concoctions',
  Magonian: 'Extra Attunement',
  Spiritualism: 'Extra Spirit',
}
export function hedgePools(a: Actor, cam: number) {
  if (!hedgeClass(a)) return []
  const h = hedge(a),
    l = h.level
  return h.access.flatMap((p) => {
    const full = h.full.includes(p),
      extra = h.count(extras[p])
    if (!full && !extra) return []
    const name = descriptions[p][1]
    let max = full ? 3 + Math.floor(l / 2) : 0
    if (p === 'Combat') {
      const m = training(a, 'Magus')
      max = full ? 3 + Math.floor((l + m) / 2) : 0
    } else if (p === 'Exorcism') max = 4 + cam + 2 * (l - 1)
    else if (p === 'Technomancer') max = 3 + cam
    else if (p === 'Temporal Traveler') max = Math.max(1, cam)
    else if (p === 'Umbral')
      max =
        (training(a, 'Fey Adept') ? Math.max(cam, 3) : 3) +
        Math.floor((l + training(a, 'Fey Adept')) / 2)
    else if (!extras[p] && !['Fortune', 'Lamentation', 'Transmuter'].includes(p)) return []
    max += extra * (p === 'Covenant' ? 4 : 2)
    return [{ path: p, name, max: Math.max(0, max), key: 'Pool ' + h.id + ' ' + name }]
  })
}
export function hedgePowers(a: Actor, cam = 0) {
  const out: Power[] = []
  if (!hedgeClass(a) && !a.features.some((f) => f.name === 'Dreamwalking Initiate')) return out
  const h = hedge(a),
    l = h.level,
    pools = hedgePools(a, cam)
  const push = (key: string, name: string, scope: string, props: Partial<Power> = {}) =>
    out.push({
      id: (h.id || 'Dreamwalking') + '/' + key,
      name,
      scope,
      source: 'Hedgewitch',
      level: l,
      ...props,
    })
  const rogue = training(a, 'Rogue') + training(a, 'Unchained Rogue')
  for (const p of h.access) {
    const [benefit, power, mastery] = descriptions[p],
      url = hedgeLink(paths[p].anchor)
    const full = h.full.includes(p),
      pool = pools.find((x) => x.path === p)
    const settings = h.settings.filter((x) => x.path === p && x.active).map((x) => x.choice)
    push(p + ' benefit', p, benefit, {
      choice: settings.join(' · '),
      url,
      ...(p === 'Black Magic' ? { level: h.oracle } : {}),
    })
    if (!full && !pool) continue
    const resource = pool ? { pool: pool.key, uses: pool.max } : {}
    const fields = { ...resource, url, source: p }
    if (p === 'Covenant') {
      if (h.energy) {
        const info = {
          ...fields,
          dice: Math.max(1, Math.floor(l / 2)),
          die: l >= 20 && full ? 8 : 6,
          choice: h.energy,
        }
        push(
          p,
          h.energy === 'Positive' ? 'Lay on Hands' : 'Touch of Corruption',
          'For qualifying for and using modifying feats only',
          info,
        )
        push(p + ' channel', 'Channel Energy', 'Cleric channel · 30 ft · symbol required · Will half', {
          ...info,
          cost: 2,
          dc: 10 + Math.floor(l / 2) + cam,
        })
      }
    } else if (p === 'Green Magic')
      push(p, power, 'Druid progression · starting INT ≥ 6' + (l >= 20 ? ' · SR 31' : ''), fields)
    else if (p === 'Charlatanism')
      push(
        p,
        power,
        'Skill bonus +' +
          (l >= 20 && full ? 6 : l >= 10 ? 4 : 2) +
          ' or sneak attack within 30 ft against flat-footed or denied DEX · stacks with other sneak attack dice',
        { ...fields, dice: Math.ceil((l + rogue) / 2) },
      )
    else if (p === 'Combat')
      push(
        p,
        power,
        'Swift · +' +
          Math.min(5, 1 + Math.floor((l - 1) / 4)) +
          ' weapon enhancement · 1 minute · combine Magus levels for pool size only',
        fields,
      )
    else if (p === 'Tinker')
      push(p, power, 'Technician gadgets only · casting modifier replaces INT', {
        ...fields,
        level: l + training(a, 'Technician'),
      })
    else if (p === 'Black Magic' || p === 'Technomancer')
      push(
        p,
        power,
        p === 'Black Magic' ? 'Standard · 30 ft · Will negates' : 'Constructs · additive feats only',
        { ...fields, dc: 10 + Math.floor(l / 2) + cam },
      )
    else push(p, power, 'Path power', { ...fields, level: p === 'Astrology' && l >= 20 ? l + 5 : l })
    if (l >= 20 && full) push(p + ' mastery', p + ' mastery', mastery, { url })
  }
  for (const s of h.slots.filter((s) => s.active && s.name !== 'Acolyte Dreaming')) {
    let level = l,
      scope = s.path || 'General secret'
    if (s.name === 'Academic Training')
      scope = 'Wizard level for arcane discovery prerequisites and effects only'
    if (s.name === 'Celestial Revelation')
      scope = 'Heavens, lunar or solar · oracle level for revelation prerequisites and effects'
    if (s.name === 'Temporal Mastery')
      scope =
        'Time · oracle level for revelation prerequisites and effects · casting modifier replaces CHA'
    if (s.name === 'Trickery') {
      level += rogue
      scope = 'Rogue talent effects only · stacks with rogue'
    }
    if (s.name === 'Advanced Rogue Talent') scope = 'Advanced rogue talent effects only'
    if (s.name === 'Magus Arcana')
      scope = 'Arcana prerequisites and effects only · casting modifier replaces INT'
    if (s.name.endsWith('Hexcrafter')) scope = 'Hex effects only · casting modifier replaces INT or WIS'
    if (s.name === 'Divine Portfolio' || s.name === 'Greater Divinity') {
      level = domainLevel(a, s.choice, h)
      const same = level > l
      scope =
        (same
          ? 'Combined levels for this domain'
          : s.name === 'Divine Portfolio'
            ? 'First power only'
            : 'Higher powers') + ' · casting modifier replaces WIS'
    }
    if (s.name === 'Volatile Mood') scope = 'Tempest-Tost · first state abilities only'
    if (s.name === 'Familiar') scope = 'Wizard familiar progression · stacks with familiar classes'
    push(s.key, s.name === 'Animal Companion' ? 'Animal Companion advancement' : s.name, scope, {
      choice: s.choice,
      level,
      url: s.url,
    })
  }
  if (h.initiate || h.count('Acolyte Dreaming')) {
    const n = Number(h.initiate) + h.count('Acolyte Dreaming')
    push('Dreaming', 'Acolyte Dreaming', 'Dreamwalker power · ' + n + ' of 3 selections', {
      level: n >= 3 && h.hd >= 13 ? 13 : n >= 2 && h.hd >= 5 ? 5 : 1,
      url: hedgeLink(28),
    })
  }
  return out
}
