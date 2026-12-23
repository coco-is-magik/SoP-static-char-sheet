<script setup lang="ts">
import { ref, computed } from 'vue'
import {
  raceGroups,
  racialChoices,
  preset,
  sizes,
  deities,
  alignments,
  languages,
  type Race,
} from './presets.ts'
import { knownLanguages, abilityMod, customRace } from './model.ts'
import Choice from './Choice.vue'
import { classes } from './classes.ts'
import { type Actor, bio } from './model.ts'
import Rows from './Rows.vue'
import Num from './Num.vue'
const props = defineProps<{ a: Actor }>()
const race = computed(() => props.a.ancestry?.name ?? (customRace(props.a) ? 'Custom' : ''))
const choices = computed(() => racialChoices(race.value))
const flexible = computed(() =>
  props.a.ancestry?.modifiers.find(
    (m) => choices.value.includes(m.target) && m.type === 'Racial' && m.value === 2,
  ),
)
function selectRace(event: Event) {
  const name = (event.target as HTMLSelectElement).value as Race | 'Custom' | ''
  const a = props.a
  if (!name || name === 'Custom') {
    delete a.ancestry
    if (name) a.details.Race = ''
    else {
      delete a.details.Race
      for (const s of a.scores) s.racial = 0
    }
    return
  }
  a.ancestry = preset(name, 'STR')
  a.details.Race = name
  if (a.body === 'Manual') a.body = 'Biped'
}
const customLanguage = ref(false)
const tongue = ref(''),
  source = ref('Other')
const groups = {
  Identity: ['Player', 'Campaign', 'Gender', 'Age', 'Homeland'],
  Appearance: [
    'Height',
    'Weight',
    'Skin',
    'Hair',
    'Eyes',
    'Creature type',
    'Subtypes',
    'Senses',
    'Reach',
    'Space',
  ],
  Progression: bio.filter(
    (k) =>
      k === 'XP' ||
      k.includes('XP') ||
      (k !== 'Favored class' && k.toLowerCase().includes('favored')) ||
      k.includes('bonus / level'),
  ),
}
function chooseLanguage(event: Event) {
  const select = event.target as HTMLSelectElement
  customLanguage.value = select.value === 'Custom'
  if (!customLanguage.value && select.value) {
    tongue.value = select.value
    learn()
    select.value = ''
  }
}
function learn() {
  if (!tongue.value.trim() || knownLanguages(props.a).includes(tongue.value.trim())) return
  props.a.languages.push({ name: tongue.value.trim(), source: source.value })
  tongue.value = ''
}
</script>
<template>
  <label>
    Character name
    <input v-model="a.name" placeholder="Unnamed Character" />
  </label>
  <div class="fields">
    <label>
      Race
      <select aria-label="Race" :value="race" @change="selectRace">
        <option value="">Not set</option>
        <option value="Custom">Custom</option>
        <optgroup v-for="(names, group) in raceGroups" :label="group" :key="group">
          <option v-for="r in names" :key="r" :value="r">{{ r }}</option>
        </optgroup>
      </select>
    </label>
    <label v-if="race === 'Custom'">
      Custom race
      <input v-model="a.details.Race" />
    </label>
    <label v-if="flexible">
      Bonus ability
      <select aria-label="Bonus ability" v-model="flexible.target">
        <option v-for="v in choices" :key="v">{{ v }}</option>
      </select>
    </label>
    <Choice label="Alignment" :options="alignments" v-model="a.details.Alignment" />
    <Choice label="Deity" :options="deities" v-model="a.details.Deity" />
    <label>
      Size
      <input list="sizeList" v-model="a.details.Size" :placeholder="a.ancestry?.size || 'Medium'" />
    </label>
    <label>
      Size rules
      <select v-model="a.body">
        <option>Manual</option>
        <option>Biped</option>
        <option>Quadruped</option>
      </select>
    </label>
  </div>
  <datalist id="sizeList"><option v-for="v in sizes" :value="v" /></datalist>
  <p v-if="a.ancestry?.senses">{{ a.ancestry.senses }}</p>
  <h3>Classes</h3>
  <Choice label="Favored class" :options="classes" v-model="a.details['Favored class']" />
  <Rows inline :a="a" k="classes" label="class">
    <template #name="{ i }">
      <div class="fields">
        <Choice v-model="a.classes[i].name" label="Class" :options="classes" />
        <label>
          Level
          <Num label="Class level" :min="0" v-model="a.classes[i].level" />
        </label>
        <label>
          Caster level
          <Num label="Caster level" v-model="a.classes[i].cl" />
        </label>
        <label>
          BAB
          <Num label="Class BAB" v-model="a.classes[i].bab" />
        </label>
        <label>
          Total skill ranks granted
          <Num label="Class skill ranks" v-model="a.classes[i].ranks" />
        </label>
        <label>
          Hit die
          <input list="dice" v-model="a.classes[i].hd" />
        </label>
      </div>
    </template>
  </Rows>
  <datalist id="dice"><option v-for="d in ['d4', 'd6', 'd8', 'd10', 'd12']" :value="d" /></datalist>
  <h3>Languages & communication</h3>
  <p>
    INT
    {{ Math.max(0, abilityMod(a, 'INT')) }} · Linguistics
    {{ a.skills.find((s) => s.name === 'Linguistics')?.ranks ?? 0 }} ranks
  </p>
  <template v-if="a.ancestry">
    <button
      v-for="(l, i) in a.ancestry.tongues"
      :aria-label="'Remove starting ' + l"
      @click="a.ancestry.tongues.splice(i, 1)"
    >
      {{ l }} · starting ×
    </button>
  </template>
  <button
    v-for="(l, i) in a.languages"
    :aria-label="'Remove ' + l.name"
    @click="a.languages.splice(i, 1)"
  >
    {{ l.name }} · {{ l.source }} ×
  </button>
  <div class="fields">
    <label>
      Learned from
      <select v-model="source">
        <option
          v-for="v in ['Starting', 'Intelligence', 'Linguistics', 'Ability', 'Equipment', 'Other']"
        >
          {{ v }}
        </option>
      </select>
    </label>
    <label>
      Language
      <select aria-label="Language" @change="chooseLanguage">
        <option value="">Add language…</option>
        <option>Custom</option>
        <option v-for="v in languages" :key="v" :disabled="knownLanguages(a).includes(v)">
          {{ v }}
        </option>
      </select>
    </label>
  </div>
  <label v-if="customLanguage">
    Custom language
    <input v-model="tongue" @keydown.enter.prevent="learn" />
  </label>
  <button
    v-if="customLanguage"
    @click="learn"
    :disabled="!tongue.trim() || knownLanguages(a).includes(tongue.trim())"
  >
    Add language
  </button>
  <label v-if="a.details.Languages">
    Imported languages
    <input v-model="a.details.Languages" />
  </label>
  <details v-for="(keys, title) in groups">
    <summary>{{ title }}</summary>
    <div class="fields">
      <label v-for="key in keys">
        {{ key }}
        <input v-model="a.details[key]" />
      </label>
    </div>
  </details>
</template>
