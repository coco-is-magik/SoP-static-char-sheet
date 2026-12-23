<script setup lang="ts">
import { type Actor, type Stat, parts, calc, component, stat } from './model.ts'
import Num from './Num.vue'
import { contributions, describe } from './effects.ts'
defineProps<{ a: Actor; k: Stat }>()
</script>
<template>
  <div class="statEditor">
    <h3>
      {{ k }}
      <b>{{ stat(a, k) }}</b>
    </h3>
    <div class="line wrap">
      <small>
        {{
          parts[k]
            .filter((p) => component(a, k, p))
            .map((p) => (['10', '11'].includes(p) ? p : p + ' ' + component(a, k, p)))
            .join(' · ')
        }}
        · Calculated {{ calc(a, k) }}
      </small>
      <label>
        Override
        <Num v-model="a.overrides[k]" :label="k + ' override'" override placeholder="Auto" />
      </label>
    </div>
    <small v-for="m in contributions(a).filter((m) => m.target === k)">
      {{ m.source }} · {{ describe(m) }} {{ m.suppressed ? '(suppressed)' : '' }}
    </small>
  </div>
</template>
