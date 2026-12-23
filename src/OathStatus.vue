<script setup lang="ts">
import { computed } from 'vue'
import type { Actor } from './model.ts'
import { oathSummary } from './strain.ts'
import StrainTracker from './StrainTracker.vue'
const props = defineProps<{ a: Actor; tracker?: boolean; print?: boolean }>()
const oath = computed(() => oathSummary(props.a))
const severance = computed(() =>
  oath.value && 'severance' in oath.value ? oath.value.severance : undefined,
)
const strain = computed(() => (oath.value && 'strain' in oath.value ? oath.value.strain : undefined))
</script>
<template>
  <section v-if="oath" :class="{ 'oath-status': !print }">
    <b>{{ oath.name }} · {{ oath.points }} {{ oath.points === 1 ? 'point' : 'points' }}</b>
    <template v-if="severance">
      ·
      <a
        :href="'https://spheresofpower.wikidot.com/strain#toc' + severance.toc"
        target="_blank"
        rel="noopener"
      >
        {{ severance.name }}
      </a>
      (permanent)
      <div>{{ severance.effect }} {{ severance.notes }}</div>
      <StrainTracker v-if="tracker" :a="a" />
      <div v-else-if="strain">
        Strain {{ strain.damage }} / {{ strain.score }} · {{ a.strain.abilities?.join(' + ') }} · Edge
        {{ strain.edge }} · Threshold {{ strain.threshold }}
        <b v-if="strain.insanity" class="danger">· Insanity</b>
      </div>
      <div v-if="print">{{ a.strain.notes }}</div>
    </template>
    <template v-else>· {{ oath.summary }} {{ oath.detail }}</template>
  </section>
</template>
<style scoped>
.oath-status {
  padding: 0.7rem 1rem;
  background: var(--card);
  border: 1px solid var(--line);
  border-left: 4px solid var(--gold);
  margin-bottom: 1rem;
  overflow-wrap: anywhere;
}
</style>
