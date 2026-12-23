<script setup lang="ts">
import { computed } from 'vue'
import type { Actor } from './model.ts'
import { scaledPowers } from './classPowers.ts'
const props = defineProps<{ a: Actor; print?: boolean }>()
const powers = computed(() => scaledPowers(props.a))
</script>
<template>
  <div v-if="powers.length">
    <h3>Class abilities in play</h3>
    <div v-for="p in powers" :key="p.id">
      <b>{{ p.name }} {{ p.choice }} {{ p.dice ? p.dice + 'd' + (p.die ?? 6) : '' }}</b>
      <a v-if="p.url" :href="p.url" target="_blank" rel="noopener">Rules</a>
      · {{ p.source }} · effective level {{ p.level }}
      <small>{{ p.scope }} {{ p.dc ? ' · DC ' + p.dc : '' }}</small>
      <div v-if="p.pool && p.uses !== undefined" class="line wrap">
        {{ a.nums[p.pool] ?? p.uses }} / {{ p.uses }}
        <button
          v-if="!print"
          :disabled="(a.nums[p.pool] ?? p.uses) < (p.cost ?? 1)"
          @click="a.nums[p.pool] = (a.nums[p.pool] ?? p.uses) - (p.cost ?? 1)"
        >
          Spend {{ p.cost ?? 1 }}
        </button>
      </div>
    </div>
  </div>
</template>
