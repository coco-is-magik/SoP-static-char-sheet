<script setup lang="ts">
import { ref } from 'vue'
import Num from './Num.vue'
const value = defineModel<number>({ required: true })
defineProps<{ maximum: number }>()
const amount = ref(1)
</script>
<template>
  <div class="line wrap">
    <button @click="value -= amount">Subtract</button>
    <Num :min="0" label="Amount" v-model="amount" />
    <button @click="value += amount">Add</button>
    <button @click="value = maximum">Restore</button>
  </div>
</template>
