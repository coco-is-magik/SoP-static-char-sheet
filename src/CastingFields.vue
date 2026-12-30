<script setup lang="ts">
import { computed } from 'vue'
import { ExternalLink } from 'lucide-vue-next'
import type { Actor } from './model.ts'
import {
  baseName,
  castingChoiceLabel,
  conditions,
  details,
  menus,
  repeatable,
  type evaluateCasting,
} from './castingChoices.ts'
import { drawbackFeat } from './drawbackFeats.ts'
import CurseFields from './CurseFields.vue'
import OathFields from './OathFields.vue'
import { customOath } from './oaths.ts'
const props = defineProps<{
  a: Actor
  feature: Actor['features'][number]
  rules: ReturnType<typeof evaluateCasting>
}>()
const name = computed(() => baseName(props.feature.name))
const row = computed(() => props.rules.results.get(props.feature.id))
const choices = computed(() => props.feature.choices ?? {})
const picks = computed(() => props.rules.featOptions(props.feature.id))
const selectedFeat = computed(() => props.rules.featGrants.find((g) => g.id === props.feature.id))
const savedFeat = computed(() => drawbackFeat(choices.value.Feat || ''))
const menu = computed(() => menus.get(name.value))
const fields = computed(() => {
  if (name.value === 'Oathbound Casting' && choices.value.Oath === customOath) return ['Code', 'Points']
  const key = details.get(name.value)
  return key ? [key] : []
})
function set(key: string, e: Event) {
  const el = e.target as HTMLInputElement
  const value = el.type === 'checkbox' ? (el.checked ? 'yes' : '') : el.value
  props.feature.choices = { ...choices.value, [key]: value }
}
</script>
<template>
  <CurseFields v-if="name === 'Innate Curse'" :a="a" :feature="feature" />
  <OathFields v-if="name === 'Oathbound Casting'" :a="a" :feature="feature" :active="!!row?.boon" />
  <template v-if="name === 'Drawback Feat'">
    <label>
      Drawback feat
      <select
        aria-label="Drawback feat"
        :disabled="!picks.length"
        :value="selectedFeat?.name || ''"
        @change="set('Feat', $event)"
      >
        <option value="">{{ picks.length ? 'Choose a feat…' : 'No eligible feats' }}</option>
        <option v-for="pick in picks" :key="pick.name" :value="pick.name">{{ pick.name }}</option>
      </select>
    </label>
    <small v-if="choices.Feat && !selectedFeat">Saved pick · {{ choices.Feat }}</small>
    <small v-if="savedFeat">
      <a :href="savedFeat.url" target="_blank" rel="noopener">
        {{ savedFeat.name }} rules
        <ExternalLink aria-hidden="true" />
      </a>
    </small>
  </template>
  <div class="fields">
    <label v-if="menu">
      {{ menu[0] }}
      <select
        :aria-label="name + ' ' + menu[0]"
        :value="choices[menu[0]] || ''"
        @change="set(menu[0], $event)"
      >
        <option value="">Choose…</option>
        <option v-for="value in menu.slice(1)" :key="value" :value="value">
          {{ value }}
        </option>
      </select>
    </label>
    <label v-if="repeatable.has(name)">
      Times
      <select :aria-label="name + ' Times'" :value="choices.Times || '1'" @change="set('Times', $event)">
        <option>1</option>
        <option :disabled="(rules.counts.get(name) ?? 0) > (row?.reason ? 0 : (row?.times ?? 0))">
          2
        </option>
      </select>
    </label>
    <label v-for="key in fields" :key="key">
      {{ castingChoiceLabel(feature, key) }}
      <input
        :aria-label="name + ' ' + key"
        :type="key === 'Points' ? 'number' : 'text'"
        min="1"
        max="99"
        :value="choices[key] ?? ''"
        @input="set(key, $event)"
      />
    </label>
  </div>
  <label class="line wrap" v-for="key in conditions(name, choices)" :key="key">
    <input
      type="checkbox"
      :disabled="!!rules.blocked(key) && choices[key] !== 'yes'"
      :checked="choices[key] === 'yes'"
      @change="set(key, $event)"
    />
    {{ key }} {{ rules.blocked(key) }}
  </label>
  <small v-if="row" aria-live="polite">
    {{
      row.reason ? 'Inactive: ' + row.reason : `${row.boon} for boons · ${row.spell} for spell points`
    }}
  </small>
</template>
