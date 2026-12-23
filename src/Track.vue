<script setup lang="ts">
import Num from './Num.vue'
const value = defineModel<number>({ required: true })
defineProps<{ label: string; min?: number }>()
</script>
<template>
  <span class="step">
    <button
      :disabled="min !== undefined && value <= min"
      :aria-label="'Decrease ' + label"
      @click="value = Math.max(min ?? -Infinity, value - 1)"
    >
      −
    </button>
    <Num :min="min" :label="label" v-model="value" />
    <button :aria-label="'Increase ' + label" @click="value++">+</button>
  </span>
</template>
