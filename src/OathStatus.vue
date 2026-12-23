<script setup lang="ts">
import { ExternalLink } from 'lucide-vue-next'
import { computed } from 'vue'
import type { Actor } from './model.ts'
import { oathSummary } from './strain.ts'
const props = defineProps<{ a: Actor; expanded?: boolean; print?: boolean }>()
const oath = computed(() => oathSummary(props.a))
const severance = computed(() =>
  oath.value && 'severance' in oath.value ? oath.value.severance : undefined,
)
const strain = computed(() => (oath.value && 'strain' in oath.value ? oath.value.strain : undefined))
</script>
<template>
  <details
    v-if="oath"
    :class="{ 'oath-status': !print }"
    :open="print || expanded"
    :key="String(expanded)"
  >
    <summary>
      {{ oath.name }} · {{ oath.points }} {{ oath.points === 1 ? 'point' : 'points' }}
      <template v-if="severance">· {{ severance.name }} (permanent)</template>
      <b v-if="strain?.insanity" class="danger">· Insanity</b>
    </summary>
    <template v-if="severance">
      <a
        :href="'https://spheresofpower.wikidot.com/strain#toc' + severance.toc"
        target="_blank"
        rel="noopener"
      >
        {{ severance.name }}
        <ExternalLink aria-hidden="true" />
      </a>
      {{ severance.effect }} {{ severance.notes }}
      <div v-if="print && strain">
        Strain {{ strain.damage }} / {{ strain.score }} · {{ a.strain.abilities?.join(' + ') }} · Edge
        {{ strain.edge }} · Threshold {{ strain.threshold }}
      </div>
      <div v-if="print">{{ a.strain.notes }}</div>
    </template>
    <template v-else>{{ oath.summary }} {{ oath.detail }}</template>
  </details>
</template>
<style scoped>
.oath-status {
  padding: 0.4rem 0.8rem;
  background: var(--card);
  border: 1px solid var(--line);
  border-left: 4px solid var(--gold);
  margin-bottom: 0.7rem;
  overflow-wrap: anywhere;
}
</style>
