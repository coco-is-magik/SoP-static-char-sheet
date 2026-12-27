<script setup lang="ts">
import type { Actor } from './model.ts'
import type { TradeChoice } from './trade.ts'
import TrainingFields from './TrainingFields.vue'
defineProps<{
  a: Actor
  name: string
  fields: TradeChoice[]
  talents: { sphere: string; name: string }[]
}>()
defineEmits<{ learn: [name: string, event: Event] }>()
</script>
<template>
  <TrainingFields
    v-if="fields.length"
    :a="a"
    :report="{ choices: fields, training: [], links: [], adjustments: [] }"
  />
  <label>
    Choose talent
    <select :aria-label="name + ' talent'" value="" @change="$emit('learn', name, $event)">
      <option value="" disabled>Choose…</option>
      <option v-for="t in talents.filter((t) => t.sphere === name)" :key="t.name">{{ t.name }}</option>
    </select>
  </label>
</template>
