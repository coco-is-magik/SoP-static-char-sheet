<script setup lang="ts">
import { castingChoiceLabel } from './castingChoices.ts'
import { oathboundCasting } from './strain.ts'
import { oathLedger } from './oathLedger.ts'
import { persistentEffects } from './persistentEffects.ts'
import { innateCurse } from './innateCurse.ts'
import { dwarven, detailedAncestry, ancestrySkills } from './ancestry.ts'
import { defensiveReport, partLabel } from './defenses.ts'
import { inactivePath } from './adventurePath.ts'
import { pins } from './playTools.ts'
import { order } from './slots.ts'
import { senses, racialMap, campaignTraitSlot, fey } from './traits.ts'
import Powers from './Powers.vue'
import OathStatus from './OathStatus.vue'
import { alignment } from './oaths.ts'
import { displayedGrants } from './acquisitions.ts'
import {
  currency,
  assets,
  type Sheet,
  type Actor,
  type ListKey,
  type Stat,
  nameOf,
  level,
  parts,
  stat,
  component,
  abilities,
  abilityScore,
  racialScore,
  abilityMod,
  movement,
  bodyForm,
  effectiveSize,
  withRules,
  knownLanguages,
  signed,
  skillTotal,
  skillAbility,
  load,
  wealth,
  spent,
  weight,
  wikiLink,
} from './model.ts'
defineProps<{ sheet: Sheet }>()
import { contributions, describe as adjustmentText, duration, effectText } from './effects.ts'
import { moves } from './effects.ts'
import { enabledRules, skillClassValue, selectionCost } from './rules.ts'
import { hitPoints, skillParts } from './model.ts'
import { effectiveRanks } from './rules.ts'
import { sphereTraining } from './training.ts'
import { vocation } from './vocation.ts'
import { casting, grants, progression } from './progression.ts'
import { earned } from './model.ts'
import { attacks, pools } from './play.ts'
import { hands } from './hands.ts'
import { effectiveGear } from './model.ts'
import { lightenSummary } from './lighten.ts'
import { companionStats } from './companions.ts'
const groups: Partial<Record<ListKey, string>> = {
  classes: 'Classes',
  attacks: 'Attacks',
  conditions: 'Conditions',
  pools: 'Resources',
  spheres: 'Spheres',
  features: 'Abilities & acquisitions',
  budgets: 'Selection budgets',
  history: 'Level history',
  containers: 'Containers',
  items: 'Inventory',
  notes: 'Notes',
}
function describe(a: Actor, key: ListKey, item: Actor[ListKey][number]) {
  if (key === 'classes' && 'bab' in item) {
    const p = progression(item)
    return `Level ${item.level} · d${p.die} · BAB ${p.bab} · ${grants(item)
      .flatMap((g) => g.features)
      .join(', ')} · ${Object.values(item.choices ?? {}).join(', ')}`
  }
  if (key === 'budgets' && 'earned' in item) {
    const campaign = item.name === 'Traits' && campaignTraitSlot(a)
    return (
      `${spent(a, item.id)} spent of ${earned(a, item)}` +
      (campaign ? ' · Campaign trait: ' + (campaign.name || 'Unselected') : '')
    )
  }
  const links = {
    sphere: a.spheres,
    budget: a.budgets,
    container: a.containers,
    skillId: a.skills,
    drawbackId: a.features,
  }
  const fields = Object.entries(item)
    .filter(
      ([k, v]) =>
        !['id', 'name', 'notes', 'wiki', 'stats', 'modifiers', 'extend', 'concentrating'].includes(k) &&
        k !== 'lighten' &&
        !('qty' in item && ['weight', 'value'].includes(k)) &&
        v !== '',
    )
    .map(([k, v]) => {
      if (k === 'choices')
        return Object.entries(v)
          .filter(([key, value]) => value && key !== 'TraitSlot')
          .map(([key, value]) => ('cost' in item ? castingChoiceLabel(item, key) : key) + ': ' + value)
          .join(', ')
      const list = links[k as keyof typeof links]
      const value = list
        ? list.find((e) => e.id === v)?.name
        : typeof v === 'boolean'
          ? v
            ? 'yes'
            : 'no'
          : v
      return k + ' ' + (k === 'cost' && 'cost' in item ? selectionCost(a, item) : value)
    })
  if ('cost' in item && inactivePath(a, item)) fields.push('Adventure Path inactive')
  if (key === 'budgets') fields.push('spent ' + spent(a, item.id))
  if ('concentrating' in item) fields.push(duration(item))
  if ('concentrating' in item)
    for (const m of item.modifiers) if (m.target === 'Item weight') fields.push(effectText(a, m))
  if ('lighten' in item && item.lighten) fields.push(lightenSummary(a, item.lighten))
  if ('qty' in item) {
    fields.push('carried ' + weight(a, item) + ' lb')
    const g = effectiveGear(a, item)
    fields.push(`${g.weight} lb · ${g.value} gp each`)
    if (g.label) fields.push(g.label)
    for (const [key, v] of Object.entries(g.stats))
      if (v && !['Masterwork', 'Material', 'Custom material'].includes(key)) fields.push(key + ' ' + v)
  }
  return fields.join(' · ')
}
</script>
<template>
  <div class="print">
    <section
      v-for="(a, i) in [
        sheet.hero,
        ...sheet.companions.filter((c) => !c.details.Parked && !c.details.Card),
      ].map((actor) => withRules(actor, sheet))"
      :key="a.id"
    >
      <img :src="a.portrait || '/ranger.webp'" alt="" />
      <h1>{{ nameOf(a) }}</h1>
      <strong>
        {{ i ? 'Companion of ' + nameOf(sheet.hero) : 'Spheres of Power' }} · Level {{ level(a) }}
      </strong>
      <p>
        HP {{ a.hp }} /
        {{ i ? companionStats(sheet.hero, a, sheet.companions).hp : hitPoints(a).max }} (+{{
          hitPoints(a).temporary
        }}
        temp, {{ a.nonlethal }} nonlethal)
        <span v-if="casting(a).enabled">
          · Spell points {{ a.sp }} / {{ stat(a, 'Spell points') }} (+{{ a.tempSp }} temp)
        </span>
        · Martial / greater focus {{ a.focus ? 'yes' : 'no' }} / {{ a.greater ? 'yes' : 'no' }}
      </p>
      <template v-if="!i">
        <article
          v-for="c in sheet.companions.filter((c) => c.details.Card && !c.details.Parked)"
          :style="{ breakInside: 'avoid', display: 'flow-root' }"
        >
          <img
            v-if="c.portrait"
            :src="c.portrait"
            alt=""
            style="width: 70px; height: 70px; float: right"
          />
          <h3>{{ nameOf(c) }} · {{ c.details.Source }} {{ c.details.Form }}</h3>
          <p v-for="p in [companionStats(a, c, sheet.companions)]">
            HP {{ c.hp }} / {{ p.hp }} · AC {{ p.ac }} · {{ p.summary }} · {{ p.attack }} {{ p.speed }} ·
            {{ c.details.Reference }}
            <span v-if="p.size">· {{ p.size }} {{ p.racialSummary }}</span>
            <span v-if="p.casterFeats.length">· From caster · {{ p.casterFeats.join(', ') }}</span>
            <span v-if="p.feats.length">· Feats · {{ p.feats.join(', ') }}</span>
            <span v-if="p.touch">
              · Touch {{ p.touch }} · Flat-footed {{ p.flat }} · CMB {{ p.cmb }} · CMD {{ p.cmd }}
            </span>
            <span v-for="note in p.notes">· {{ note }}</span>
            <span
              v-for="f in c.features.filter((f) => !f.archived && f.category === 'Companion talent')"
            >
              · {{ f.name }} {{ f.choices?.Option }}
              <template v-if="p.inactiveForms[f.id]">(inactive · {{ p.inactiveForms[f.id] }})</template>
              <template v-else-if="p.sizeNotes[f.id]">({{ p.sizeNotes[f.id] }})</template>
            </span>
            <span v-for="e in c.conditions.filter((e) => e.active && e.rounds !== 0)">
              · {{ e.name }}{{ e.concentrating ? ' (concentration)' : '' }}
            </span>
          </p>
          <template v-if="a.details.ExpandedRoster">
            <p>
              {{
                [
                  c.details.Race,
                  c.details.Kind,
                  c.details.Archetype,
                  c.details['Casting tradition'],
                  c.details['Martial tradition'],
                  c.details['Trade tradition'],
                  c.details.Armor,
                  c.details.Shield,
                ]
                  .filter(Boolean)
                  .join(' · ')
              }}
            </p>
            <p v-if="c.spheres.length">Spheres · {{ c.spheres.map((s) => s.name).join(', ') }}</p>
            <p
              v-for="f in c.features.filter(
                (f) => !f.archived && (f.notes || f.sphere || ['Drawback', 'Boon'].includes(f.category)),
              )"
            >
              {{ f.name }} · {{ f.notes }}
            </p>
            <p v-for="e in c.conditions.filter((e) => e.active && e.rounds !== 0 && e.notes)">
              {{ e.name }} · {{ e.notes }}
            </p>
            <p v-for="t in c.attacks">{{ t.name }} {{ t.bonus }} {{ t.damage }}</p>
          </template>
        </article>
      </template>
      <Powers :a="a" print />
      <p v-if="a.classes.length > 1">
        Level order ·
        {{
          order(a)
            .map((x) => (x.valid ? x.name : '—'))
            .join(' / ')
        }}
      </p>
      <p v-for="p in pins(a)">
        {{ p.name }} · {{ p.action }} {{ p.range }} {{ p.dc ? 'DC ' + p.dc : '' }} {{ p.duration }}
        {{ p.cost || '' }} {{ p.resource }}
      </p>
      <OathStatus :a="a" print />
      <section v-if="a.oaths.length || a.oathBoons.length">
        <h3>Oaths &amp; boons</h3>
        <p v-for="(o, j) in oathLedger(a).oaths">
          <b>{{ o.name }}</b>
          · {{ o.status }} · {{ o.points }} points · {{ a.oaths[j].notes }}
        </p>
        <p v-for="(b, j) in oathLedger(a).boons">
          <b>{{ b.name }}</b>
          · {{ b.cost }} pt · {{ b.choice }} {{ b.issue || (b.suppressed ? 'Suppressed' : '') }}
          {{ b.description }} {{ a.oathBoons[j].notes }}
        </p>
        <p
          v-for="e in persistentEffects(a).filter(
            (e) =>
              e.status === 'Permanent severance' &&
              e.edit === 'oaths' &&
              !('severance' in (oathboundCasting(a) ?? {})),
          )"
        >
          {{ e.name }} · {{ e.detail }} · strain {{ a.strain.damage }}
        </p>
      </section>
      <template v-for="curse in [innateCurse(a)]">
        <p v-if="curse">
          <b>Innate Curse · {{ curse.name }} · MSB {{ curse.msb }}</b>
          <span v-if="curse.active && !curse.mastery">· Hindrance only</span>
          {{ curse.issue }} {{ curse.hindrance }}
          <span v-if="curse.mastery">
            Curse Mastery · +{{ curse.spellPoints }} SP ·
            {{ curse.benefits.map((b) => b.text).join(' ') }}
          </span>
        </p>
      </template>
      <p v-if="i" v-for="p in [companionStats(sheet.hero, a, sheet.companions)]">
        AC {{ p.ac }} · {{ p.summary }} {{ p.speed }} {{ p.attack }}
      </p>
      <p v-for="h in [hands(a)]">Hands free: {{ h.free }} / {{ h.total }} · {{ h.used }} occupied</p>
      <p v-for="attack in attacks(a)">{{ attack.name }} · {{ attack.detail }}</p>
      <p v-for="pool in pools(a)">
        {{ pool.name }} · {{ a.nums[pool.key] ?? pool.max }} / {{ pool.max }}
      </p>
      <p>
        {{
          racialMap(a)
            .rows.filter((r) => r.replacedBy)
            .map((r) => r.name + ' → ' + r.replacedBy)
            .join(' · ')
        }}
      </p>
      <template v-if="detailedAncestry(a)">
        <template v-for="report in [racialMap(a)]">
          <p v-for="row in report.rows.filter((r) => !r.replacedBy && r.description)">
            <b>{{ row.name }}</b>
            {{ row.description }}
          </p>
          <p v-for="trait in report.selections">
            <b>{{ trait.name }}</b>
            {{ trait.description }}
            <span v-for="field in trait.fields.filter((f) => f.selected)">
              · {{ field.label }} {{ field.selected }}
            </span>
            <span v-if="['Craftsman', 'Tinkerer'].includes(trait.name)">
              {{ ancestrySkills(a, trait.name).join(', ') }}
            </span>
          </p>
          <p v-for="power in report.uses">{{ power.name }} · {{ power.detail }}</p>
        </template>
      </template>
      <p>
        <template v-for="(v, k) in a.details">
          <span
            v-if="
              v &&
              k !== 'Size' &&
              !/^(Suspend (?:Balanced Defense|Unarmored Training)|Force Redirection (?:Technique|scaling)|Unarmored Training scaling)$/.test(
                k,
              ) &&
              !(/^Fey skill [12]$/.test(k) && (dwarven(a) || !fey(a))) &&
              !/ (?:package(?: \d+)?|associated skill)$/.test(k) &&
              !/^(Level |Grant: |Trade: |Racial: |Extra Secret |Pin )|\/.* (Action|Duration|Range)$/.test(
                k,
              )
            "
          >
            <b>{{ k }}</b>
            {{ k === 'Alignment' ? alignment(a) : v }} ·
          </span>
        </template>
      </p>
      <p>
        Languages: {{ knownLanguages(a).join(', ') }} · {{ senses(a) }} · {{ effectiveSize(a) }} ·
        {{ bodyForm(a) }}
      </p>
      <p v-if="enabledRules(a).length">Optional rules: {{ enabledRules(a).join(' · ') }}</p>
      <p v-for="m in contributions(a).filter((m) => !m.ancestryAbility)">
        {{ m.source }} · {{ adjustmentText(m) }} {{ m.suppressed ? '(suppressed)' : '' }}
      </p>
      <table>
        <thead>
          <tr>
            <th>Ability</th>
            <th>Mod</th>
            <th>Score</th>
            <th>Base</th>
            <th>Racial</th>
            <th>Enh.</th>
            <th>Misc</th>
            <th>Temp</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(s, j) in a.scores">
            <th>{{ abilities[j] }}</th>
            <td>{{ signed(abilityMod(a, abilities[j])) }}</td>
            <td>{{ abilityScore(a, j) }}</td>
            <td>{{ s.base }}</td>
            <td>{{ racialScore(a, j) }}</td>
            <td>{{ s.enhance }}</td>
            <td>{{ s.misc }}</td>
            <td>{{ s.temp }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="a.pointBuy.purchased">
        Point buy · {{ a.pointBuy.budget }} budget · {{ a.pointBuy.purchased.join(' / ') }}
      </p>
      <h2>Combat</h2>
      <div
        v-for="(ps, k) in parts"
        v-show="
          casting(a).enabled ||
          !['Spell points', 'MSB', 'MSD', 'Concentration', 'Spell save DC'].includes(k)
        "
      >
        <b>{{ k }} {{ stat(a, k as Stat) }}</b>
        <i v-if="a.overrides[k] != null">(override)</i>
        ·
        {{
          ps
            .map((p) =>
              p === '10' || p === '11' ? p : partLabel(a, k, p) + ' ' + component(a, k as Stat, p),
            )
            .join(' · ')
        }}
      </div>
      <p v-for="note in defensiveReport(a)?.notes">{{ note }}</p>
      <p>
        <template v-for="k in moves.filter((m) => m !== 'Armored')">
          <span v-if="k === 'Speed' || movement(a, k)">
            <b>{{ k }}</b>
            {{ movement(a, k) }} ft ·
          </span>
        </template>
      </p>
      <h2>Skills</h2>
      <div v-for="row in sphereTraining(a)" :key="row.sphere">
        <b>{{ row.sphere }}</b>
        · {{ [...row.packages, ...row.links.map((r) => r.selected).filter(Boolean)].join(' · ') }}
        <span v-if="row.spirit.length">· Spirit only · {{ row.spirit.join(', ') }}</span>
      </div>
      <div v-for="r in vocation(a).adjustments.filter((r) => r.skills.length)" :key="r.key">
        <b>{{ r.talent }}</b>
        · {{ r.skills.join(', ') }} · {{ r.abilities.join(' or ') }} if better
        <span v-if="r.condition">· {{ r.condition }} ({{ r.active ? 'on' : 'off' }})</span>
      </div>
      <div class="printSkills">
        <div v-for="s in a.skills">
          {{ skillClassValue(a, s) ? '★ ' : '' }}{{ s.name }}
          <b>{{ signed(skillTotal(a, s)) }}</b>
          ({{ skillAbility(a, s).ability }}, {{ effectiveRanks(a, s.name) }} ranks,
          {{ skillParts(a, s).misc }} misc, {{ -skillParts(a, s).penalty }} penalty)
        </div>
      </div>
      <h2>Wealth & Load</h2>
      <p>
        <template v-for="k in [...currency, ...assets]">
          <span v-if="a.nums[k] != null">
            <b>{{ k }}</b>
            {{ a.nums[k] }} ·
          </span>
        </template>
      </p>
      <p>
        Loose coins {{ wealth(a).cash }} gp · Inventory {{ wealth(a).goods }} gp · Net
        {{ wealth(a).net }} gp
        <br />
        Carried {{ load(a).carried }} lb · {{ load(a).category }} · Thresholds
        {{ load(a).thresholds.join(' / ') }} lb · Effective STR {{ load(a).str }} · size ×{{
          load(a).sizeFactor
        }}
        · capacity ×{{ load(a).capacity }}
      </p>
      <template v-if="displayedGrants(a).length">
        <h2>Granted feats and talents</h2>
        <p v-for="g in displayedGrants(a)">
          {{ g.name }} · {{ g.source }}
          <span v-if="g.level">· Level {{ g.level }}</span>
        </p>
      </template>
      <template v-for="(title, k) in groups">
        <template v-if="a[k].length">
          <h2>{{ title }}</h2>
          <article v-for="item in a[k]">
            <b>{{ item.name }}</b>
            {{ describe(a, k, item) }}
            <a v-if="'wiki' in item && wikiLink(item.wiki)" :href="wikiLink(item.wiki)">
              {{ item.wiki }}
            </a>
            <div v-if="'notes' in item">{{ item.notes }}</div>
          </article>
        </template>
      </template>
    </section>
  </div>
</template>
