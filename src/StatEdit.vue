<script setup lang="ts">
import { saveBreakdown } from './classPowers.ts'
import { partLabel } from './defenses.ts'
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
    <template v-if="['Fortitude', 'Reflex', 'Will'].includes(k)">
      <small v-for="s in saveBreakdown(a).filter((s) => s.name === k)">
        Base by class · {{ s.classes.map((c) => c.name + ' ' + c.base).join(' + ') || 'Manual' }}
        <span v-if="s.legacyBase">
          · Stored manual base {{ s.legacyBase }} excluded. Check class rows.
        </span>
      </small>
    </template>
    <div class="line wrap">
      <small>
        {{
          parts[k]
            .filter((p) => component(a, k, p))
            .map((p) => (['10', '11'].includes(p) ? p : partLabel(a, k, p) + ' ' + component(a, k, p)))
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
