<script setup lang="ts">
import CompanionTraining from './CompanionTraining.vue'
import Portrait from './Portrait.vue'
import CompanionBuild from './CompanionBuild.vue'
import CompanionForms from './CompanionForms.vue'
import CompanionFeats from './CompanionFeats.vue'
import { sphereTraining } from './training.ts'

import spheres from './spheresData.json'
import { leadershipSkill } from './ancestry.ts'
import { computed, ref, watch } from 'vue'
import { type Actor, type Sheet, abilities, signed, nameOf, copy, uid } from './model.ts'
import { guideFeat } from './progression.ts'
import { knownSpheres } from './play.ts'
import { companionStats, template } from './companions.ts'
import {
  count,
  cardTitle,
  requiresSetup,
  picks,
  cohortKind,
  roster,
  newCard,
  summon,
  summonOptions,
} from './roster.ts'
import {
  archetypeState,
  archetypeReason,
  baseFormReason,
  toggleArchetype,
} from './companionArchetypes.ts'
import tables from './companionTables.json'
import Track from './Track.vue'
import Num from './Num.vue'
const props = defineProps<{ a: Actor; sheet: Sheet }>()
const known = computed(() => knownSpheres(props.a))
const marine = computed(() => guideFeat(props.a, 'Sable Company Marine'))
const sources = [
  'Conjuration',
  'Leadership',
  'Faction',
  'Beastmastery',
  'Tamed',
  'Mount',
  'Familiar',
  'Pet',
  'Other',
]
const source = ref(known.value.find((n) => sources.includes(n)) || 'Other')
const packageChoices = computed(() =>
  sphereTraining(props.a)
    .filter((r) => ['Leadership', 'Faction', 'Beastmastery'].includes(r.sphere))
    .flatMap((t) => t.choices.filter((j) => j.label === t.sphere + ' package')),
)
const factionSkill = computed(() =>
  sphereTraining(props.a)
    .find((t) => t.sphere === 'Faction')
    ?.choices.find((j) => j.label === 'Faction associated skill'),
)
const talented = computed(() =>
  picks(props.a, 'Leadership').filter((f) => f.name.startsWith('Talented (')),
)
const removed = ref<Actor>()
const summary = computed(() => roster(props.a, props.sheet.companions))
const entries = computed(() =>
  props.sheet.companions
    .map((c, i) => ({
      c,
      i,
      p: companionStats(props.a, c, props.sheet.companions),
      issues: summary.value.warnings[i],
      arch: archetypeState(c),
    }))
    .filter((r) => !r.c.details.Parked),
)
function undo() {
  if (removed.value) {
    delete props.a.details[omit(removed.value)]
    props.sheet.companions.push(removed.value)
  }
  removed.value = undefined
}
function scrollCard(c: Actor) {
  document.getElementById('card-' + c.id)?.scrollIntoView({ block: 'start' })
}
function omit(c: Actor) {
  return 'Grant: omit ' + c.details.Source + ' ' + c.details.Roster
}
function drop(i: number) {
  const c = props.sheet.companions[i]
  if (c.details.Roster) props.a.details[omit(c)] = 'yes'
  removed.value = props.sheet.companions.splice(i, 1)[0]
}
function create() {
  const c = newCard(source.value)
  const prefix = 'Grant: omit ' + source.value + ' '
  const key = Object.keys(props.a.details).find((k) => k.startsWith(prefix))
  if (key) {
    c.details.Roster = key.slice(prefix.length)
    if (source.value === 'Conjuration') c.details.Slot = c.details.Roster
    delete props.a.details[key]
  }
  props.sheet.companions.push(c)
}
function duplicate(c: Actor) {
  const other = copy(c)
  other.id = uid()
  other.name = nameOf(c) + ' (copy)'
  for (const k of ['Roster', 'Slot', 'Summoned', 'Parked', 'Bound']) delete other.details[k]
  other.features = other.features.filter((f) => !f.choices?.Purchase)
  props.sheet.companions.push(other)
}
function change(c: Actor) {
  delete c.details.Slot
  delete c.details.Kind
  delete c.details.Squad
  delete c.details.Role
  delete c.details.Form
  delete c.details.Grant
  delete c.details.Summoned
}
watch(
  () => props.sheet.companions.map((c) => c.hp),
  (values, prev) => {
    values.forEach((hp, i) => {
      const c = props.sheet.companions[i]
      if (
        hp <= 0 &&
        c.details.Summoned &&
        prev[i] > 0 &&
        !companionStats(props.a, c, props.sheet.companions).regenerating
      ) {
        delete c.details.Summoned
        c.details.Defeated = 'yes'
      }
    })
  },
)
</script>
<template>
  <div class="stack">
    <section id="roster" class="panel companionCard">
      <h2>Companion roster</h2>
      <p v-if="known.includes('Conjuration')">
        Conjuration · {{ summary.open }} of {{ summary.conj }} slots open
      </p>
      <div class="fields">
        <label v-for="choice in packageChoices" :key="choice.key">
          {{ choice.label }}
          <select v-model="a.details[choice.key]">
            <option value="">Choose…</option>
            <option v-for="n in choice.options">{{ n }}</option>
          </select>
        </label>
      </div>
      <p v-if="summary.cohort || summary.cohortHD">
        Cohort HD · {{ summary.cohortHD }} / {{ summary.total }} · maximum {{ summary.individual }} each
        <b v-if="summary.cohortHD > summary.total" role="alert">Over recruitment limit</b>
      </p>
      <template v-if="summary.retainer">
        <p>
          {{ summary.skill || 'Faction associated skill' }} · {{ summary.ranks }} ranks · maximum
          {{ summary.retainers.max }} HD · {{ summary.retainers.combatants }} /
          {{ 1 + summary.detail }} combatants · {{ summary.retainers.authorizations }} authorizations
        </p>
        <label v-if="factionSkill && !summary.skill">
          Faction associated skill
          <select aria-label="Faction associated skill" v-model="a.details[factionSkill.key]">
            <option v-for="n in factionSkill.options">{{ n }}</option>
          </select>
        </label>
        <small v-if="summary.retainers.penalty">
          Retainer Detail reduces each active combatant's HD limit by 1.
        </small>
        <small v-if="!summary.supply">Combatant roles require the Supply package.</small>
      </template>
      <label v-for="(f, j) in talented">
        Talented · additional combat talent {{ j + 1 }}
        <select
          :value="f.choices?.Cohort || ''"
          @change="f.choices = { ...f.choices, Cohort: ($event.target as HTMLSelectElement).value }"
        >
          <option value="">Assign cohort…</option>
          <option
            v-for="{ c, i } in entries.filter((r) => r.c.details.Source === 'Leadership')"
            :value="c.id"
          >
            {{ cardTitle(c, i) }}
          </option>
        </select>
      </label>
      <small v-if="summary.unassigned.length">
        Assign on a companion below · {{ summary.unassigned.map((f) => f.name).join(', ') }}
      </small>
      <small v-if="sheet.companions.some((c) => c.details.Parked)">
        Cards saved until their source returns ·
        {{
          sheet.companions
            .map((c, i) => (c.details.Parked ? cardTitle(c, i) : ''))
            .filter(Boolean)
            .join(', ')
        }}
      </small>
      <div v-if="entries.length > 1" class="line wrap">
        <button v-for="{ c, i } in entries" class="plain" @click="scrollCard(c)">
          {{ cardTitle(c, i) }} · {{ c.details.Form || c.details.Source }}
        </button>
      </div>
      <p v-if="summary.tame || summary.tameHD">
        Tamed HD · {{ summary.tameHD }} / {{ summary.tame }}
        <b role="alert" v-if="summary.tameHD > summary.tame">Over taming limit</b>
      </p>
      <div v-if="summary.followers" class="fields">
        <label>
          Settlement or caravan
          <input v-model="a.details.Settlement" />
        </label>
        <label>
          Available followers · normally {{ summary.people }}
          <Num
            v-model="a.nums.Followers"
            label="Available followers"
            :placeholder="summary.people"
            :min="0"
          />
        </label>
        <label>
          Assignments and groups
          <textarea v-model="a.details.Assignments" />
        </label>
      </div>
      <template v-if="summary.pet">
        <p>Beastmastery Pet · effective arcane level {{ summary.pet }}</p>
        <label class="check" v-if="summary.familiar">
          <input type="checkbox" true-value="yes" false-value="" v-model="a.details['Combine pet']" />
          Combine Pet with familiar levels
        </label>
        <label class="check" v-if="summary.combined || count(a, 'Beastmastery', 'Improved Pet')">
          <input type="checkbox" true-value="yes" false-value="" v-model="a.details['Pet benefits']" />
          Normal familiar benefits and replacement cost
        </label>
      </template>
      <p v-if="summary.familiar">Familiar · effective wizard level {{ summary.familiar }}</p>
      <p v-for="grant in summary.animals">
        {{ grant.name }} · {{ grant.source }} · druid {{ grant.level }}
        <small v-if="grant.scope.includes('Sable Company Marine')">
          Choose Beastmastery / Animal companion and select Hippogriff for your ranger companion. Enter
          its stats on the card.
        </small>
      </p>
      <label class="check">
        <input type="checkbox" v-model="a.details.ExpandedRoster" true-value="yes" false-value="" />
        Print expanded companions
      </label>
      <div class="line wrap">
        <label>
          Companion source
          <select aria-label="Companion source" v-model="source">
            <option v-for="s in sources" :value="s">
              {{ s === 'Beastmastery' && marine ? 'Beastmastery / Animal companion' : s }}
            </option>
          </select>
        </label>
        <button class="primary" @click="create()">Add companion</button>
        <button v-if="removed" @click="undo">Undo removal</button>
      </div>
    </section>
    <section
      v-for="{ c, p, i, issues, arch } in entries"
      :key="c.id"
      :id="'card-' + c.id"
      class="panel companionCard"
    >
      <div class="creature">
        <Portrait :a="c" companion />
        <div class="identityBlock">
          <small v-if="['Conjuration', 'Leadership', 'Faction'].includes(c.details.Source)">
            <a
              :href="spheres[c.details.Source as 'Conjuration' | 'Leadership' | 'Faction'].url"
              target="_blank"
              rel="noopener"
            >
              {{ c.details.Source }}
            </a>
            <b v-if="c.details.Bound && requiresSetup(c)">· Bound creature</b>
            · {{ c.details.Form || 'Choose below' }} {{ p.squad ? '· Squad' : '' }}
            {{ p.size ? '· ' + p.size : '' }} {{ p.hd ? '· ' + p.hd + ' HD' : '' }}
          </small>
          <h2>{{ cardTitle(c, i) }}</h2>
          <div v-if="!requiresSetup(c)" class="creatureScores">
            <div v-for="(value, j) in p.scores">
              <small>{{ abilities[j] }}</small>
              <b>{{ p.absent.includes(abilities[j]) ? '—' : value }}</b>
              <span v-if="!p.absent.includes(abilities[j])">
                {{
                  signed(
                    p.training?.skills?.modifiers[j] ??
                      p.training?.cohort?.modifiers[j] ??
                      Math.floor((value - 10) / 2),
                  )
                }}
              </span>
            </div>
          </div>
        </div>
      </div>
      <small v-for="issue in issues" role="alert">{{ issue }}</small>
      <template v-if="!requiresSetup(c)">
        <div class="line wrap">
          <b>HP {{ c.hp }} / {{ p.hp }}</b>
          <span v-if="p.temporary">+{{ p.temporary }} temp</span>
          <Track v-model="c.hp" :label="'Companion HP ' + (i + 1)" />
          <button @click="c.hp = p.hp">Restore</button>
        </div>
        <small v-if="p.training?.cohort" v-for="hp in [p.training.cohort]">
          {{ p.hd }}d{{ hp.die }} · {{ hp.average }} average · {{ hp.hpAbility }}
          {{ signed(hp.hpBonus) }}
          <template v-if="hp.max !== hp.average + hp.hpBonus">
            · Other {{ signed(hp.max - hp.average - hp.hpBonus) }}
          </template>
        </small>
        <div class="combatReadout">
          <div>
            <b>Defense</b>
            <span>
              AC {{ p.ac }}
              <template v-if="p.featSlots !== null">
                · Touch {{ p.touch }} · Flat-footed {{ p.flat }} · CMD {{ p.cmd }}
              </template>
            </span>
          </div>
          <div>
            <b>Saves</b>
            <span>
              Fort {{ signed(p.saves[0]) }} · Ref {{ signed(p.saves[1]) }} · Will
              {{ signed(p.saves[2]) }}
            </span>
          </div>
          <div>
            <b>Offense</b>
            <span>
              BAB {{ signed(p.bab) }}
              <template v-if="p.featSlots !== null">
                · CMB {{ signed(p.cmb) }} · Initiative {{ signed(p.initiative) }}
              </template>
              <template v-if="!p.squad">
                · Melee {{ signed(p.melee) }} · Ranged {{ signed(p.ranged) }}
              </template>
            </span>
          </div>
          <div v-if="p.attack">
            <b>Attacks</b>
            <span>{{ p.attack }}</span>
          </div>
          <div v-if="p.speed">
            <b>Speed</b>
            <span>{{ p.speed }}</span>
          </div>
        </div>
        <small v-if="p.notes.length">{{ p.notes.join(' · ') }}</small>
        <small v-if="c.conditions.some((e) => e.active && e.rounds !== 0)">
          Effects ·
          {{
            c.conditions
              .filter((e) => e.active && e.rounds !== 0)
              .map((e) => e.name + (e.concentrating ? ' (concentrating)' : ''))
              .join(', ')
          }}
        </small>
        <div v-if="'casting' in p && p.casting" class="line wrap">
          CL {{ p.casting.level }} · SP {{ c.sp }} / {{ p.casting.max }}
          <Track v-model="c.sp" label="Companion spell points" />
        </div>
        <p v-for="item in c.attacks">{{ item.name }} {{ item.bonus }} {{ item.damage }}</p>
        <div v-if="c.details.Source === 'Conjuration'" class="line wrap">
          <template v-if="c.details.Bound">
            <b>Bound creature · no summoning or dismissal</b>
            <details>
              <summary>Bond and spell point costs</summary>
              <p>
                Your creature has no extraplanar subtype and cannot be banished. Only permanently owned
                talents apply. Exclude implement talents.
              </p>
              <p>
                Avoid Focus Casting failure by keeping the creature on the same plane and within 100 feet
                + 10 feet per caster level. If it dies, revive it or wait 30 days or until your next
                level, whichever comes first, to bond with another creature.
              </p>
              <p>
                When you rest to regain spell points, you may pay for form benefits normally activated at
                summoning. Each benefit lasts until your next such rest.
              </p>
            </details>
          </template>
          <b v-else-if="c.details.Defeated">Unavailable until the next day</b>
          <template v-else-if="c.details.Summoned">
            {{ c.details.Summoned }}
            {{ c.details.Summoned === 'Concentration' ? '' : c.nums.Rounds + ' rounds' }}
            <button @click="delete c.details.Summoned">Dismiss</button>
          </template>
          <template v-else>
            <small v-if="c.hp <= 0">Set current HP before summoning.</small>
            <button
              v-for="m in summonOptions(a, c, sheet.companions)"
              :disabled="!!issues.length || !c.details.Form || c.hp <= 0 || a.sp + a.tempSp < m.cost"
              @click="summon(a, c, m.name, sheet.companions)"
            >
              Summon · {{ m.name }} {{ m.rounds ? m.rounds + ' rd' : '' }} · {{ m.cost }} SP
            </button>
          </template>
        </div>
        <CompanionFeats :c="c" :p="p" />
        <CompanionTraining v-if="p.training" :c="c" :profile="p.training" />
      </template>
      <details open>
        <summary>Setup, progression and equipment</summary>
        <div class="fields">
          <label>
            Companion name
            <input v-model="c.name" />
          </label>
          <label>
            Source
            <select v-model="c.details.Source" :disabled="!!c.details.Roster" @change="change(c)">
              <option v-for="s in sources">{{ s }}</option>
            </select>
          </label>
          <label v-if="c.details.Source === 'Conjuration'">
            Base form
            <select aria-label="Base form" v-model="c.details.Form">
              <option value="" disabled>Choose a form…</option>
              <option
                v-for="n in Object.keys(spheres.Conjuration.bases)"
                :key="n"
                :value="n"
                :disabled="!!baseFormReason(c, n)"
              >
                {{ n }}{{ baseFormReason(c, n) ? ' · ' + baseFormReason(c, n) : '' }}
              </option>
            </select>
            <small v-if="arch.selected.includes('Warrior')">
              Warrior requires Biped. Choose Biped or remove Warrior to use a different form.
            </small>
            <small v-else-if="arch.selected.includes('Aquatic')">
              Aquatic requires a base speed of at least 20 ft.
            </small>
          </label>
          <details class="archetypeMenu" v-if="c.details.Source === 'Conjuration'">
            <summary>Archetypes · {{ arch.selected.join(', ') || 'Standard' }}</summary>
            <div v-for="n in template(c)?.forms" :key="n">
              <label class="check">
                <input
                  type="checkbox"
                  :aria-label="n"
                  :aria-describedby="
                    archetypeReason(c, n) ? c.id + '-reason-' + n.split(' ')[0] : undefined
                  "
                  :checked="arch.selected.includes(n)"
                  :disabled="!arch.selected.includes(n) && !!archetypeReason(c, n)"
                  @change="toggleArchetype(c, n)"
                />
                {{ n }}
              </label>
              <small v-if="archetypeReason(c, n)" :id="c.id + '-reason-' + n.split(' ')[0]">
                {{ arch.inactive[n] ? 'Inactive · ' : '' }}{{ archetypeReason(c, n) }}
              </small>
              <small v-else-if="n === 'Warrior'">
                Grants Battle Creature twice. You can trade martial weapon proficiency for a martial
                tradition.
              </small>
              <small v-else-if="n === 'Martial Companion'">
                Proficient progression. For a martial tradition, take Battle Creature twice. Trading base
                attacks covers one pick.
              </small>
            </div>
          </details>
          <CompanionBuild v-if="template(c) || c.details.Source === 'Faction'" :a="a" :c="c" :p="p" />
          <template v-if="c.details.Source === 'Conjuration'">
            <label>
              Slot
              <select v-model="c.details.Slot" :disabled="!!c.details.Roster">
                <option value="">Automatic</option>
                <option v-for="n in summary.conj">{{ n }}</option>
              </select>
            </label>
            <label>
              Base size
              <select
                :value="c.details.Size || 'Medium'"
                @change="c.details.Size = ($event.target as HTMLSelectElement).value"
              >
                <option>Medium</option>
                <option>Small</option>
              </select>
            </label>
            <small v-if="p.size">Effective size · {{ p.size }}</small>
          </template>
          <template v-if="['Beastmastery', 'Mount'].includes(c.details.Source)">
            <label>
              Granted by
              <select v-model="c.details.Grant">
                <option value="">Automatic</option>
                <option v-for="g in summary.animals" :value="g.id">{{ g.source }} · {{ g.name }}</option>
              </select>
            </label>
            <label>
              Animal
              <select v-model="c.details.Form">
                <option
                  v-if="
                    (marine && c.details.Source === 'Beastmastery') || c.details.Form === 'Hippogriff'
                  "
                  value="Hippogriff"
                >
                  Hippogriff · manual stats
                </option>
                <option v-for="(_, k) in tables.animals">{{ k }}</option>
              </select>
            </label>
            <small v-if="c.details.Form === 'Hippogriff'">
              {{
                marine
                  ? 'Sable Company Marine · +2 Ride while mounted and +2 to the hippogriff’s saves against fear within 20 ft.'
                  : 'Sable Company Marine inactive'
              }}
            </small>
            <label v-else>
              Advancement
              <select v-model="c.details.Growth">
                <option>Listed growth</option>
                <option>Dexterity and Constitution</option>
              </select>
            </label>
          </template>
          <label v-if="['Familiar', 'Pet'].includes(c.details.Source)">
            Species
            <select v-model="c.details.Form">
              <option v-for="n in tables.species">{{ n }}</option>
              <option>Custom</option>
            </select>
          </label>
          <template v-if="!template(c) && c.details.Source !== 'Faction'">
            <label>
              Normal HD
              <Num label="Normal HD" v-model="c.nums.HD" :min="1" />
            </label>
            <label>
              Max HP
              <Num label="Companion max HP" v-model="c.maxHp" />
            </label>
            <label>
              Base AC
              <Num label="Companion AC" v-model="c.overrides['Armor class']" override />
            </label>
            <label>
              Attack
              <input v-model="c.details.Attack" />
            </label>
            <label>
              Speed
              <input v-model="c.details.Speed" />
            </label>
          </template>
          <label
            v-if="['Familiar', 'Pet', 'Tamed'].includes(c.details.Source)"
            v-for="(score, j) in c.scores"
          >
            {{ abilities[j] }}
            <Num :label="'Creature ' + abilities[j]" v-model="score.base" />
          </label>
          <template v-if="['Beastmastery', 'Mount'].includes(c.details.Source) || p.featSlots !== null">
            <label v-for="step in Math.floor(p.hd / 4)">
              Increase at {{ step * 4 }} HD
              <select v-model="c.details['Increase ' + step * 4]">
                <option value="">Choose…</option>
                <option
                  v-for="n in abilities.filter(
                    (k) =>
                      !p.absent.includes(k) &&
                      !(
                        k === 'CON' &&
                        c.details.Source === 'Leadership' &&
                        cohortKind(a, c) === 'Construct'
                      ),
                  )"
                >
                  {{ n }}
                </option>
              </select>
            </label>
          </template>
        </div>
        <p>
          {{
            c.details.Source === 'Leadership'
              ? leadershipSkill(a) + ' ranks'
              : c.details.Source === 'Conjuration'
                ? 'Caster level'
                : c.details.Source === 'Faction'
                  ? summary.skill + ' ranks'
                  : 'Progression'
          }}
          {{ p.scale }} · {{ p.progression || p.summary }}
        </p>
        <CompanionForms
          v-if="
            c.details.Source === 'Conjuration' ||
            (c.details.Source === 'Leadership' && cohortKind(a, c) === 'Exotic')
          "
          :a="a"
          :c="c"
          :p="p"
          :cards="sheet.companions"
          :unassigned="summary.unassigned"
        />
        <p
          v-for="f in c.features.filter(
            (f) =>
              !f.archived &&
              ![
                'Feat',
                'Companion talent',
                'Boon',
                'Drawback',
                'Magic talent',
                'Combat talent',
                'Skill talent',
              ].includes(f.category),
          )"
        >
          {{ f.name }} · {{ f.notes }}
        </p>
        <label>
          Abilities, equipment and notes
          <textarea v-model="c.details.Reference" />
        </label>
        <div class="line wrap">
          <button @click="duplicate(c)">Duplicate companion</button>
          <button class="danger" @click="drop(i)">Remove companion</button>
        </div>
      </details>
    </section>
  </div>
</template>
<style scoped>
.archetypeMenu {
  grid-column: 1 / -1;
}
.archetypeMenu > div {
  margin-block: 0.35rem;
}
.archetypeMenu small {
  display: block;
  margin-left: 1.7rem;
  overflow-wrap: anywhere;
}
.companionCard > [role='alert'] {
  display: block;
  margin-block: 0.35rem;
}
.companionCard {
  scroll-margin-top: 8rem;
}
.creature {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 20px;
  padding: 6px;
}
.creature :deep(.portrait img),
.creature :deep(.emptyPortrait) {
  width: 108px;
  height: 108px;
}
.creature :deep(.emptyPortrait) {
  padding: 23px;
  color: var(--teal);
}
.creature :deep(.plain) {
  font-size: 0.82rem;
  display: block;
  margin: auto;
}
.identityBlock h2 {
  font-size: 1.42rem;
  margin: 3px 0 10px;
}
.creatureScores {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 5px;
  max-width: 550px;
}
.creatureScores div {
  background: var(--paper);
  text-align: center;
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 3px;
}
.creatureScores small {
  display: block;
  font-size: 0.76rem;
}
.creatureScores b {
  font-size: 1.15rem;
}
.creatureScores span {
  margin-left: 5px;
  color: var(--teal);
}
.combatReadout {
  border-block: 1px solid var(--line);
  padding: 7px 0;
}
.combatReadout div {
  display: grid;
  grid-template-columns: 5rem 1fr;
  gap: 5px;
  padding: 2px 0;
}
.combatReadout b {
  color: var(--teal);
}
@media (max-width: 680px) {
  .creature {
    gap: 10px;
    padding: 2px;
  }
  .creature :deep(.portrait img),
  .creature :deep(.emptyPortrait) {
    width: 64px;
    height: 64px;
  }
  .creature :deep(.emptyPortrait) {
    padding: 13px;
  }
  .creature :deep(.plain) {
    max-width: 76px;
  }
  .creatureScores {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 3px;
  }
  .creatureScores b {
    font-size: 1rem;
  }
  .creatureScores span {
    font-size: 0.85rem;
    margin-left: 3px;
  }
  .combatReadout div {
    grid-template-columns: 4.2rem 1fr;
  }
}
</style>
