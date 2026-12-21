<script setup lang="ts">
import { type Actor, type Stat, partKey, parts, calc, fixed, component, stat } from './model.ts'
import Num from './Num.vue'
defineProps<{ a: Actor; k: Stat }>()
</script>
<template>
  <div class="statEditor">
    <h3>
      {{ k }}
      <b>{{ stat(a, k) }}</b>
    </h3>
    <div class="fields small">
      <label v-for="p in parts[k]" :key="p">
        {{ p === '10' || p === '11' ? 'Base' : p }}
        <output v-if="fixed(p)">{{ component(a, k, p) }}</output>
        <Num v-else v-model="a.nums[partKey(k, p)]" :label="k + ' ' + p" placeholder="0" />
      </label>
      <label>
        Calculated
        <output>{{ calc(a, k) }}</output>
      </label>
      <label>
        Override
        <Num v-model="a.overrides[k]" :label="k + ' override'" override placeholder="Auto" />
      </label>
    </div>
  </div>
</template>
