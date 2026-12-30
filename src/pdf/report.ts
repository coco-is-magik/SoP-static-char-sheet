// Build the print snapshot with the same rule functions as the live sheet.
// Only human-readable labels leave this module. Never print storage keys or IDs.
import { traditionPicks } from '../traditionPicks.ts'
import { castingChoiceLabel } from '../castingChoices.ts'
import { innateCurse } from '../innateCurse.ts'
import { shallowReactive } from 'vue'
import {
  type Sheet,
  type Actor,
  type Stat,
  abilities,
  abilityMod,
  abilityScore,
  racialScore,
  signed,
  nameOf,
  level,
  withRules,
  stat,
  effectiveSize,
  sizeSummary,
  hitPoints,
  movement,
  knownLanguages,
  skillAbility,
  skillTotal,
  skillParts,
  combatText,
  bio,
  wealth,
  load,
  currency,
  assets,
  effectiveGear,
  weight,
  round,
  spent,
  earned,
  wikiLink,
} from '../model.ts'
import { alignment, focusTerms } from '../oaths.ts'
import { oathboundCasting, permanentSeverance, strainStatus } from '../strain.ts'
import { oathLedger } from '../oathLedger.ts'
import { persistentEffects } from '../persistentEffects.ts'
import { creditLabel } from '../oaths.ts'
import {
  casting,
  castingAbility,
  castingChoices,
  bab,
  featureActive,
  grants,
  sphereLevel,
  sphereActive,
} from '../progression.ts'
import { attacks, knownSpheres } from '../play.ts'
import { pins, resources } from '../playTools.ts'
import { scaledPowers } from '../classPowers.ts'
import { combatActions } from '../combatActions.ts'
import { actionText } from './actions.ts'
import { moves, duration, running, effectText, equipped, describe } from '../effects.ts'
import { defensiveReport } from '../defenses.ts'
import { displayedGrants, featureLabel } from '../acquisitions.ts'
import { racialMap, senses, campaignTraitSlot } from '../traits.ts'
import { skillRanks, sphereTraining } from '../training.ts'
import { skillClassValue, rankBudget, enabledRules, tradeReport } from '../rules.ts'
import { vocation } from '../vocation.ts'
import { companionStats } from '../companions.ts'
import { archetypes, cardTitle, requiresSetup } from '../roster.ts'
import { trainingActor } from '../cardTraining.ts'
import { sphereData } from '../actionRules.ts'

export type PdfOptions = { companions: boolean; notes: boolean }
export type Entry = { label: string; value?: string; text?: string; url?: string; portrait?: string }
export type Group = { title: string; rows: Entry[]; keepTogether?: boolean }
export type Metric = [string, string]
const join = (...values: (string | number | false | undefined)[]) => values.filter(Boolean).join(' · ')
const pair = (label: string, value: string | number): Entry => ({ label, value: String(value) })
const group = (title: string, rows: Entry[]): Group => ({
  title,
  rows: rows.filter((r) => r.label.trim() || r.text?.trim() || r.value?.trim()),
})
const fields = (a: Actor, names: string[]) =>
  names.filter((n) => a.details[n]).map((n) => pair(n, a.details[n]))
const notes = (a: Actor) => a.notes.map((n) => ({ label: n.name, text: n.notes }))
const manualAttacks = (a: Actor) =>
  a.attacks.map((t) => ({
    label: t.name,
    url: t.wiki,
    value: t.bonus,
    text: join(t.damage, t.type, t.critical, t.range, t.ammo && 'Ammo ' + t.ammo, t.notes),
  }))
const effects = (a: Actor) =>
  a.conditions.filter(running).map((e) => ({
    label: e.name,
    value: duration(e),
    text: join(e.source, ...e.modifiers.map((m) => effectText(a, m)), e.notes),
  }))
function skills(a: Actor) {
  const adjustment = vocation(a).adjustments
  return a.skills
    .filter((s) => s.name.trim())
    .map((s) => {
      const ab = skillAbility(a, s, adjustment)
      const parts = skillParts(a, s)
      const ranks = skillRanks(a, s.name, s.ranks)
      const training = skillClassValue(a, s)
      return {
        name: s.name,
        ability: ab.ability,
        mod: signed(ab.mod),
        total: signed(skillTotal(a, s, ab, parts, ranks.total)),
        ranks: ranks.total,
        free: ranks.sphere,
        training,
        other: parts.misc - parts.penalty,
        manual: s.override !== '',
      }
    })
}
function inventory(a: Actor) {
  return a.items.map((i) => {
    const bag = a.containers.find((b) => b.id === i.container)
    const gear = effectiveGear(a, i)
    const location = i.stored || bag?.stored ? 'Stored' : equipped(a, i) ? 'Equipped' : 'Carried'
    return {
      label: i.name + ' ×' + i.qty,
      value: weight(a, i) + ' lb   /   ' + round(gear.value * i.qty) + ' gp',
      url: i.wiki,
      text: join(
        location,
        bag?.name,
        i.location,
        i.slot,
        gear.label,
        i.charges && 'Charges ' + i.charges,
        i.details,
        ...i.modifiers.map(describe),
        i.notes,
      ),
    }
  })
}
function feature(a: Actor, f: Actor['features'][number], source = f.source): Entry {
  const choices = Object.entries(
    f.category === 'Drawback' && /^Oathbound Casting\b/i.test(f.name.trim())
      ? focusTerms(a, f.choices)
      : (f.choices ?? {}),
  ).filter(
    ([key, v]) =>
      v &&
      ![
        'Catalog',
        'TraitSlot',
        'AdventurePath',
        'Pin',
        'CombatAction',
        'Resource',
        'Companion',
        'Cohort',
        'Purchase',
        'Slot',
        'Reviewed',
      ].includes(key) &&
      !/\b[0-9a-f]{8}-[0-9a-f-]{27}\b/i.test(v),
  )
  return {
    label: featureLabel(a, f),
    value: f.level ? 'Lv. ' + f.level : '',
    url: f.wiki,
    text: join(
      source,
      f.book,
      ...choices.map(([k, v]) => castingChoiceLabel(f, k) + ' ' + v),
      ...f.modifiers.map(describe),
      f.notes,
    ),
  }
}
const headings: Record<string, string> = {
  Feat: 'Feats',
  Trait: 'Traits',
  Boon: 'Boons',
  Drawback: 'Drawbacks',
  'Racial ability': 'Racial abilities',
  'Magic talent': 'Magic talents',
  'Skill talent': 'Skill talents',
  'Combat talent': 'Combat talents',
  'Class feature': 'Class features',
}
function classDescription(c: Actor['classes'][number]) {
  const counts = new Map<string, number>()
  for (const { features } of grants(c))
    for (const name of features) counts.set(name, (counts.get(name) ?? 0) + 1)
  return join(...Array.from(counts, ([name, n]) => (n > 1 ? name + ' ×' + n : name)))
}
function abilitiesBySource(a: Actor) {
  const active = a.features.filter((f) => featureActive(a, f) && f.choices?.CombatAction !== 'yes')
  const granted = displayedGrants(a)
  const training = sphereTraining(a)
  const groups: Group[] = []
  const linked = new Set<string>()
  const included = new Set<(typeof granted)[number]>()
  const traditionGroups: Group[] = []
  const groupedSpheres = new Set<string>()
  const d = a.details
  const trade = tradeReport(a)
  const tradeGrants = new Set<(typeof granted)[number]>(
    trade ? [...trade.grants, ...trade.training.flatMap((row) => row.bonuses)] : [],
  )
  const castingState = castingChoices(a)
  for (const kind of ['Magic', 'Combat', 'Skill'] as const) {
    const title = { Magic: 'Casting tradition', Combat: 'Martial tradition', Skill: 'Trade tradition' }[
      kind
    ]
    const name = d[title]
    const rows: Entry[] = []
    if (kind === 'Magic') {
      const ability = castingAbility(a) || d['Casting ability']
      if (ability) rows.push(pair('Casting ability', ability))
      rows.push(...fields(a, ['Caster level', 'Spell engines & implements']))
      for (const f of active) {
        if (f.sphere || f.source === 'Sphere drawback' || !['Boon', 'Drawback'].includes(f.category))
          continue
        linked.add(f.id)
        const entry = feature(a, f, ['General drawback', 'Boon'].includes(f.source) ? '' : f.source)
        const reason = castingState.results.get(f.id)?.reason
        rows.push({
          ...entry,
          label: join(f.category, entry.label),
          text: join(entry.text, reason && 'Inactive · ' + reason),
        })
      }
      rows.push(...curseRows(a), ...castingFocusRows(oathboundCasting(a), a))
    }
    if (kind === 'Combat' && d['Practitioner ability'])
      rows.push(pair('Practitioner ability', d['Practitioner ability']))
    if (kind === 'Skill' && trade) {
      rows.push({ label: join(trade.rank, 'Class skills'), text: trade.skills.join(', ') })
      const selections = [...trade.choices, ...trade.swaps].filter(
        (c) => c.selected && !trade.grants.some((g) => g.name.split(' (')[0] === c.selected),
      )
      for (const c of selections) rows.push(pair(c.label, c.selected))
      for (const sphere of trade.spheres) groupedSpheres.add(sphere)
    }
    for (const g of granted) {
      const match =
        kind === 'Skill'
          ? tradeGrants.has(g)
          : kind === 'Magic'
            ? ['Drawback Feat', 'Bound Creature'].includes(g.source)
            : name && g.source === name + ' · Equipment'
      if (!match) continue
      included.add(g)
      rows.push({
        label: g.name,
        text: join(
          g.category,
          'skillSphere' in g && g.skillSphere !== g.name ? String(g.skillSphere || '') : '',
          g.source !== name + ' · ' + title && g.source,
        ),
        url: 'url' in g ? String(g.url) : '',
      })
    }
    if (kind !== 'Skill') {
      for (const pick of traditionPicks(a, kind)) {
        if (!pick.fixed && d[pick.key] !== 'yes') continue
        const f = active.find((f) => f.id === pick.id)
        if (f) {
          linked.add(f.id)
          rows.push({ ...feature(a, f, pick.fixed ? '' : f.source), label: pick.label })
        } else {
          const s = a.spheres.find((s) => s.id === pick.id)
          if (!s) continue
          groupedSpheres.add(s.name)
          const row = training.find((t) => t.sphere === s.name)
          rows.push({
            label: pick.label,
            url: s.wiki || sphereData[s.name]?.url,
            text: join(...(row?.packages ?? []), ...(row?.links.map((l) => l.selected) ?? []), s.notes),
            value: join(kind === 'Magic' && 'CL ' + sphereLevel(a, s.name), s.dc && 'DC ' + s.dc),
          })
        }
      }
    }
    if (name && !rows.length) rows.push({ label: name === 'Custom' ? 'No components recorded' : name })
    if (rows.length)
      traditionGroups.push({
        ...group(join(title, name && rows[0].label !== name && name), rows),
        keepTogether: true,
      })
  }
  for (const name of knownSpheres(a)) {
    const sphere = a.spheres.find((s) => s.name === name && sphereActive(a, s))
    const data = Object.hasOwn(sphereData, name) ? sphereData[name] : undefined
    const row = training.find((t) => t.sphere === name)
    const bonus = granted.filter((g) => !included.has(g) && 'skillSphere' in g && g.skillSphere === name)
    const own = active.filter(
      (f) => !linked.has(f.id) && a.spheres.some((s) => s.id === f.sphere && s.name === name),
    )
    const shown = groupedSpheres.has(name)
    if (shown && !own.length && !bonus.length && (!sphere?.notes || !trade?.spheres.includes(name)))
      continue
    const description = join(
      !shown && sphere?.grantSource,
      ...(row?.packages ?? []),
      ...(row?.links.map((l) => l.selected) ?? []),
      (!shown || trade?.spheres.includes(name)) && sphere?.notes,
    )
    groups.push(
      group(name + ' sphere', [
        {
          label: data?.kind || sphere?.origin || 'Sphere',
          url: sphere?.wiki || data?.url,
          value: join(
            data?.kind === 'Magic' ? 'CL ' + sphereLevel(a, name) : sphere?.cl && 'CL ' + sphere.cl,
            sphere?.dc && 'DC ' + sphere.dc,
          ),
          text: description,
        },
        ...bonus.map((g) => {
          included.add(g)
          return { label: g.name, text: g.source, url: 'url' in g ? String(g.url) : '' }
        }),
        ...own.map((f) => {
          linked.add(f.id)
          return feature(a, f)
        }),
      ]),
    )
  }
  const other = new Map<string, Entry[]>()
  const append = (category: string, row: Entry) => {
    const title = Object.hasOwn(headings, category) ? headings[category] : category || 'Abilities'
    if (!other.has(title)) other.set(title, [])
    other.get(title)!.push(row)
  }
  for (const f of active) if (!linked.has(f.id)) append(f.category, feature(a, f))
  for (const g of granted)
    if (!included.has(g))
      append(g.category, {
        label: g.name,
        text: g.source,
        value: g.level ? 'Lv. ' + g.level : '',
        url: 'url' in g ? String(g.url) : '',
      })
  return {
    traditionGroups,
    talents: [...other].map(([title, rows]) => group(title, rows)).concat(groups),
  }
}
function castingFocusRows(focus: ReturnType<typeof oathboundCasting>, a: Actor): Entry[] {
  if (!focus) return []
  const rows: Entry[] = [
    {
      label: 'Oathbound Casting · ' + focus.focus,
      value: creditLabel(focus.drawbackCredits),
      url: focus.drawbackUrl,
      text: join(
        focus.restriction,
        focus.vulnerability,
        focus.summary !== focus.focus && focus.summary,
        focus.detail,
      ),
    },
  ]
  if ('severance' in focus) {
    const s = focus.severance
    rows.push({
      label: 'Permanent severance · ' + s.name,
      url: 'https://spheresofpower.wikidot.com/strain#toc' + s.toc,
      text: join(s.effect, s.notes, a.strain.notes),
    })
  }
  return rows
}
function curseRows(a: Actor): Entry[] {
  const curse = innateCurse(a)
  if (!curse) return []
  return [
    {
      label: 'Innate Curse · ' + (curse.name || 'Unselected'),
      url: curse.drawbackUrl,
      value: join(curse.active && !curse.mastery && 'Hindrance only', 'MSB ' + curse.msb),
      text: join(
        curse.issue,
        ...curse.fields.map((f) => f.value && f.key + ' ' + f.value),
        curse.hindrance,
      ),
    },
    ...(curse.mastery
      ? [
          {
            label: 'Curse Mastery',
            value: '+' + curse.spellPoints + ' SP',
            text: curse.benefits.map((b) => b.text).join(' '),
          },
        ]
      : []),
  ]
}
function companion(a: Actor, c: Actor, sheet: Sheet): Group {
  const title = cardTitle(c, sheet.companions.indexOf(c))
  if (requiresSetup(c))
    return group(title, [{ label: c.details.Source, text: 'Awaiting setup', portrait: c.portrait }])
  const p = companionStats(a, c, sheet.companions)
  const calculated = p.featSlots !== null
  const view = shallowReactive(withRules(p.training ? trainingActor(c, p.training) : c, sheet))
  const d = c.details
  const label = join(
    d.Source || d['Creature type'],
    d.Bound && 'Bound creature',
    d.Form,
    d.Race,
    p.size || d.Size,
    ...archetypes(c),
  )
  const rows: Entry[] = [
    {
      label: label || 'Companion',
      value: p.hd ? p.hd + ' HD' : '',
      portrait: c.portrait,
      text: join(
        d.Kind,
        p.squad && 'Squad',
        p.speed,
        p.racialSummary,
        d.Summoned && 'Summoned · ' + d.Summoned,
        d.Defeated && 'Defeated',
      ),
    },
    {
      label: 'HP ' + c.hp + ' / ' + p.hp,
      value: p.temporary ? '+' + p.temporary + ' temp' : '',
      text: join(
        'AC ' + p.ac,
        calculated && 'Touch ' + p.touch,
        calculated && 'Flat-footed ' + p.flat,
        calculated && 'CMD ' + p.cmd,
      ),
    },
    {
      label: 'Saves',
      value: ['Fort', 'Ref', 'Will'].map((name, i) => name + ' ' + signed(p.saves[i])).join('     '),
    },
    {
      label: 'Offense',
      value: join(
        'BAB ' + signed(p.bab),
        calculated && 'CMB ' + signed(p.cmb),
        calculated && 'Initiative ' + signed(p.initiative),
      ),
      text: join(
        !p.squad && 'Melee ' + signed(p.melee),
        !p.squad && 'Ranged ' + signed(p.ranged),
        p.attack,
      ),
    },
    {
      label: 'Abilities',
      text: abilities.map((n, i) => n + ' ' + (p.absent.includes(n) ? '—' : p.scores[i])).join('    '),
    },
  ]
  if (p.casting)
    rows.push(pair('Spell points', c.sp + ' / ' + p.casting.max + ' · CL ' + p.casting.level))
  if (p.training?.practitioner || p.training?.cohort?.practitioner)
    rows.push(pair('Talent save DC', stat(view, 'Talent save DC')))
  if (p.casterFeats.length) rows.push({ label: 'From caster', text: p.casterFeats.join(', ') })
  if (p.notes.length) rows.push({ label: 'Special abilities', text: p.notes.join(' · ') })
  rows.push(...manualAttacks(c))
  const trained = skills(view).filter((s) => s.ranks || s.manual)
  if (trained.length)
    rows.push({ label: 'Trained skills', text: trained.map((s) => s.name + ' ' + s.total).join(', ') })
  rows.push(...fields(c, ['Armor', 'Shield', 'Reference']))
  const sources = abilitiesBySource(view)
  for (const g of [...sources.traditionGroups, ...sources.talents])
    for (const e of g.rows) rows.push({ ...e, label: g.title + ' / ' + e.label })
  rows.push(...effects(view), ...inventory(view), ...notes(c))
  return group(title, rows)
}
// Remove free-form notes before deriving attacks and actions, which can quote them.
function omitNotes(a: Actor) {
  a.notes = []
  a.strain.notes = ''
  for (const rows of [
    a.features,
    a.conditions,
    a.attacks,
    a.items,
    a.spheres,
    a.history,
    a.oaths,
    a.oathBoons,
  ])
    for (const r of rows) r.notes = ''
  for (const f of a.features)
    if (f.choices)
      for (const key of Object.keys(f.choices)) if (/notes?$/i.test(key)) delete f.choices[key]
  for (const k of Object.keys(a.details)) if (/notes?$|^Reference$/i.test(k)) delete a.details[k]
}
export function report(sheet: Sheet, options: PdfOptions) {
  // The caller supplies a private snapshot so the saved character is never edited.
  if (!options.notes) for (const c of [sheet.hero, ...sheet.companions]) omitNotes(c)
  const a = shallowReactive(withRules(sheet.hero, sheet))
  const d = a.details,
    cast = casting(a),
    hp = hitPoints(a)
  const value = (key: Stat) => String(stat(a, key))
  const check = (key: Stat) => signed(stat(a, key))
  const vitals: Metric[] = [
    ['Hit points', a.hp + ' / ' + hp.max],
    ['Initiative', check('Initiative')],
    ['Speed', movement(a, 'Speed') + ' ft'],
  ]
  const defense: Metric[] = [
    ['Armor class', value('Armor class')],
    ['Touch', value('Touch')],
    ['Flat-footed', value('Flat-footed')],
    ['Fortitude', check('Fortitude')],
    ['Reflex', check('Reflex')],
    ['Will', check('Will')],
    ['Base attack', signed(bab(a))],
    ['CMB', check('CMB')],
    ['CMD', value('CMD')],
  ]
  const caster = !!(cast.enabled || a.sp || stat(a, 'Spell points') || a.tempSp)
  const magic: Metric[] = caster
    ? [
        ['Spell points', a.sp + ' / ' + value('Spell points')],
        ['Spell save DC', value('Spell save DC')],
        ['Talent save DC', value('Talent save DC')],
        ['MSB', check('MSB')],
        ['MSD', value('MSD')],
        ['Concentration', check('Concentration')],
      ]
    : [
        ['Talent save DC', value('Talent save DC')],
        ['Martial focus', a.focus ? 'Yes' : 'No'],
        ['Greater focus', a.greater ? 'Yes' : 'No'],
      ]
  const status = join(
    hp.temporary + ' temp HP',
    a.nonlethal + ' nonlethal',
    caster && a.tempSp + ' temp SP',
  )
  const focus = caster
    ? join(
        cast.enabled && 'Caster level ' + cast.cl,
        'Martial focus ' + (a.focus ? 'yes' : 'no'),
        a.greater && 'Greater focus yes',
      )
    : ''
  const offense = group('Attacks', [
    ...attacks(a)
      .filter((x) => !x.special)
      .map((x) => ({ label: x.name, text: x.detail })),
    ...manualAttacks(a),
  ])
  const oath = oathboundCasting(a)
  const strain = permanentSeverance(a) ? strainStatus(a) : undefined
  const ledger = oathLedger(a)
  const quick = [
    offense,
    group('Resources', [
      ...resources(a).map((r) => pair(r.name, r.current + ' / ' + r.max)),
      ...(strain
        ? [
            pair(
              'Strain',
              strain.damage +
                ' / ' +
                strain.score +
                ' · Edge ' +
                strain.edge +
                ' · Threshold ' +
                strain.threshold,
            ),
          ]
        : []),
    ]),
    group('Active effects', effects(a)),
    group(
      'Persistent effects',
      persistentEffects(a)
        .filter(
          (e) =>
            e.edit === 'oaths' && !(e.status === 'Permanent severance' && oath && 'severance' in oath),
        )
        .map((e) => ({
          label: e.name,
          url: e.effectUrl ?? e.url,
          value: e.status,
          text: join(e.source, e.detail, e.status === 'Permanent severance' && a.strain.notes),
        })),
    ),
    group('Defenses & movement', [
      { label: '', text: sizeSummary(a) },
      ...fields(a, [...combatText, 'Reach', 'Space']),
      ...moves
        .filter((m) => m !== 'Speed' && m !== 'Armored' && movement(a, m))
        .map((m) => pair(m, movement(a, m) + ' ft')),
      ...(defensiveReport(a)?.notes ?? []).map((text) => ({ label: '', text })),
    ]),
    group(
      'Pinned abilities',
      pins(a).map((p) => ({
        label: p.name,
        url: p.url,
        value: p.action,
        text: join(p.range, p.dc && 'DC ' + p.dc, p.duration, p.cost && p.cost + ' ' + p.resource),
      })),
    ),
    group('Languages & senses', [
      { label: '', text: join(knownLanguages(a).join(', '), senses(a), d.Senses) },
    ]),
  ]
  const ancestry = racialMap(a),
    bag = load(a),
    money = wealth(a),
    budget = rankBudget(a, abilityMod(a, 'INT'))
  // Skip duplicate weapon rows and the editor's passive or unassigned reminders.
  const actionList = combatActions(a).filter(
    (x) =>
      !x.core &&
      !(['Attacks', 'Equipped weapon'].includes(x.source) && x.type === 'Standard') &&
      !(x.type === 'Check timing' && /^(?:Unassigned or passive|Marked passive)/.test(x.note)),
  )
  const campaign = campaignTraitSlot(a)
  const sources = abilitiesBySource(a)
  const groups: Group[] = [
    group('Character details', [
      ...fields(a, [
        ...bio.filter(
          (k) => !['Player', 'Campaign', 'Race', 'Alignment', 'Size', 'Languages'].includes(k),
        ),
        'Age',
        'Homeland',
        'Subtypes',
      ]),
      ...enabledRules(a).map((label) => ({ label: 'Optional rule', text: label })),
      ...(a.pointBuy.purchased
        ? [pair('Point buy', a.pointBuy.budget + ' points · ' + a.pointBuy.purchased.join(' / '))]
        : []),
    ]),
    group(
      'Classes',
      a.classes.map((c) => ({ label: c.name, value: 'Level ' + c.level, text: classDescription(c) })),
    ),
    group('Ancestry', [
      ...ancestry.rows
        .filter((r) => !r.replacedBy)
        .map((r) => ({ label: r.name, text: r.description, url: ancestry.url })),
      ...ancestry.selections.map((r) => ({
        label: r.name,
        text: join(
          'Replaces ' + r.replaces.join(', '),
          r.description,
          ...r.fields.filter((f) => f.selected).map((f) => f.label + ' ' + f.selected),
        ),
        url: r.url,
      })),
      ...ancestry.uses.map((u) => ({ label: u.name, value: u.current + ' / ' + u.max, text: u.detail })),
    ]),
    group(
      'Class powers',
      scaledPowers(a).map((p) => ({
        label: join(p.name, p.choice),
        url: p.url,
        value: 'Effective level ' + p.level,
        text: join(
          p.source,
          p.scope,
          p.dice && p.dice + 'd' + (p.die || 6),
          p.dc && 'DC ' + p.dc,
          p.pool && p.uses !== undefined && (a.nums[p.pool] ?? p.uses) + ' / ' + p.uses,
        ),
      })),
    ),
    ...sources.traditionGroups,
    group(
      'Oaths',
      ledger.oaths.length || ledger.boons.length
        ? [
            pair(
              'Oath points',
              ledger.earned +
                ' earned · ' +
                ledger.committed +
                ' committed · ' +
                (ledger.uncapped ? 'no limit' : 'limit ' + ledger.cap),
            ),
            ...ledger.oaths.map((o, i) => ({
              label: o.name,
              value: o.status + ' · ' + o.points + ' pt',
              url: o.url,
              text: join(
                o.issue,
                o.status !== 'Kept' && a.oaths[i].choices.Commitment,
                a.oaths[i].choices.Severance,
                a.oaths[i].notes,
              ),
            })),
            ...ledger.boons.map((b, i) => ({
              label: join(b.name, b.choice),
              value: b.cost + ' pt',
              url: b.url,
              text: join(
                b.issue,
                b.suppressed && 'Suppressed',
                ...Object.entries(b.funding).map(([k, v]) => k + ' × ' + v),
                !b.constant && b.description,
                a.oathBoons[i].notes,
              ),
            })),
          ]
        : [],
    ),
    group('Advancement', [
      ...a.budgets
        .filter((b) => earned(a, b) || spent(a, b.id))
        .map((b) => pair(b.name, spent(a, b.id) + ' / ' + earned(a, b))),
      ...(campaign ? [pair('Campaign trait', campaign.name || 'Unselected')] : []),
      ...a.history.map((h) => ({
        label: h.name,
        value: h.level ? 'Level ' + h.level : '',
        text: join(h.hp && h.hp + ' HP', h.ranks && h.ranks + ' ranks', h.notes),
      })),
    ]),
    ...sources.talents,
    group('Wealth & load', [
      pair('Net wealth', money.net + ' gp'),
      pair('Loose coins', money.cash + ' gp'),
      pair('Inventory value', money.goods + ' gp'),
      {
        label: '',
        text: currency.map((k, i) => (a.nums[k] || 0) + ' ' + ['pp', 'gp', 'sp', 'cp'][i]).join('    '),
      },
      ...assets.filter((k) => a.nums[k]).map((k) => pair(k, a.nums[k] + ' gp')),
      pair('Carried', bag.carried + ' lb · ' + bag.category),
      ...(bag.str !== bag.strength || bag.sizeFactor !== 1 || bag.capacity !== 1
        ? [
            pair(
              'Carrying STR',
              join(String(bag.str), 'Size ×' + bag.sizeFactor, 'Capacity ×' + bag.capacity),
            ),
          ]
        : []),
      pair('Light / medium / heavy', bag.thresholds.join(' / ') + ' lb'),
      pair('Lift / drag', bag.lift + ' / ' + bag.drag + ' lb'),
    ]),
    group(
      'Containers',
      a.containers.map((b) => pair(b.name, b.stored ? 'Stored' : 'Weight ×' + b.factor)),
    ),
    group('Inventory', inventory(a)),
    group(
      'Combat actions',
      actionList.map((r) => ({
        label: r.name,
        value: r.type,
        url: r.url,
        text: actionText(r),
      })),
    ),
    group('Notes', notes(a)),
    ...(options.companions
      ? sheet.companions
          .filter((c) => !c.details.Parked)
          .map((c) => ({ ...companion(a, c, sheet), keepTogether: true }))
      : []),
  ]
  for (const g of [...quick, ...groups]) for (const r of g.rows) if (r.url) r.url = wikiLink(r.url)
  return {
    name: nameOf(a),
    level: level(a),
    portrait: a.portrait,
    identity: join(
      a.ancestry?.name || d.Race,
      effectiveSize(a),
      alignment(a),
      ...a.classes.map((c) => c.name + ' ' + c.level),
    ),
    byline: join(d.Player && 'Player  ' + d.Player, d.Campaign && 'Campaign  ' + d.Campaign),
    abilities: abilities.map((name, i) => {
      const s = a.scores[i],
        total = abilityScore(a, i),
        race = racialScore(a, i)
      // Include effects and gear bonuses so the printed components add up.
      const other = s.total === '' ? round(total - s.base - race - s.enhance - s.temp) : s.misc
      return [
        name,
        signed(abilityMod(a, name)) + (s.mod === '' ? '' : '!'),
        String(total) + (s.total === '' ? '' : '!'),
        String(s.base),
        String(race),
        String(s.enhance),
        String(other),
        String(s.temp),
      ]
    }),
    skills: skills(a),
    skillBudget: budget.spent + ' paid · ' + budget.left + ' left',
    vitals,
    status,
    focus,
    defense,
    magic,
    quick: quick.filter((g) => g.rows.length),
    groups: groups.filter((g) => g.rows.length),
  }
}
export type Report = ReturnType<typeof report>
