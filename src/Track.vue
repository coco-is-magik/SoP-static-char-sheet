<script setup lang="ts">
import Num from './Num.vue'
const value = defineModel<number>({ required: true })
defineProps<{ label: string }>()
</script>
<template>
  <span class="step">
    <button :aria-label="'Decrease ' + label" @click="value--">−</button>
    <Num :label="label" v-model="value" />
    <button :aria-label="'Increase ' + label" @click="value++">+</button>
  </span>
</template>
