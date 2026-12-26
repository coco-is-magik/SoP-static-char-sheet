<script setup lang="ts">
import { effectiveRanks } from './training.ts'
import { senses } from './traits.ts'
import { replaced } from './ancestry.ts'
import RaceFields from './RaceFields.vue'
import { ref } from 'vue'
import { deities, alignments, languages } from './presets.ts'
import { knownLanguages, abilityMod, bodyForm, effectiveSize } from './model.ts'
import ClassSetup from './ClassSetup.vue'
import Choice from './Choice.vue'
import { type Actor, bio } from './model.ts'
const props = defineProps<{ a: Actor }>()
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
  Progression: bio.filter((k) => k.includes('XP') || k === 'Racial favored bonus'),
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
    <RaceFields :a="a" />
    <Choice label="Alignment" :options="alignments" v-model="a.details.Alignment" />
    <Choice label="Deity" :options="deities" v-model="a.details.Deity" />
    <label>
      Size
      <output>{{ effectiveSize(a) }}</output>
    </label>
    <label>
      Carrying body
      <output>{{ bodyForm(a) }}</output>
    </label>
  </div>
  <p v-if="senses(a)">{{ senses(a) }}</p>
  <ClassSetup :a="a" />
  <h3>Languages & communication</h3>
  <p>
    INT
    {{ Math.max(0, abilityMod(a, 'INT')) }} · Linguistics {{ effectiveRanks(a, 'Linguistics') }} ranks
  </p>
  <p v-if="a.ancestry?.name === 'Dwarf' && replaced(a, 'Languages')">
    Dwarven · Xenophobic. No bonus languages from Intelligence. Two Linguistics ranks per language.
  </p>
  <template v-else-if="a.ancestry">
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
