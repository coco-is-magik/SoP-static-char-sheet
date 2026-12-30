<script setup lang="ts">
import { computed, ref } from 'vue'
import type { talentSearch } from './talents.ts'
const props = defineProps<{ candidates: ReturnType<typeof talentSearch> }>()
const emit = defineEmits<{ learn: [sphere: string, name: string] }>()
const query = ref('')
const results = computed(() => {
  const terms = query.value.trim().toLowerCase().split(/\s+/)
  const matches: typeof props.candidates = []
  const review: typeof props.candidates = []
  for (const t of props.candidates) {
    const label = (t.sphere + ' ' + t.name).toLowerCase()
    if (terms.every((word) => label.includes(word))) (t.review ? review : matches).push(t)
  }
  return { matches, review }
})
</script>
<template>
  <label>
    Search talents
    <input
      type="search"
      aria-label="Search talents"
      v-model="query"
      placeholder="Talent or active sphere"
    />
  </label>
  <small>
    Active spheres · {{ results.matches.length }} matches. Review listed prerequisites before learning.
  </small>
  <div v-if="query.trim()">
    <details v-if="results.review.length">
      <summary>Manual review · {{ results.review.length }} matches</summary>
      <p>Check these prerequisites before adding a custom talent.</p>
      <p v-for="t in results.review.slice(0, 20)">
        <a :href="t.url" target="_blank" rel="noopener">{{ t.name }}</a>
        · {{ t.requires }}
      </p>
    </details>
    <p v-if="!results.matches.length && !results.review.length">
      No matching talents. Check your spheres and prerequisites.
    </p>
    <div v-for="t in results.matches.slice(0, 20)" :key="t.url" class="line wrap">
      <button @click="emit('learn', t.sphere, t.name)">Learn {{ t.name }}</button>
      <a :href="t.url" target="_blank" rel="noopener">{{ t.sphere }}</a>
      <small v-if="t.requires">Requires: {{ t.requires }}</small>
    </div>
    <small v-if="results.matches.length > 20">Showing 20. Type more to narrow the list.</small>
  </div>
</template>
