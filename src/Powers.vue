<script setup lang="ts">
import { inject } from 'vue'
const navigate = inject<(tab: string, target: string) => void>('navigate')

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
      <small>
        {{ p.scope }} {{ p.modifier !== undefined ? ' · modifier ' + p.modifier : '' }}
        {{ p.dc ? ' · DC ' + p.dc : '' }}
      </small>
      <template v-if="!print">
        <button
          class="plain"
          @click="a.details['Pin ' + p.id] = a.details['Pin ' + p.id] === 'yes' ? '' : 'yes'"
        >
          {{ a.details['Pin ' + p.id] === 'yes' ? 'Unpin' : 'Pin to Combat' }}
        </button>
        <button
          class="plain"
          v-if="['Animal Companion', 'Mount', 'Familiar'].includes(p.name)"
          @click="navigate?.('Companions', 'roster')"
        >
          Companions
        </button>
        <button
          class="plain"
          v-if="p.source === 'Hedgewitch' && p.id.includes('Secret')"
          @click="navigate?.('Advancement', 'hedge-' + p.id.slice(p.id.indexOf('/') + 1))"
        >
          Edit choice
        </button>
        <div v-if="a.details['Pin ' + p.id] === 'yes'" class="fields">
          <label v-for="key in ['Action', 'Range', 'Duration']">
            {{ key }}
            <input v-model="a.details[p.id + ' ' + key]" />
          </label>
        </div>
      </template>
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
