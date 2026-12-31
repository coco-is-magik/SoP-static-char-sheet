import { innateCurse } from '../innateCurse.ts'
import { shallowReactive } from 'vue'
import { combatActions } from '../combatActions.ts'
import { adventurePath } from '../adventurePath.ts'
import { defensiveReport } from '../defenses.ts'
import { tradeNames } from '../trade.ts'
import { qualifications } from '../qualifications.ts'
import { pending } from '../advancement.ts'
import { allocations, order } from '../slots.ts'
import { talentSearch } from '../talents.ts'
import { spending, applyChanges, restPreview, pins, type Rest } from '../playTools.ts'
import { hedge } from '../hedge.ts'
import { traitFields } from '../traitChoices.ts'
import { campaignTraitSlot, traitOptions, racialMap, senses, selectedTraits } from '../traits.ts'
import { scaledPowers, saveBreakdown } from '../classPowers.ts'
import { oathboundCasting, permanentSeverance, strainStatus } from '../strain.ts'
import { apparatusPowers, apparatusExamples, apparatusLinks } from '../apparatus.ts'
import { oathLedger, boonCatalog, availableBoon } from '../oathLedger.ts'
import { oathList, recordedOath } from '../oaths.ts'
import { persistentEffects } from '../persistentEffects.ts'
import { alignment } from '../oaths.ts'
import { z } from 'zod'
import { acquisitions } from '../acquisitions.ts'
import {
  abilities,
  characterInput,
  copy,
  level,
  load as carry,
  effectiveGear,
  abilityMod,
  abilityScore,
  speed,
  withRules,
  movement,
  bodyForm,
  effectiveSize,
  sizeModifiers,
  knownLanguages,
  newSheet,
  parts,
  skillTotal,
  skillAbility,
  spent,
  stat,
  wealth,
  type Actor,
  type Sheet,
  type Stat,
} from '../model.ts'
import { advance, maintain, contributions, energized } from '../effects.ts'
import { preset, races } from '../presets.ts'
import { moves } from '../effects.ts'
import { rankBudget, tradeReport, skillClassValue, separateTraining } from '../rules.ts'
import { skillRanks, sphereTraining } from '../training.ts'
import { hitPoints } from '../model.ts'
import { attacks, pools, knownSpheres } from '../play.ts'
import { hands } from '../hands.ts'
import { syncRoster, roster, summonOptions, tickSummon } from '../roster.ts'
import { trainingActor } from '../cardTraining.ts'
import { companionStats } from '../companions.ts'
import { casting, castingChoices, grants, progression } from '../progression.ts'
import { blended, earned } from '../model.ts'

export type Issue = { code: string; path: (string | number)[]; message: string }

export class SheetError extends Error {
  errors: Issue[]
  constructor(errors: Issue[]) {
    super(errors[0].message)
    this.name = 'SheetError'
    this.errors = errors
  }
}

function read(input: unknown): Sheet {
  if (typeof input === 'string') {
    try {
      input = JSON.parse(input)
    } catch {
      throw new SheetError([{ code: 'invalid_json', path: [], message: 'Expected a JSON document.' }])
    }
  }
  const result = characterInput.safeParse(input)
  if (!result.success)
    throw new SheetError(
      result.error.issues.map(({ code, path, message }) => ({
        code,
        path: path.map((k) => (typeof k === 'number' ? k : String(k))),
        message,
      })),
    )
  syncRoster(withRules(result.data.hero, result.data), result.data.companions)
  return result.data
}

function summary(a: Actor, companion = false) {
  const focus = oathboundCasting(a)
  const ledger = oathLedger(a)
  const severance = permanentSeverance(a)
  const training = sphereTraining(a)
  const { count: _count, ...hedgewitch } = hedge(a, true)
  const purchased = a.pointBuy.purchased ?? a.scores.map((s) => s.base)
  const used = purchased.every((n) => Number.isInteger(n) && n >= 7 && n <= 18)
    ? purchased.reduce((n, s) => n + a.pointBuy.costs[s - 7], 0)
    : null
  return {
    name: a.name,
    level: level(a),
    blended: blended(a),
    adventurePath: copy(adventurePath(a) ?? null),
    traitOptions: traitOptions(a),
    campaignTraitSlot: campaignTraitSlot(a),
    traitChoices: selectedTraits(a)
      .filter(({ c }) => !c.AdventurePath)
      .map(({ f, c }) => ({
        id: f.id,
        name: f.name,
        fields: copy(traitFields(a, f.name, c)).map((field) => ({
          ...field,
          selected: c[field.key] ?? '',
        })),
      })),
    racialTraits: racialMap(a),
    senses: senses(a),
    qualifications: qualifications(a),
    hedgewitch,
    pins: pins(a),
    allocations: allocations(a),
    levelOrder: order(a),
    talents: talentSearch(a),
    powers: scaledPowers(a),
    saves: saveBreakdown(a),
    acquisitions: acquisitions(a),
    tradeTraditions: [...tradeNames, 'Custom'],
    tradeTradition: tradeReport(a) ?? null,
    sphereChoices: separateTraining(a),
    hitPoints: hitPoints(a),
    casting: casting(a),
    drawbackFeatOptions: castingChoices(a).featOptions(),
    oathLedger: {
      ...ledger,
      apparatusCatalog: companion
        ? undefined
        : copy({ powers: apparatusPowers, examples: apparatusExamples, links: apparatusLinks }),
      severance: severance ?? null,
      strain: severance ? (strainStatus(a) ?? null) : null,
      availableOaths: companion
        ? []
        : oathList.filter(([name]) => !recordedOath(a, name)).map(([name]) => name),
      availableBoons: companion
        ? []
        : boonCatalog
            .filter((d) => availableBoon(a, d))
            .map((d) => ({ ...d, max: Math.min(d.max ?? d.cost, ledger.cap) })),
    },
    persistentEffects: persistentEffects(a),
    oathboundCasting: focus ?? null,
    // Compatibility for scripts using the original v1 casting summary.
    // Both fields refer to the same casting drawback, never an oath grant.
    oath: focus && {
      ...focus,
      name: focus.focus,
      points: focus.drawbackCredits,
      ...('severance' in focus
        ? { severance: { ...focus.severance, points: focus.drawbackCredits } }
        : {}),
    },
    innateCurse: innateCurse(a) ?? null,
    alignment: alignment(a),
    attacks: [...attacks(a), ...a.attacks],
    hands: hands(a),
    equipment: a.items.map((i) => {
      const { weight, value, stats, label, attack, damage, dr, carryingStr } = effectiveGear(a, i)
      return { id: i.id, name: i.name, weight, value, stats, label, attack, damage, dr, carryingStr }
    }),
    pools: pools(a),
    spheres: knownSpheres(a),
    classes: a.classes.map((c) => ({ name: c.name, ...progression(c), grants: grants(c) })),
    abilities: Object.fromEntries(
      abilities.map((key, i) => [key, { score: abilityScore(a, i), mod: abilityMod(a, key) }]),
    ),
    stats: Object.fromEntries((Object.keys(parts) as Stat[]).map((k) => [k, stat(a, k)])),
    defensiveTalents: defensiveReport(a),
    skills: a.skills.map((s) => {
      const resolved = skillAbility(a, s)
      const ranks = skillRanks(a, s.name, s.ranks, training)
      return {
        name: s.name,
        total: skillTotal(a, s, resolved),
        baseAbility: s.ability,
        ability: resolved.ability,
        abilitySource: resolved.source,
        ranks: ranks.total,
        paidRanks: ranks.paid,
        sphereRanks: ranks.sphere,
        excessPaidRanks: ranks.excess,
        classBonus: skillClassValue(a, s),
      }
    }),
    pointBuy: {
      budget: a.pointBuy.budget,
      spent: used,
      remaining: used === null ? null : a.pointBuy.budget - used,
    },
    budgets: a.budgets.map((b) => {
      const cost = spent(a, b.id)
      return { name: b.name, earned: earned(a, b), spent: cost, remaining: earned(a, b) - cost }
    }),
    wealth: wealth(a),
    load: carry(a),
    modifiers: contributions(a).map(({ ancestryAbility: _, ...entry }) => entry),
    speed: speed(a),
    size: effectiveSize(a),
    body: bodyForm(a),
    movement: Object.fromEntries(moves.map((k) => [k, movement(a, k)])),
    rankBudget: rankBudget(a, abilityMod(a, 'INT')),
    languages: knownLanguages(a),
  }
}

type HeroFields = z.input<typeof characterInput>['hero']

// Every session is isolated. Only validated documents replace its current sheet.
export function createSheetAPI(onChange?: (sheet: Sheet) => void) {
  let current = newSheet()
  function get() {
    return copy(current)
  }
  function load(input: unknown) {
    current = read(input)
    onChange?.(get())
    return get()
  }
  function update(patch: Partial<HeroFields>) {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch))
      throw new SheetError([
        { code: 'invalid_type', path: ['hero'], message: 'Expected a hero object.' },
      ])
    const hero = { ...current.hero, ...patch }
    for (const key of ['details', 'nums', 'overrides', 'strain'] as const) {
      const fields = patch[key]
      if (fields && typeof fields === 'object' && !Array.isArray(fields)) {
        Object.assign(hero, { [key]: { ...current.hero[key], ...fields } })
      }
    }
    return load({ ...current, hero })
  }
  function create(fields: Partial<HeroFields> = {}) {
    if (!fields || typeof fields !== 'object' || Array.isArray(fields))
      throw new SheetError([
        { code: 'invalid_type', path: ['hero'], message: 'Expected a hero object.' },
      ])
    return load({ version: 1, hero: { name: '', ...fields } })
  }
  function validate(input: unknown = current) {
    try {
      read(input)
      return { valid: true, errors: [] }
    } catch (e) {
      if (e instanceof SheetError) return { valid: false, errors: e.errors }
      throw e
    }
  }
  function calculate(input: unknown = current) {
    const data = read(input)
    // read() produces a fresh snapshot. Reuse derived calculations only for
    // this call, without wrapping nested rows or returning proxies to callers.
    const view = (a: Actor) => shallowReactive(withRules(a, data))
    const hero = view(data.hero)
    return {
      pending: pending(hero, data.companions),
      hero: { ...summary(hero), sizeModifiers: sizeModifiers(hero), combatActions: combatActions(hero) },
      roster: roster(hero, data.companions),
      companions: data.companions.map((c) => {
        const reference = companionStats(hero, c, data.companions)
        const result = summary(view(reference.training ? trainingActor(c, reference.training) : c), true)
        if (reference.featSlots !== null) {
          result.level = reference.hd
          result.size = reference.size
          result.hitPoints = { max: reference.hp, temporary: reference.temporary }
          abilities.forEach((name, i) => {
            const score = reference.scores[i]
            result.abilities[name] = {
              score,
              mod:
                reference.training?.skills?.modifiers[i] ??
                reference.training?.cohort?.modifiers[i] ??
                Math.floor((score - 10) / 2),
            }
          })
          Object.assign(result.stats, {
            'Armor class': reference.ac,
            Touch: reference.touch,
            'Flat-footed': reference.flat,
            Initiative: reference.initiative,
            CMB: reference.cmb,
            CMD: reference.cmd,
            Fortitude: reference.saves[0],
            Reflex: reference.saves[1],
            Will: reference.saves[2],
            'Spell points': reference.casting?.max ?? 0,
          })
        }
        return {
          ...result,
          reference,
          active: !c.details.Parked,
          bound: !!c.details.Bound,
          summonOptions:
            !c.details.Parked && c.details.Source === 'Conjuration'
              ? summonOptions(hero, c, data.companions)
              : [],
        }
      }),
    }
  }
  return {
    create,
    load,
    get,
    update,
    validate,
    calculate,
    previewRest(options: Rest = {}) {
      return restPreview(withRules(current.hero, current), current.companions, options)
    },
    rest(options: Rest = {}) {
      const d = get(),
        a = withRules(d.hero, d)
      applyChanges(a, d.companions, restPreview(a, d.companions, options))
      return load(d)
    },
    spend(id: string) {
      const d = get(),
        a = withRules(d.hero, d)
      if (!applyChanges(a, d.companions, spending(a, id)))
        throw new RangeError('Inactive pin or insufficient resource')
      return load(d)
    },
    setRules: (optionalRules: Sheet['optionalRules']) => load({ ...current, optionalRules }),
    applyRace(name: string, choice: string) {
      const race = z.enum(races).parse(name)
      return update({
        race,
        ancestry: preset(race, choice),
      })
    },
    energize(cl: number) {
      return update({ conditions: [...current.hero.conditions, energized(cl)] })
    },
    advance(rounds: number) {
      const conditions = advance(current.hero, rounds)
      const draft = get()
      for (const c of draft.companions)
        if (!c.details.Parked) {
          tickSummon(c, rounds)
          c.conditions = advance(c, rounds)
        }
      draft.hero.conditions = conditions
      return load(draft)
    },
    maintain(id: string) {
      return update(maintain(current.hero, id))
    },
    end(id: string) {
      return update({
        conditions: current.hero.conditions.map((e) => (e.id === id ? { ...e, active: false } : e)),
      })
    },
    export: () => JSON.stringify(current, null, 2),
  }
}
