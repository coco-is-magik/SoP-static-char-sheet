<script setup lang="ts">
import { computed, ref } from 'vue'
import { type Actor, add, abilities, level, remove } from './model.ts'
import traditions from './traditions.json'
import { castingChoices, drawbackPoints } from './progression.ts'
import { baseName, repeatable } from './castingChoices.ts'
import CurseFields from './CurseFields.vue'
import CastingFields from './CastingFields.vue'
import { tradition, eligible, castingAbility, castingOptions, unorthodoxCasting } from './progression.ts'
import { traditionPicks } from './traditionPicks.ts'
import Panel from './Panel.vue'
import { BookOpen } from 'lucide-vue-next'
const props = defineProps<{ a: Actor; kind: 'Magic' | 'Combat'; noneLabel?: string }>()
const title = { Magic: 'Casting tradition', Combat: 'Martial tradition' }[props.kind]
const picks = computed(() => traditionPicks(props.a, props.kind))
const chosen = computed(() => props.a.details[title] || '')
const available = computed(() => eligible(props.a, props.kind))
const preset = computed(() => tradition(props.a, props.kind))
const kinds = ['Drawback', 'Boon'] as const
type Choice = (typeof kinds)[number]
const search = ref({ Drawback: '', Boon: '' })
const rules = computed(() => castingChoices(props.a))
function selected(key: Choice) {
  return props.a.features.filter(
    (f) => !f.archived && !f.sphere && f.category === key && f.source !== 'Sphere drawback',
  )
}
function matches(key: Choice) {
  return Object.keys(traditions[key]).filter((n) =>
    n.toLowerCase().includes(search.value[key].trim().toLowerCase()),
  )
}
function excluded(key: Choice, n: string) {
  const name = baseName(n)
  if (
    !['Drawback Feat', 'Wild Will'].includes(name) &&
    selected(key).some((f) => baseName(f.name) === name)
  )
    return repeatable.has(name) ? 'Change Times on the selected drawback' : 'Already selected'
  return rules.value.reason(key, name)
}
function options(key: Choice) {
  return matches(key).filter((n) => !excluded(key, n))
}
function select(e: Event) {
  const a = props.a
  a.details[title] = (e.target as HTMLSelectElement).value
  const ab = preset.value?.ability[0]?.slice(0, 3).toUpperCase()
  if (props.kind === 'Magic' && ab && abilities.includes(ab) && castingOptions(a).includes(ab))
    a.details['Casting ability'] = ab
}
function option(name: string, key: Choice) {
  if (!options(key).includes(name)) return
  add(props.a, 'features', {
    name,
    level: level(props.a),
    category: key === 'Boon' ? 'Boon' : 'Drawback',
    source: key === 'Drawback' ? 'General drawback' : key,
    wiki: (traditions[key] as Record<string, string>)[name],
  })
  search.value[key] = ''
}
</script>
<template>
  <Panel :inline="!!a.cardTraining" :title="available ? title : kind + ' spheres'" :icon="BookOpen">
    <template v-if="available">
      <label>
        {{ title }}
        <select :aria-label="title" :value="chosen" @change="select">
          <option value="">{{ noneLabel || 'None' }}</option>
          <option>Custom</option>
          <option v-if="chosen && !Object.hasOwn(traditions[kind], chosen) && chosen !== 'Custom'">
            {{ chosen }}
          </option>
          <option v-for="n in Object.keys(traditions[kind])">{{ n }}</option>
        </select>
      </label>
      <details v-if="picks.length">
        <summary>Group picks on the PDF</summary>
        <small>
          Choose which spheres and talents belong to this custom tradition. This only changes the PDF.
        </small>
        <label v-for="pick in picks" :key="pick.id" class="check">
          <input v-if="pick.fixed" type="checkbox" checked disabled />
          <input v-else type="checkbox" v-model="a.details[pick.key]" true-value="yes" false-value="" />
          {{ pick.label }}
        </label>
      </details>
      <template v-if="preset">
        <a :href="(traditions[kind] as Record<string, string>)[chosen]" target="_blank" rel="noopener">
          {{ chosen }} reference
        </a>
        <template v-for="label in ['drawback', 'boon', 'equipment', 'spheres'] as const">
          <p v-if="preset[label].length">
            <b>{{ label }}</b>
            · {{ preset[label].join(', ') }}
          </p>
        </template>
      </template>
      <template v-if="kind === 'Magic'">
        <label>
          Casting ability
          <output v-if="unorthodoxCasting(a)" aria-label="Casting ability">
            {{ unorthodoxCasting(a) }} · Unorthodox Casting (Overview)
          </output>
          <select
            v-else
            aria-label="Casting ability"
            :value="castingAbility(a)"
            @change="a.details['Casting ability'] = ($event.target as HTMLSelectElement).value"
          >
            <option v-if="castingOptions(a).length !== 1" value="">Choose…</option>
            <option v-for="key in castingOptions(a)">{{ key }}</option>
          </select>
        </label>
        <p aria-live="polite">
          Drawback balance: {{ rules.boon }} for boons · {{ rules.spell }} for spell points · +{{
            drawbackPoints(a)
          }}
          spell points
        </p>
        <small>
          Each boon uses two general drawbacks. Choose sphere-specific drawbacks on the sphere itself.
        </small>
        <CurseFields :a="a" />
        <div v-for="key in kinds" :key="key">
          <h3>{{ key === 'Drawback' ? 'General drawbacks' : 'Boons' }}</h3>
          <div v-for="f in selected(key)" :key="f.id">
            <div class="line wrap">
              <a
                v-if="Object.hasOwn(traditions[key], f.name)"
                :href="(traditions[key] as Record<string, string>)[f.name]"
                target="_blank"
                rel="noopener"
              >
                {{ f.name }}
              </a>
              <span v-else>{{ f.name }}</span>
              <button :aria-label="'Remove ' + f.name" @click="remove(a, 'features', f.id)">
                Remove
              </button>
            </div>
            <CastingFields :a="a" :feature="f" :rules="rules" />
          </div>
          <div class="fields">
            <input
              type="search"
              :aria-label="'Search ' + key.toLowerCase() + 's'"
              :placeholder="'Search ' + key.toLowerCase() + 's'"
              v-model="search[key]"
              @keydown.enter.prevent="options(key).length === 1 && option(options(key)[0], key)"
            />
            <select
              :aria-label="key"
              value=""
              @change="
                option(($event.target as HTMLSelectElement).value, key)
                ;($event.target as HTMLSelectElement).value = ''
              "
            >
              <option disabled value="">
                {{ options(key).length ? 'Add ' + key.toLowerCase() + '…' : 'No matches' }}
              </option>
              <option v-for="n in options(key)" :key="n">{{ n }}</option>
            </select>
          </div>
          <template v-if="search[key].trim()">
            <small
              v-for="n in matches(key)
                .filter((n) => excluded(key, n))
                .slice(0, 6)"
              :key="n"
            >
              {{ n }}: {{ excluded(key, n) }}.
            </small>
            <div v-for="n in options(key).slice(0, 6)" :key="n" class="line wrap">
              <button @click="option(n, key)">Add {{ n }}</button>
              <a :href="(traditions[key] as Record<string, string>)[n]" target="_blank" rel="noopener">
                Rules
              </a>
            </div>
          </template>
        </div>
      </template>
    </template>
  </Panel>
</template>
