<script setup lang="ts">
import { computed, ref } from 'vue'
import { type Actor, add, abilities, level, remove } from './model.ts'
import { knownSpheres } from './play.ts'
import traditions from './traditions.json'
import spheres from './spheresData.json'
import { tradition, eligible, castingAbility, castingOptions } from './progression.ts'
import Panel from './Panel.vue'
import { BookOpen } from 'lucide-vue-next'
const props = defineProps<{ a: Actor; kind: 'Magic' | 'Combat' | 'Skill' }>()
const title = { Magic: 'Casting tradition', Combat: 'Martial tradition', Skill: 'Trade tradition' }[
  props.kind
]
const chosen = computed(() => props.a.details[title] || '')
const available = computed(() => eligible(props.a, props.kind))
const preset = computed(() => tradition(props.a, props.kind))
const options = computed(() =>
  Object.entries(spheres).filter(
    ([name, s]) => s.kind === props.kind && !knownSpheres(props.a).includes(name),
  ),
)
const free = ref(false)
function select(e: Event) {
  const a = props.a
  a.details[title] = (e.target as HTMLSelectElement).value
  const ab = preset.value?.ability[0]?.slice(0, 3).toUpperCase()
  if (props.kind === 'Magic' && ab && abilities.includes(ab) && castingOptions(a).includes(ab))
    a.details['Casting ability'] = ab
}
function learn(e: Event) {
  const el = e.target as HTMLSelectElement,
    name = el.value,
    entry = spheres[name as keyof typeof spheres]
  if (!entry) return
  const grant = available.value && free.value && chosen.value
  const seed = {
    name,
    wiki: entry.url,
    origin: grant ? ('Tradition' as const) : props.kind,
    grantSource: grant || undefined,
    grantTradition: grant
      ? (title as 'Casting tradition' | 'Martial tradition' | 'Trade tradition')
      : undefined,
  }
  const existing = props.a.spheres.find((s) => s.name === name)
  if (existing) Object.assign(existing, seed)
  else add(props.a, 'spheres', seed)
  el.value = ''
}
function option(e: Event, key: 'Drawback' | 'Sphere drawback' | 'Boon') {
  const el = e.target as HTMLSelectElement,
    name = el.value
  add(props.a, 'features', {
    name,
    level: level(props.a),
    category: key === 'Boon' ? 'Boon' : 'Drawback',
    source: key === 'Drawback' ? 'General drawback' : key,
    wiki: (traditions[key] as Record<string, string>)[name],
  })
  el.value = ''
}
const kinds = ['Drawback', 'Sphere drawback', 'Boon'] as const
</script>
<template>
  <Panel :title="available ? title : kind + ' spheres'" :icon="BookOpen">
    <template v-if="available">
      <label>
        {{ title }}
        <select :aria-label="title" :value="chosen" @change="select">
          <option value="">None</option>
          <option>Custom</option>
          <option v-if="chosen && !Object.hasOwn(traditions[kind], chosen) && chosen !== 'Custom'">
            {{ chosen }}
          </option>
          <option v-for="n in Object.keys(traditions[kind])">{{ n }}</option>
        </select>
      </label>
      <template v-if="preset">
        <a :href="(traditions[kind] as Record<string, string>)[chosen]" target="_blank" rel="noopener">
          {{ chosen }} reference
        </a>
        <p v-for="label in ['drawback', 'boon', 'trade', 'skills', 'equipment', 'spheres'] as const">
          <template v-if="preset[label].length">
            <b>{{ label }}</b>
            · {{ preset[label].join(', ') }}
          </template>
        </p>
      </template>
      <template v-if="kind === 'Magic'">
        <label>
          Casting ability
          <select
            aria-label="Casting ability"
            :value="castingAbility(a)"
            @change="a.details['Casting ability'] = ($event.target as HTMLSelectElement).value"
          >
            <option v-if="castingOptions(a).length !== 1" value="">Choose…</option>
            <option v-for="key in castingOptions(a)">{{ key }}</option>
          </select>
        </label>
        <label v-for="key in kinds">
          {{ key }}
          <select :aria-label="key" value="" @change="option($event, key)">
            <option disabled value="">Add {{ key.toLowerCase() }}…</option>
            <option v-for="n in Object.keys(traditions[key])">{{ n }}</option>
          </select>
        </label>
        <div
          v-for="f in a.features.filter((f) => !f.archived && ['Boon', 'Drawback'].includes(f.category))"
          class="line wrap"
        >
          {{ f.name }}
          <button @click="remove(a, 'features', f.id)">Remove</button>
        </div>
      </template>
      <label class="check">
        <input type="checkbox" v-model="free" :disabled="!chosen" />
        Granted by tradition (no talent cost)
      </label>
    </template>
    <label>
      {{ kind }} sphere
      <select value="" :aria-label="kind + ' sphere'" @change="learn">
        <option value="" disabled>Choose a sphere…</option>
        <option v-for="[name] in options">{{ name }}</option>
      </select>
    </label>
  </Panel>
</template>
