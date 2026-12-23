<script setup lang="ts">
import { computed } from 'vue'
import type { Actor } from './model.ts'
import { hedge, hedgeClass, hedgeLink } from './hedge.ts'
import Panel from './Panel.vue'
import { BookOpen } from 'lucide-vue-next'
const props = defineProps<{ a: Actor }>()
const h = computed(() => hedge(props.a, true))
function set(k: string, value: string) {
  const c = hedgeClass(props.a)
  if (c) c.choices = { ...c.choices, [k]: value }
  else props.a.details[k] = value
}
function pick(k: string, value: string) {
  set(k, value)
  set(k + ' choice', '')
  set(k + ' verified', '')
}
</script>
<template>
  <Panel v-if="h.level || h.initiate" title="Hedgewitch secrets" :icon="BookOpen">
    <p>
      {{ h.full.join(' · ') || 'Choose paths in Overview.' }}
      {{ h.sp ? ' · +' + h.sp + ' spell points' : '' }}
    </p>
    <p v-if="h.initiate">
      Dreamwalking Initiate grants Acolyte Dreaming. Its Extra Secret choices are limited to additional
      instances.
    </p>
    <article
      v-for="s in [...h.settings, ...h.slots]"
      :id="'hedge-' + s.key"
      :key="s.key"
      class="classCard"
    >
      <label v-if="s.options.length">
        {{ s.key.startsWith('Extra Secret') ? 'Extra Secret' : s.key }}
        <select
          :aria-label="s.key"
          :value="s.name"
          @change="pick(s.key, ($event.target as HTMLSelectElement).value)"
        >
          <option value="">Choose a secret…</option>
          <option v-if="s.name && !s.options.includes(s.name)" disabled :value="s.name">
            {{ s.name }} · inactive
          </option>
          <option v-for="n in s.options">{{ n }}</option>
        </select>
      </label>
      <label v-if="s.label">
        {{ s.label }}
        <select
          v-if="s.choices.length"
          :value="s.choice"
          :aria-label="s.key + ' choice'"
          @change="
            set(s.key + (s.options.length ? ' choice' : ''), ($event.target as HTMLSelectElement).value)
          "
        >
          <option value="">Choose…</option>
          <option v-if="s.choice && !s.choices.includes(s.choice)" disabled :value="s.choice">
            {{ s.choice }} · inactive
          </option>
          <option v-for="n in s.choices">{{ n }}</option>
        </select>
        <input
          v-else
          :aria-label="s.key + ' choice'"
          :value="s.choice"
          @input="set(s.key + ' choice', ($event.target as HTMLInputElement).value)"
        />
      </label>
      <label v-if="s.review && s.choice" class="line">
        <input
          type="checkbox"
          :checked="s.active"
          @change="set(s.key + ' verified', ($event.target as HTMLInputElement).checked ? s.choice : '')"
        />
        I checked this choice and its prerequisites
      </label>
      <small>
        <a :href="hedgeLink(s.anchor)" target="_blank" rel="noopener">{{ s.path || 'Secret' }} rules</a>
        <a v-if="s.url !== hedgeLink(s.anchor)" :href="s.url" target="_blank" rel="noopener">
          · Choice rules
        </a>
        <span v-if="s.name && !s.active" class="danger">· Pending or inactive</span>
      </small>
    </article>
  </Panel>
</template>
