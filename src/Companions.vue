<script setup lang="ts">
import { leadershipSkill } from './ancestry.ts'
import { computed, ref, watch } from 'vue'
import { type Actor, type Sheet, abilities, add, remove, nameOf, copy, uid } from './model.ts'
import { guideFeat } from './progression.ts'
import { knownSpheres } from './play.ts'
import { companionStats, template } from './companions.ts'
import {
  count,
  formAllowed,
  roster,
  newCard,
  magicJobs,
  archetypes,
  conflict,
  summon,
  summonOptions,
} from './roster.ts'
import tables from './companionTables.json'
import Track from './Track.vue'
import Num from './Num.vue'
const props = defineProps<{ a: Actor; sheet: Sheet }>()
const known = computed(() => knownSpheres(props.a))
const marine = computed(() => guideFeat(props.a, 'Sable Company Marine'))
const sources = [
  'Conjuration',
  'Leadership',
  'Beastmastery',
  'Tamed',
  'Mount',
  'Familiar',
  'Pet',
  'Other',
]
const source = ref(known.value.find((n) => sources.includes(n)) || 'Other')
const removed = ref<Actor>()
const summary = computed(() => roster(props.a, props.sheet.companions))
const entries = computed(() =>
  props.sheet.companions.map((c, i) => ({
    c,
    i,
    p: companionStats(props.a, c),
    issues: summary.value.warnings[i],
  })),
)
function undo() {
  if (removed.value) props.sheet.companions.push(removed.value)
  removed.value = undefined
}
function change(c: Actor) {
  delete c.details.Form
  delete c.details.Grant
  delete c.details.Summoned
}
function toggle(c: Actor, n: string) {
  const all = archetypes(c)
  const list = all.includes(n) ? all.filter((x) => x !== n) : [...all, n]
  c.details.Archetype = list.shift() || ''
  c.details.ExtraArchetypes = list.join('|')
}
function learn(c: Actor, event: Event) {
  const el = event.target as HTMLSelectElement
  const paid = summary.value.unassigned.find((f) => f.id === el.value)
  const name = paid?.name || el.value
  if (!name || !formAllowed(c, name, !paid)) return
  const t = template(c)!
  add(c, 'features', {
    name,
    category: 'Companion talent',
    source: c.details.Source,
    choices: paid ? { Purchase: paid.id } : {},
    wiki: t.url + '#' + (t.talents as Record<string, string>)[name],
  })
  el.value = ''
}
watch(
  () => props.sheet.companions.map((c) => c.hp),
  (values, prev) => {
    values.forEach((hp, i) => {
      const c = props.sheet.companions[i]
      if (hp <= 0 && c.details.Summoned && prev[i] > 0) {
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
        <label v-if="known.includes('Leadership')">
          Leadership package
          <select v-model="a.details['Leadership package']">
            <option value="">Choose…</option>
            <option>Cohort</option>
            <option>Follower</option>
          </select>
        </label>
        <label v-if="known.includes('Beastmastery')">
          Beastmastery package
          <select v-model="a.details['Beastmastery package']">
            <option value="">Choose…</option>
            <option>Ride</option>
            <option>Handle Animal</option>
          </select>
        </label>
      </div>
      <p v-if="summary.cohort || summary.cohortHD">
        Cohort HD · {{ summary.cohortHD }} / {{ summary.total }} · maximum {{ summary.individual }} each
        <b v-if="summary.cohortHD > summary.total" role="alert">Over recruitment limit</b>
      </p>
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
        <button class="primary" @click="sheet.companions.push(newCard(source))">Add companion</button>
        <button v-if="removed" @click="undo">Undo removal</button>
      </div>
    </section>
    <section
      v-for="{ c, p, i, issues } in entries"
      :key="c.id"
      :id="'card-' + c.id"
      class="panel companionCard"
    >
      <h2>{{ nameOf(c) }} · {{ c.details.Source || 'Companion' }}</h2>
      <small v-for="issue in issues" role="alert">{{ issue }}</small>
      <div class="line wrap">
        <b>HP {{ c.hp }} / {{ p.hp }}</b>
        <Track v-model="c.hp" :label="'Companion HP ' + (i + 1)" />
        <button @click="c.hp = p.hp">Restore</button>
      </div>
      <p>
        AC {{ p.ac }} · Fort / Ref / Will {{ p.saves.join(' / ') }} · BAB {{ p.bab }} · {{ p.speed }}
      </p>
      <p>{{ p.attack }}</p>
      <div v-if="'casting' in p && p.casting" class="line wrap">
        CL {{ p.casting.level }} · SP {{ c.sp }} / {{ p.casting.max }}
        <Track v-model="c.sp" label="Companion spell points" />
      </div>
      <p v-for="item in c.attacks">{{ item.name }} {{ item.bonus }} {{ item.damage }}</p>
      <div v-if="c.details.Source === 'Conjuration'" class="line wrap">
        <b v-if="c.details.Defeated">Unavailable until the next day</b>
        <template v-else-if="c.details.Summoned">
          {{ c.details.Summoned }}
          {{ c.details.Summoned === 'Concentration' ? '' : c.nums.Rounds + ' rounds' }}
          <button @click="delete c.details.Summoned">Dismiss</button>
        </template>
        <template v-else>
          <small v-if="c.hp <= 0">Set current HP before summoning.</small>
          <button
            v-for="m in summonOptions(a, c)"
            :disabled="!!issues.length || !c.details.Form || c.hp <= 0 || a.sp + a.tempSp < m.cost"
            @click="summon(a, c, m.name)"
          >
            Summon · {{ m.name }} {{ m.rounds ? m.rounds + ' rd' : '' }} · {{ m.cost }} SP
          </button>
        </template>
      </div>
      <details open>
        <summary>Setup, progression and equipment</summary>
        <div class="fields">
          <label>
            Companion name
            <input v-model="c.name" />
          </label>
          <label>
            Source
            <select v-model="c.details.Source" @change="change(c)">
              <option v-for="s in sources">{{ s }}</option>
            </select>
          </label>
          <label v-if="template(c)">
            {{ c.details.Source === 'Leadership' ? 'Cohort type' : 'Base form' }}
            <select
              :aria-label="c.details.Source === 'Leadership' ? 'Cohort type' : 'Base form'"
              v-model="c.details.Form"
            >
              <option
                v-for="n in Object.keys(template(c)!.bases).filter(
                  (n) => !magicJobs.includes(n) || summary.magic,
                )"
              >
                {{ n }}
              </option>
            </select>
          </label>
          <template v-if="c.details.Source === 'Conjuration'">
            <template v-if="archetypes(c).includes('Mage')">
              <label>
                Tradition
                <input v-model="c.details.Tradition" placeholder="Natural casting" />
              </label>
              <label>
                Casting ability
                <select v-model="c.details['Casting ability']">
                  <option v-for="k in ['CHA', 'INT', 'WIS']">{{ k }}</option>
                </select>
              </label>
            </template>
            <label>
              Slot
              <select v-model="c.details.Slot">
                <option value="">Automatic</option>
                <option v-for="n in summary.conj">{{ n }}</option>
              </select>
            </label>
            <label>
              Size
              <select v-model="c.details.Size">
                <option>Medium</option>
                <option>Small</option>
              </select>
            </label>
          </template>
          <template v-if="c.details.Source === 'Leadership'">
            <label>
              Cohort HD
              <select
                :value="c.nums['Cohort HD'] || summary.individual"
                @change="c.nums['Cohort HD'] = Number(($event.target as HTMLSelectElement).value)"
              >
                <option
                  v-if="c.nums['Cohort HD'] > summary.individual"
                  disabled
                  :value="c.nums['Cohort HD']"
                >
                  {{ c.nums['Cohort HD'] }} · above limit
                </option>
                <option v-for="n in summary.individual">{{ n }}</option>
              </select>
            </label>
            <label>
              Race
              <input v-model="c.details.Race" />
            </label>
            <label>
              Tradition
              <input v-model="c.details.Tradition" />
            </label>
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
          <template v-if="!template(c)">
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
          <template
            v-if="['Beastmastery', 'Mount', 'Conjuration', 'Leadership'].includes(c.details.Source)"
          >
            <label v-for="step in Math.floor(p.hd / 4)">
              Increase at {{ step * 4 }} HD
              <select v-model="c.details['Increase ' + step * 4]">
                <option value="">Choose…</option>
                <option v-for="n in abilities">{{ n }}</option>
              </select>
            </label>
          </template>
        </div>
        <details v-if="c.details.Source === 'Conjuration'">
          <summary>Archetypes · {{ archetypes(c).join(', ') || 'Standard' }}</summary>
          <label class="check" v-for="n in template(c)?.forms">
            <input
              type="checkbox"
              :checked="archetypes(c).includes(n)"
              :disabled="!archetypes(c).includes(n) && conflict(c, n)"
              @change="toggle(c, n)"
            />
            {{ n }}
          </label>
        </details>
        <p>
          {{
            c.details.Source === 'Leadership'
              ? leadershipSkill(a) + ' ranks'
              : c.details.Source === 'Conjuration'
                ? 'Caster level'
                : 'Progression'
          }}
          {{ p.scale }} · {{ p.summary }}
        </p>
        <small v-if="template(c)">{{ p.abilities }}</small>
        <label v-if="c.details.Source === 'Conjuration'">
          Companion talent
          <select aria-label="Companion talent" value="" @change="learn(c, $event)">
            <option value="" disabled>Choose a talent…</option>
            <optgroup label="Free selection">
              <option
                v-for="n in Object.keys(template(c)!.talents).filter((n) => formAllowed(c, n, true))"
              >
                {{ n }}
              </option>
            </optgroup>
            <optgroup label="Learned on hero">
              <option
                v-for="f in summary.unassigned.filter((f) => formAllowed(c, f.name, false))"
                :value="f.id"
              >
                {{ f.name }}
              </option>
            </optgroup>
          </select>
        </label>
        <p v-for="f in c.features.filter((f) => !f.archived)">
          {{ f.name }} · {{ f.notes }}
          <button v-if="f.category === 'Companion talent'" @click="remove(c, 'features', f.id)">
            Remove
          </button>
        </p>
        <label>
          Feats, abilities and equipment
          <textarea v-model="c.details.Reference" />
        </label>
        <div class="line wrap">
          <button @click="sheet.companions.push({ ...copy(c), id: uid(), name: nameOf(c) + ' (copy)' })">
            Duplicate companion
          </button>
          <button class="danger" @click="removed = sheet.companions.splice(i, 1)[0]">
            Remove companion
          </button>
        </div>
      </details>
    </section>
  </div>
</template>
