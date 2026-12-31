import type { Actor } from './model.ts'
import {
  archetypes,
  archetypeTrades,
  bonusBattleForms,
  formArchetypeIssue,
  formLimit,
  picks,
  cohortKind,
  limits,
  freeFormSlots,
  cardTitle,
} from './roster.ts'
import spheres from './spheresData.json' with { type: 'json' }
import { sphereLevel } from './progression.ts'
import { knownSpheres } from './play.ts'
import { sphereTraining } from './training.ts'

export type Feature = Actor['features'][number]
export const short = (f: Feature) => f.name.split(' (')[0]
const elements = ['Acid', 'Cold', 'Electricity', 'Fire']
export const alignments = ['Anarchic', 'Axiomatic', 'Celestial', 'Fiendish']
export const implementSpheres = Object.keys(spheres).filter(
  (n) => spheres[n as keyof typeof spheres].kind === 'Magic',
)
const options: Record<string, string[]> = {
  'Aligned Creature': ['Good', 'Evil', 'Lawful', 'Chaotic'],
  'Altered Size': ['Increase', 'Decrease'],
  'Avian Creature': ['Wings', 'Magical flight'],
  'Draconic Creature': elements,
  'Explosive Companion': elements,
  'Elemental Creature': elements,
  'Extra Limbs': ['Head', 'Two arms', 'Two legs', 'Tail'],
  'Infectious Creature': [
    'Blinding sickness',
    'Bubonic plague',
    'Cackle fever',
    'Filth fever',
    'Leprosy',
    'Mindfire',
    'Red ache',
    'Shakes',
    'Slimy doom',
  ],
  'Monstrous Attacks': ['Constrict', 'Grab', 'Lunge', 'Pull', 'Poison', 'Trip'],
  'Muensterous Companion': ['Cheese Body', 'Dangerously Cheesy', 'Spray Fondue'],
  'Natural Aspect': [
    'Fast healing',
    'Leaping attack',
    'Pounce',
    'Rend',
    'Rock catching',
    'Rock throwing',
    'Trample',
  ],
  'Resistant Creature': [...elements, 'Sonic'],
  'Sanguine Creature': ['Bleed', 'Blood Drain', 'Thirst'],
  'Stinking Companion': ['Nauseating Spray', 'Stench'],
  'Planar Creature': alignments,
  'Implement Bearer': implementSpheres,
}
export const regenerationDamage = [
  'Acid',
  'Bludgeoning',
  'Cold',
  'Electricity',
  'Fire',
  'Negative energy',
  'Piercing',
  'Positive energy',
  'Slashing',
]
export function regenerationOptions(forms: Feature[]) {
  const resisted = forms.filter((f) => short(f) === 'Resistant Creature').map((f) => f.choices?.Option)
  const planarForm = forms.find((f) => short(f) === 'Planar Creature')
  if (
    planarForm &&
    (forms.filter((f) => short(f) === 'Planar Creature').length > 1 ||
      ['Benefit', 'Second'].some((n) => planarForm.choices?.[n] === 'Resistance'))
  ) {
    const index = options['Planar Creature'].indexOf(planarForm.choices?.Option || '')
    resisted.push(
      ...([['Acid', 'Electricity'], [], ['Acid', 'Cold', 'Electricity'], ['Cold', 'Fire']][index] ?? []),
    )
  }
  return regenerationDamage.filter((n) => !resisted.includes(n))
}
export const planar = ['Damage reduction', 'Resistance', 'Saving throws', 'Aligned attacks']
export const natural: Record<
  string,
  { die: number; pair?: boolean; secondary?: boolean; limb?: string }
> = {
  Bite: { die: 6, limb: 'Head' },
  Claws: { die: 4, pair: true, limb: 'Two arms' },
  Gore: { die: 6, limb: 'Head' },
  Hooves: { die: 4, pair: true, secondary: true, limb: 'Two legs' },
  Pincers: { die: 6, pair: true, secondary: true, limb: 'Two arms' },
  Slams: { die: 4, pair: true, limb: 'Two arms' },
  Sting: { die: 4, limb: 'Tail' },
  'Tail slap': { die: 6, secondary: true, limb: 'Tail' },
  Talons: { die: 4, pair: true, limb: 'Two legs' },
  Tentacle: { die: 4, secondary: true },
  'Wing buffets': { die: 4, pair: true, secondary: true, limb: 'Wings' },
}
export function formBody(c: Actor) {
  if (c.details.Source !== 'Leadership') return c
  return { ...c, details: { ...c.details, Form: c.details.Body, Archetype: '', ExtraArchetypes: '' } }
}
export function baseAttacks(c: Actor) {
  const key = c.details.Form
  if (archetypeTrades(c).traded) return []
  switch (key) {
    case 'Avian':
      return ['Bite', 'Talons']
    case 'Biped':
      return ['Slams']
    case 'Ooze':
      return ['Slam']
    case 'Orb':
      return c.details.Orb ? [c.details.Orb] : []
    case 'Quadruped':
    case 'Vermin':
      return ['Bite']
    case 'Serpentine':
      return ['Bite', 'Tail slap']
    default:
      return []
  }
}
export function bestialOptions(c: Actor, forms: Feature[]) {
  const form = c.details.Form
  const limbs: Record<string, number> = {
    Head: Number(!!form && !['Ooze', 'Orb'].includes(form)),
    'Two arms': Number(form === 'Biped'),
    'Two legs':
      form === 'Vermin'
        ? Number(c.details.Legs || 6) / 2
        : form === 'Quadruped'
          ? 2
          : Number(['Avian', 'Biped'].includes(form)),
    Tail: 0,
    Wings: Number(form === 'Avian'),
  }
  for (const f of forms) {
    const v = f.choices?.Option
    if (short(f) === 'Extra Limbs' && v && Object.hasOwn(limbs, v)) limbs[v]++
    if (short(f) === 'Avian Creature' && v !== 'Magical flight') limbs.Wings = 1
  }
  const legs = limbs['Two legs']
  for (const name of [
    ...baseAttacks(c),
    ...forms.filter((f) => short(f) === 'Bestial').map((f) => f.choices?.Option),
  ]) {
    if (!name) continue
    const limb = natural[name]?.limb
    if (limb && !(form === 'Orb' && name === c.details.Orb))
      limbs[name === 'Claws' && !limbs[limb] ? 'Two legs' : limb]--
  }
  return Object.keys(natural).filter((n) => {
    const limb = natural[n].limb
    if (n === 'Claws' && legs >= 2 && limbs['Two legs'] > 0) return true
    return !limb || (limbs[limb] > 0 && (n !== 'Hooves' || legs >= 2))
  })
}
export function formOptions(a: Actor, c: Actor, f: Feature, all: Feature[]) {
  const name = short(f)
  const others = all.filter((x) => x.id !== f.id)
  if (name === 'Bestial') return bestialOptions(formBody(c), others)
  if (name === 'Superior Senses') {
    const list = ['Darkvision', 'Low-light vision', 'Scent']
    const known = knownSpheres(a)
    for (const [s, opt] of Object.entries({
      Dark: 'See in darkness',
      Life: 'Lifesense',
      Mind: 'Thoughtsense',
      Telekinesis: 'Touchsight',
    }))
      if (known.includes(s)) list.push(opt)
    for (const pack of sphereTraining(a).find((r) => r.sphere === 'Nature')?.packages ?? []) {
      const extra: Record<string, string[]> = {
        Earth: ['See through earth', 'Tremorsense'],
        Fire: ['See through smoke'],
        Metal: ['Scent metal'],
        Plant: ['See through plants'],
        Water: ['See through fog'],
      }
      list.push(...(extra[pack] ?? []))
    }
    return list
  }
  const list = Object.hasOwn(options, name) ? options[name] : []
  if (
    ['Natural Aspect', 'Resistant Creature', 'Stinking Companion', 'Sanguine Creature'].includes(name)
  ) {
    const chosen = others.filter((t) => short(t) === name).map((t) => t.choices?.Option)
    return list.filter((n) => !chosen.includes(n) && (n !== 'Thirst' || chosen.includes('Blood Drain')))
  }
  return list
}
function prerequisite(a: Actor, c: Actor, name: string, forms: Feature[]) {
  if (
    !/^(Greater Healing|Regenerating Companion|Vanishing Companion|Greater Altered Size|Swarm Companion)/.test(
      name,
    )
  )
    return ''
  const leader = c.details.Source === 'Leadership'
  const cl = leader ? limits(a).dip : sphereLevel(a, 'Conjuration')
  const required = (level: number) =>
    cl < level
      ? 'Requires ' +
        (leader ? 'Diplomacy ranks ' : 'Conjuration caster level ') +
        level +
        ' (currently ' +
        cl +
        ').'
      : ''
  if (name.startsWith('Greater Healing') || name.startsWith('Regenerating Companion')) {
    if (!forms.some((f) => short(f) === 'Natural Aspect' && f.choices?.Option === 'Fast healing'))
      return 'Requires Natural Aspect with Fast healing.'
    if (name.startsWith('Regenerating Companion')) return required(10)
    const table = spheres.Conjuration.companion
    const hd = leader
      ? Math.min(limits(a).individual, c.nums['Cohort HD'] || Infinity)
      : Number(table[Math.min(table.length - 1, Math.floor(cl))]?.[1])
    return hd >= 3 ? '' : 'Requires at least 3 companion HD.'
  }
  if (name.startsWith('Vanishing Companion'))
    return (
      required(10) ||
      (forms.some((f) => short(f) === 'Camouflaged Companion') ? '' : 'Requires Camouflaged Companion.')
    )
  if (!forms.some((f) => short(f) === 'Altered Size'))
    return 'Requires an active Altered Size on this companion.'
  return name.startsWith('Greater') ? required(15) : ''
}
export function advancedForm(a: Actor, c: Actor, name: string, forms: Feature[]) {
  return !prerequisite(a, c, name, forms)
}
// Calculate explanations and active forms in the same pass. Saved assignments
// can become eligible again when an archetype, purchase or prerequisite returns.
export function resolveForms(a: Actor, c: Actor, cards: Actor[] = [c]) {
  const inactive: Record<string, string> = Object.create(null)
  const leader = c.details.Source === 'Leadership'
  const eligible = c.details.Source === 'Conjuration' || (leader && cohortKind(a, c) === 'Exotic')
  const purchases = leader ? [] : picks(a, 'Conjuration')
  const active: Feature[] = []
  const seen = new Set<string>()
  const arch = archetypes(c)
  const slots = freeFormSlots(c, a, cards)
  function issue(f: Feature) {
    if (!eligible) return 'Requires a Conjuration companion or an exotic cohort.'
    if (!/\((form|type)\)/.test(f.name)) return 'Choose a Conjuration form or type talent.'
    const problem = formArchetypeIssue(c, f.name)
    if (problem) return problem
    const id = f.choices?.Purchase
    if (id) {
      if (seen.has(id)) return 'This purchase is already used by another pick on this card.'
      if (!purchases.some((p) => p.id === id && p.name === f.name)) {
        const original = a.features.find((p) => p.id === id)
        if (original?.archived) return 'The hero’s purchase is archived. Restore it in Abilities.'
        if (original?.name === f.name)
          return 'The linked Conjuration talent is unavailable. Check its source on the hero.'
        return (
          'The linked purchase is missing. Relearn ' +
          short(f) +
          ' in Spheres or link an available pick.'
        )
      }
      const owner = cards.findIndex(
        (card) =>
          !card.details.Parked &&
          card.details.Source === 'Conjuration' &&
          card.features.some((t) => !t.archived && t.choices?.Purchase === id && t.name === f.name),
      )
      if (owner >= 0 && cards[owner].id !== c.id)
        return 'Already assigned to ' + cardTitle(cards[owner], owner) + '. Release it there first.'
      seen.add(id)
    } else if (f.category === 'Companion talent' && !slots.allowed.has(f.id)) {
      if (slots.missingDragon) return 'Draconic Debtor reserves a free pick for Draconic Creature.'
      if (leader)
        return 'No free form pick remains. Strange Bedfellows permits trading a feat with GM approval.'
      if (arch.includes('Mage') && short(f) !== 'Magical Companion')
        return (
          'Mage reserves its free pick for Magical Companion. Learn ' +
          short(f) +
          ' in the hero’s Conjuration sphere to assign a paid copy.'
        )
      return (
        'No free form picks remain. Learn ' +
        short(f) +
        ' in the hero’s Conjuration sphere or free up a pick.'
      )
    }
    if (active.filter((t) => t.name === f.name).length >= formLimit(f.name, c))
      return 'This companion has reached the repeat limit for ' + short(f) + '.'
    if (f.name.includes('(type)')) {
      const existing = active.find((t) => t.name.includes('(type)') && t.name !== f.name)
      if (existing) return 'A companion can only have one type. Remove ' + existing.name + ' first.'
    }
    return ''
  }
  for (const f of c.features) {
    if (f.archived || (f.category !== 'Companion talent' && !/\((form|type)\)/.test(f.name))) continue
    const reason = issue(f)
    if (reason) inactive[f.id] = reason
    else active.push(f)
  }
  // Resolve prerequisites after purchases to allow any selection order.
  const limbs = active.filter((f) => short(f) !== 'Bestial')
  const body = formBody(c)
  const forms = active.filter((f) => {
    const reason = prerequisite(a, c, f.name, active)
    if (reason) inactive[f.id] = reason
    else if (short(f) === 'Bestial' && f.choices?.Option) {
      if (!bestialOptions(body, limbs).includes(f.choices.Option))
        inactive[f.id] = 'This attack needs a compatible unused limb.'
      else limbs.push(f)
    }
    return !inactive[f.id]
  })
  // These are actual form benefits for prerequisites and combat, but never
  // occupy a free slot, consume a PC purchase or get saved as an editable pick.
  const count = bonusBattleForms(c)
  const name = 'Battle Creature (form)'
  const bonusForms: Feature[] = Array.from({ length: count }, (_, i) => ({
    name,
    id: c.id + '/battle/' + i,
    source: count === 2 ? 'Warrior' : 'Martial Companion',
    category: 'Companion talent',
    wiki: spheres.Conjuration.url + '#' + spheres.Conjuration.talents[name],
    book: '',
    notes: '',
    sphere: '',
    budget: '',
    cost: 0,
    archived: false,
    level: '',
    modifiers: [],
  }))
  return { forms: [...bonusForms, ...forms], bonusForms, inactive }
}
export function activeForms(a: Actor, c: Actor, cards: Actor[] = [c]) {
  return resolveForms(a, c, cards).forms
}
export function planarBenefits(v: string, hd: number, picks: string[], twice = false) {
  const k = alignments.indexOf(v),
    fifth = Math.floor(hd / 5),
    half = Math.floor(hd / 2)
  if (k < 0) return 'Choose a planar alignment'
  const benefits = [
    'DR ' + (2 + fifth) + '/' + ['lawful', 'chaotic', 'evil', 'good'][k],
    [
      'Acid, electricity, sonic resistance ',
      'DR vs nonlethal ',
      'Acid, cold, electricity resistance ',
      'Cold, fire resistance ',
    ][k] + half,
    '+' + (1 + fifth) + ' vs ' + ['mind-affecting', 'death', 'disease', 'poison'][k],
    ['Chaotic', 'Lawful', 'Good', 'Evil'][k] + ' attacks vs DR',
  ]
  return v + ' · ' + benefits.filter((_, i) => twice || picks.includes(planar[i])).join(' · ')
}
export function formNotes(forms: Feature[], hd: number, con: number, manifested = false) {
  const notes: string[] = []
  const half = Math.floor(hd / 2),
    third = Math.floor(hd / 3),
    fifth = Math.floor(hd / 5),
    dc = 10 + half + con
  const seen = new Set<string>()
  for (const f of forms) {
    const name = short(f),
      v = f.choices?.Option || 'choose option',
      twice = forms.filter((x) => x.name === f.name).length > 1
    if (seen.has(name) && formLimit(f.name) === 2) continue
    seen.add(name)
    switch (name) {
      case 'Constructed':
        notes.push(
          twice
            ? 'Heavy fortification · DR ' + (3 + third) + '/— · no breathing'
            : 'Moderate fortification · DR ' + (2 + third) + '/adamantine',
        )
        break
      case 'Fey Companion':
        notes.push(
          'DR ' +
            (twice ? 3 + third : 2 + fifth) +
            '/cold iron · +' +
            (twice ? 1 + third : 1 + fifth) +
            (twice ? ' vs illusions and mind-affecting' : ' vs charm and sleep'),
        )
        break
      case 'Ooze Companion':
        notes.push(twice ? 'Heavy fortification · engulf' : 'Moderate fortification')
        break
      case 'Plant Creature':
        notes.push(
          'Low-light vision · ' +
            (twice
              ? 'immune to paralysis, poison, polymorph, sleep and stunning · +' +
                (2 + half) +
                ' vs mind-affecting'
              : '+' + (2 + half) + ' vs paralysis, poison, polymorph, sleep and stunning'),
        )
        break
      case 'Undead Creature':
        notes.push(
          'Negative energy healing · channel resistance +' +
            (2 + half) +
            ' · ' +
            (twice ? 'immune' : '+' + (2 + half) + ' saves') +
            ' vs disease, exhaustion, fatigue, paralysis, poison, sleep and stunning',
        )
        break
      case 'Aberrant Companion':
        notes.push(
          'Darkvision 60 ft · low-light vision · +' +
            (1 + (twice ? third : fifth)) +
            ' vs divination and compulsion' +
            (twice ? ' · all-around vision' : ''),
        )
        break
      case 'Planar Creature':
        notes.push(planarBenefits(v, hd, [f.choices?.Benefit || '', f.choices?.Second || ''], twice))
        break
      case 'Resistant Creature':
        notes.push(v + ' resistance ' + (5 + hd))
        break
      case 'Spell-Warded Companion':
        notes.push('SR ' + (10 + hd) + ' except vs summoner')
        break
      case 'Roguish Creature':
        notes.push('Sneak attack +' + (1 + Math.floor(hd / 7)) + 'd6')
        break
      case 'Draconic Creature':
        notes.push(
          (f.choices?.Shape || 'Choose shape') +
            ' · ' +
            Math.max(1, half) +
            'd8 ' +
            v +
            ' · Reflex DC ' +
            dc +
            ' half · recharge 1d4 rounds',
        )
        break
      case 'Regenerating Companion':
        notes.push(
          'Regeneration bypass · ' +
            ['First', 'Second']
              .map(
                (k) =>
                  regenerationOptions(forms).find((n) => n === f.choices?.[k]) || 'choose damage type',
              )
              .join(' or '),
        )
        break
      case 'Sanguine Creature':
        notes.push(
          v === 'Bleed'
            ? (f.choices?.Attack || 'Choose attack') +
                ' · bleed ' +
                ['1d2', '1d3', '1d4', '1d6', '1d8', '1d10', '1d12'][Math.min(6, Math.floor(hd / 4))]
            : v === 'Blood Drain'
              ? 'Blood drain · ' + ['1', '1d2', '1d3', '1d4', '1d6', '1d8'][Math.min(5, fifth)] + ' Con'
              : v,
        )
        break
      case 'Water Being':
        notes.push('Breathe underwater · aquatic blindsense ' + (15 + half * 5) + ' ft')
        break
      case 'Extreme Situations':
        notes.push('Protected from environmental heat and cold')
        break
      case 'Vanishing Companion':
        notes.push('Hide while observed')
        break
      case 'Mount':
        notes.push('Military saddle · acts on rider’s initiative')
        break
      case 'Crafting Creature':
        notes.push(
          'Craft and Profession class skills · cooperative crafting with your caster’s Craft ranks and item creation feats',
        )
        break
      case 'Camouflaged Companion':
        notes.push(
          'Stealth · ' + hd + ' free ranks · +' + (1 + half) + ' circumstance while camouflaged',
        )
        break
      case 'Magic Vessel':
        notes.push('Telepathic spell point transfer')
        break
      case 'Muensterous Companion':
        notes.push(v)
        break
      case 'Earth Creature':
        notes.push('Tremorsense ' + (10 + half * 5) + ' ft')
        break
      case 'Shocking Creature':
        notes.push('Melee touch · ' + (1 + half) + 'd8 electricity')
        break
      case 'Explosive Companion':
        notes.push(
          'At 0 HP · ' +
            hd +
            'd6 ' +
            v +
            ' · ' +
            5 * (1 + fifth) +
            ' ft · Reflex vs summoner’s Conjuration DC',
        )
        break
      case 'Aligned Creature':
        notes.push(v + ' · smite opposite ' + (1 + Math.floor(hd / 7)) + '/day')
        break
      case 'Magic Attacks':
        notes.push(
          'Bypass DR · magic' +
            (hd >= 7 ? ', silver, cold iron' : '') +
            (hd >= 14 ? ', adamantine' : ''),
        )
        break
      case 'Natural Aspect':
        notes.push(
          v === 'Fast healing'
            ? (forms.some((x) => short(x) === 'Regenerating Companion')
                ? 'Regeneration '
                : 'Fast healing ') +
                (1 + (forms.some((x) => short(x) === 'Greater Healing') ? third : 0))
            : v,
        )
        break
      case 'Monstrous Attacks':
        notes.push(v + ' · ' + (f.choices?.Attack || 'Choose attack'))
        break
      case 'Infectious Creature':
      case 'Stinking Companion':
        notes.push(v + ' · Fort DC ' + dc)
        break
      case 'Web Spinner':
        notes.push('Web · 50 ft · escape DC ' + dc)
        break
      case 'Superior Senses': {
        const cost = ['See in darkness', 'Tremorsense'].includes(v)
          ? 1
          : ['Lifesense', 'Thoughtsense', 'Touchsight'].includes(v)
            ? 2
            : 0
        notes.push(v + (cost ? ' · optional +' + cost + ' SP per summon' : ''))
        break
      }
      case 'Willful Companion':
        notes.push('Roll Will twice, keep higher')
        break
      case 'Animal Creature':
        notes.push('Scent')
        break
      case 'Raging Companion':
        notes.push('Rage · ' + Math.max(con, hd) + ' rounds/day')
        break
      case 'Shadow Creature':
        if (manifested) {
          notes.push('Manifested · full damage to and from corporeal creatures')
          break
        }
        notes.push(
          'Darkvision 60 ft · low-light vision · half damage from corporeal sources and to corporeal targets',
        )
        break
      case 'Ravenous Creature':
        notes.push('Swallow whole · 1d6 bludgeoning' + (third ? ' + ' + third + 'd6 acid' : ''))
        break
      case 'Sanguine Creature':
        notes.push(
          v === 'Bleed' ? 'Bleed 1d' + [2, 3, 4, 6, 8, 10, 12][Math.min(6, Math.floor(hd / 4))] : v,
        )
        break
    }
  }
  return [...new Set(notes)]
}
