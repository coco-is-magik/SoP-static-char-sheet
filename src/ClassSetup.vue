<script setup lang="ts">
import { hedgePaths, pathNames } from './hedge.ts'
import { computed } from 'vue'
import { tradeTradition } from './trade.ts'
import { classes } from './classes.ts'
import { packageName } from './packages.ts'
import { type Actor, add, remove, signed } from './model.ts'
import {
  table,
  progression,
  grants,
  specs,
  points,
  trained,
  activation,
  purchasedCombatSphere,
  martialOption,
  castingClass,
  type ClassRow,
} from './progression.ts'
import spheres from './spheresData.json'
import Choice from './Choice.vue'
import Num from './Num.vue'
const props = defineProps<{ a: Actor }>()
const paidGuardianPackage = computed(
  () =>
    purchasedCombatSphere(props.a, 'Guardian') &&
    packageName('Guardian', props.a.details['Guardian package'] ?? ''),
)
const skillCount = (c: ClassRow) =>
  c.name === 'Conscript' ? 3 : c.name === 'Agent' ? 4 : c.name === 'Professional' ? 10 : 0
const available = computed(() => classes.filter((n) => !props.a.classes.some((c) => c.name === n)))
function choose(name: string) {
  if (!name) return
  if (name === ':custom') add(props.a, 'classes', { name: 'Custom' })
  else add(props.a, 'classes', { name })
}
function set(c: ClassRow, key: string, value: string) {
  c.choices = { ...c.choices, [key]: value }
}
function change(c: ClassRow, name: string) {
  if (!name) return
  if (table(c) || classes.includes(name)) {
    delete c.specializations
    delete c.choices
    delete c.twoPlusInt
    c.ranks = 0
    c.cl = 0
    c.bab = 0
    c.hd = ''
  }
  c.name = name
}
function toggle(c: ClassRow, n: string) {
  const list = specs(c)
  c.specializations = list.includes(n) ? list.filter((s) => s !== n) : [...list, n]
}
const bonds: Record<string, string[]> = {
  Wizard: ['Familiar', 'Bonded object'],
  Druid: ['Animal Companion', 'Domain'],
  Ranger: ['Animal Companion', 'Allies'],
  Paladin: ['Mount', 'Weapon'],
}
const specific: Record<string, string[]> = {
  'Channel Energy': ['Positive', 'Negative'],
  'Cleric Domains':
    'Air Animal Artifice Chaos Charm Community Darkness Death Destruction Earth Evil Fire Glory Good Healing Knowledge Law Liberation Luck Madness Magic Nobility Plant Protection Repose Rune Strength Sun Travel Trickery War Water Weather'.split(
      ' ',
    ),
  'Sorcerer Bloodline':
    'Aberrant Abyssal Arcane Celestial Destined Draconic Elemental Fey Infernal Undead'.split(' '),
  'Favored Terrain': [
    'Cold',
    'Desert',
    'Forest',
    'Jungle',
    'Mountain',
    'Plains',
    'Swamp',
    'Underground',
    'Urban',
    'Water',
  ],
}
function options(c: ClassRow, n: string) {
  if (n.startsWith('Sphere Specialization'))
    return Object.entries(spheres)
      .filter(([, s]) => s.kind === (c.name === 'Incanter' ? 'Magic' : 'Combat'))
      .map(([key]) => key)
  return specific[n] ?? []
}
</script>
<template>
  <h3>Classes</h3>
  <label v-if="!a.classes.length">
    Choose your first class
    <select aria-label="Class" value="" @change="choose(($event.target as HTMLSelectElement).value)">
      <option value="" disabled>Choose a class…</option>
      <option value=":custom">Custom</option>
      <option v-for="name in available">{{ name }}</option>
    </select>
  </label>
  <article v-for="(c, i) in a.classes" :key="c.id" class="classCard">
    <div class="fields">
      <Choice
        label="Class"
        :options="[...available, ...(classes.includes(c.name) ? [c.name] : [])].sort()"
        :model-value="c.name"
        @update:model-value="change(c, $event)"
      />
      <label>
        Level
        <input
          type="number"
          aria-label="Class level"
          min="1"
          max="20"
          :value="c.level"
          @input="
            c.level = Math.min(
              20,
              Math.max(1, Math.trunc(($event.target as HTMLInputElement).valueAsNumber) || 1),
            )
          "
          @blur="($event.target as HTMLInputElement).value = String(c.level)"
        />
      </label>
    </div>
    <template v-if="table(c)">
      <label v-if="martialOption(c)">
        Archetype
        <select
          aria-label="Archetype"
          :value="c.choices?.Archetype || ''"
          @change="set(c, 'Archetype', ($event.target as HTMLSelectElement).value)"
        >
          <option value="">Base class</option>
          <option>{{ martialOption(c) }}</option>
        </select>
      </label>
      <template v-if="c.name === 'Hedgewitch'">
        <label v-if="c.choices?.Archetype === 'Martial Hedgewitch'">
          Retain path
          <select
            :value="hedgePaths(c)[0]"
            @change="set(c, 'Retain', ($event.target as HTMLSelectElement).value)"
          >
            <option v-for="k in ['Path 1', 'Path 2']" :value="k">
              {{ k }} · {{ c.choices?.[k] || 'Empty' }}
            </option>
          </select>
        </label>
        <label v-for="k in hedgePaths(c)">
          {{ k }}
          <select
            :id="'hedge-' + k"
            :aria-label="'Hedgewitch ' + k"
            :value="c.choices?.[k] || ''"
            @change="set(c, k, ($event.target as HTMLSelectElement).value)"
          >
            <option value="">Choose path…</option>
            <option
              v-for="p in pathNames"
              :disabled="hedgePaths(c).some((x) => x !== k && c.choices?.[x] === p)"
            >
              {{ p }}
            </option>
          </select>
        </label>
        <small>Choose secrets and path options in Advancement.</small>
      </template>
      <small v-if="i === 0 && a.classes.length > 1">First class for starting traditions</small>
      <p v-for="p in [progression(c)]">
        <b>d{{ p.die }} · BAB {{ signed(p.bab) }} · {{ table(c)?.ranks }} + INT ranks</b>
        · Saves {{ p.saves.map(signed).join(' / ') }}
        <span v-if="castingClass(c)">· CL {{ Math.max(1, p.cl) }}</span>
      </p>
      <label v-if="Object.hasOwn(bonds, c.name)">
        Bond
        <select
          :value="c.choices?.Bond || ''"
          @change="set(c, 'Bond', ($event.target as HTMLSelectElement).value)"
        >
          <option value="">Choose…</option>
          <option v-for="n in bonds[c.name]">{{ n }}</option>
        </select>
      </label>
      <label v-if="c.name === 'Druid' && c.choices?.Bond === 'Domain'">
        Domain
        <input
          :value="c.choices.Domain"
          @input="set(c, 'Domain', ($event.target as HTMLInputElement).value)"
        />
      </label>
      <template v-if="c.name === 'Cleric' || c.name === 'Sorcerer'">
        <label
          v-for="key in c.name === 'Cleric'
            ? ['Domain', 'Second domain', 'Channel Energy']
            : ['Bloodline']"
        >
          {{ key }}
          <input
            :value="c.choices?.[key]"
            @input="set(c, key, ($event.target as HTMLInputElement).value)"
          />
        </label>
      </template>
      <label v-if="c.name === 'Paladin' && c.level >= 2">
        Divine Grace
        <select
          :value="a.details['Divine Grace'] || 'Automatic'"
          @change="a.details['Divine Grace'] = ($event.target as HTMLSelectElement).value"
        >
          <option value="Automatic">Automatic</option>
          <option value="Manual">Manual</option>
        </select>
      </label>
      <template v-if="table(c)?.specs">
        <label>
          Specializations · {{ points(c) }} / 5 points
          <select
            aria-label="Add specialization"
            value=""
            @change="
              toggle(c, ($event.target as HTMLSelectElement).value)
              ;($event.target as HTMLSelectElement).value = ''
            "
          >
            <option value="" disabled>Trade bonus feats for a specialization…</option>
            <option
              v-for="[name, [cost]] in Object.entries(table(c)!.specs!)"
              :value="name"
              :disabled="specs(c).includes(name) || points(c) + cost > 5"
            >
              {{ name }} · {{ cost }}
            </option>
          </select>
        </label>
        <div v-for="n in specs(c)" :key="n">
          <div class="line wrap">
            <a :href="table(c)!.url + '#' + table(c)!.specs![n][1]" target="_blank" rel="noopener">
              {{ n }}
            </a>
            <small>Level {{ activation(c, n) }}</small>
            <button
              v-if="activation(c, n) > 1"
              @click="c.specializations = [n, ...specs(c).filter((x) => x !== n)]"
            >
              Take first
            </button>
            <button @click="toggle(c, n)">Remove</button>
          </div>
          <Choice
            v-if="options(c, n).length"
            :label="n + ' choice'"
            :model-value="c.choices?.[n]"
            :options="options(c, n)"
            @update:model-value="set(c, n, $event)"
          />
          <label
            v-else-if="/Familiar|Training|Enemy|Mount|Identity|Monstrous Form|Ki Cultivator/.test(n)"
          >
            {{ n }} choice
            <input
              :value="c.choices?.[n]"
              @input="set(c, n, ($event.target as HTMLInputElement).value)"
            />
            <small v-if="n === 'Finesse Training'">
              Enter weapon names separated by commas, including Bite for Dragonmaw. Dex to damage unlocks
              at levels 4, 12 and 18.
            </small>
          </label>
          <small v-if="n === 'Cavalier Training' && paidGuardianPackage === 'Patrol'">
            Adds Challenge. Your original Patrol purchase still costs one talent.
          </small>
          <small v-if="n === 'Cavalier Training' && paidGuardianPackage === 'Challenge'">
            You already have Challenge. The first eligible paid Guardian talent in Spheres is free.
          </small>
          <small v-if="n === 'Indomitable Will'">
            Good Will progression · base Will {{ signed(progression(c).saves[2]) }}
          </small>
        </div>
      </template>
      <template v-if="skillCount(c) && !tradeTradition(a)">
        <details>
          <summary>Choose {{ skillCount(c) }} class skills</summary>
          <label v-for="n in skillCount(c)">
            Class skill {{ n }}
            <select
              :value="c.choices?.['Class skill ' + n] || ''"
              @change="set(c, 'Class skill ' + n, ($event.target as HTMLSelectElement).value)"
            >
              <option value="">Choose…</option>
              <option
                v-for="s in a.skills"
                :disabled="trained(c, s.name) && s.name !== c.choices?.['Class skill ' + n]"
              >
                {{ s.name }}
              </option>
            </select>
          </label>
        </details>
      </template>
      <template v-if="c.name === 'Conscript'">
        <label>
          Additional specialization at level 2 · replaces bonus talents at 1, 5, 9, 13 and 17
          <select
            :value="c.choices?.['Additional sphere'] || ''"
            @change="set(c, 'Additional sphere', ($event.target as HTMLSelectElement).value)"
          >
            <option value="">Keep bonus talents</option>
            <option
              v-for="n in options(c, 'Sphere Specializations')"
              :disabled="n === c.choices?.['Sphere Specializations']"
            >
              {{ n }}
            </option>
          </select>
        </label>
      </template>
      <details>
        <summary>Granted features · {{ c.name }}</summary>
        <p v-for="g in grants(c)">{{ g.level }} · {{ g.features.join(', ') || '—' }}</p>
        <a :href="table(c)?.url" target="_blank" rel="noopener">Class reference</a>
      </details>
    </template>
    <div v-else class="fields">
      <label v-for="key in ['Fortitude', 'Reflex', 'Will']">
        Class {{ key }} base
        <input
          type="number"
          :value="c.choices?.[key]"
          @input="set(c, key, ($event.target as HTMLInputElement).value)"
        />
      </label>
      <label>
        Hit die
        <input v-model="c.hd" placeholder="d8" />
      </label>
      <label>
        BAB
        <Num label="Class BAB" v-model="c.bab" />
      </label>
      <label>
        Caster level
        <Num label="Caster level" v-model="c.cl" />
      </label>
      <label>
        Total skill ranks
        <Num label="Class skill ranks" v-model="c.ranks" />
      </label>
      <label class="check">
        <input type="checkbox" v-model="c.twoPlusInt" />
        2 + INT
      </label>
    </div>
    <button
      class="plain danger"
      :aria-label="'Remove class ' + c.name"
      @click="remove(a, 'classes', c.id)"
    >
      Remove {{ c.name || 'class' }}
    </button>
  </article>
  <label v-if="a.classes.length">
    Add class
    <select
      aria-label="Add class"
      value=""
      @change="
        choose(($event.target as HTMLSelectElement).value)
        ;($event.target as HTMLSelectElement).value = ''
      "
    >
      <option disabled value="">Multiclass…</option>
      <option value=":custom">Custom</option>
      <option v-for="name in available">{{ name }}</option>
    </select>
  </label>
  <Choice label="Favored class" :options="classes" v-model="a.details['Favored class']" />
</template>
