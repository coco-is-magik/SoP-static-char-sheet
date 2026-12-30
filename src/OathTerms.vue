<script setup lang="ts">
import { computed } from 'vue'
import { type Actor, level } from './model.ts'
import { forbidden, castingFocus, losses, severances } from './oaths.ts'
import { blockageOptions } from './castingChoices.ts'
const props = defineProps<{ a: Actor; c: Record<string, string>; sworn?: boolean }>()
const emit = defineEmits<{ change: [key: string, value: string] }>()
const oath = computed(() => castingFocus(props.c))
const selected = computed(() => severances.get(props.c.Severance))
const commitments = new Map([
  ['Oath of Devotion', 'Chosen person'],
  ['Oath of Honor', 'Code of honor'],
  ['Oath of Loyalty', 'Patron and tenets'],
  ['Oath of Offerings', 'Beneficiary'],
  ['Oath of Ritual', 'Daily ritual'],
  ['Oath of Wardenship', 'Ward'],
])
function set(key: string, event: Event) {
  const el = event.target as HTMLInputElement
  emit('change', key, el.type === 'checkbox' ? (el.checked ? 'yes' : '') : el.value)
}
</script>
<template>
  <template v-if="oath">
    <label v-if="commitments.has(oath.name)">
      {{ commitments.get(oath.name) }}
      <input :value="c.Commitment" @input="set('Commitment', $event)" />
    </label>
    <template v-if="oath.name === 'Oath of Ritual'">
      <label>
        Daily sacrifice
        <select :value="oath.drawbackCredits" @change="set('Tier', $event)">
          <option value="1">5 gp per level or HP · 1 {{ sworn ? 'point' : 'credit' }}</option>
          <option value="2">25 gp per level · 2 {{ sworn ? 'points' : 'credits' }}</option>
          <option value="3">100 gp per level · 3 {{ sworn ? 'points' : 'credits' }}</option>
        </select>
      </label>
      <label class="check" v-if="oath.drawbackCredits === 1">
        <input type="checkbox" :checked="c.Sacrifice === 'yes'" @change="set('Sacrifice', $event)" />
        Paid with HP for 24 hours (−{{ level(a) }} maximum HP)
      </label>
    </template>
    <label v-if="oath.name === 'Oath against Artifice'">
      {{ sworn ? 'Oath points' : 'Drawback credits' }}
      <select :value="oath.drawbackCredits" @change="set('Tier', $event)">
        <option value="1">1</option>
        <option value="2">2 · Advanced technology common</option>
        <option value="3">3 · Advanced technology common</option>
      </select>
    </label>
    <template v-if="oath.name === forbidden">
      <label>
        Permanent severance
        <select
          aria-label="Permanent severance"
          :value="c.Severance || ''"
          @change="set('Severance', $event)"
        >
          <option value="">Choose a severance…</option>
          <optgroup
            v-for="tier in ['Lesser', 'Greater']"
            :label="tier + (tier === 'Lesser' ? ' · 2' : ' · 4') + (sworn ? ' points' : ' credits')"
          >
            <option v-for="[name] in [...severances].filter(([, s]) => s.tier === tier)">
              {{ name }}
            </option>
          </optgroup>
        </select>
      </label>
      <template v-if="selected">
        <label v-if="c.Severance === 'Severed Senses'">
          Lost function
          <select :value="c.Loss || ''" @change="set('Loss', $event)">
            <option value="">GM chooses…</option>
            <option v-for="item in losses">{{ item }}</option>
          </select>
        </label>
        <label v-if="c.Severance === 'Casting Blockage'">
          Imposed drawback
          <select :value="c.Detail || ''" @change="set('Detail', $event)">
            <option value="">GM chooses…</option>
            <option v-for="item in blockageOptions">{{ item }}</option>
          </select>
        </label>
        <label v-else-if="selected.detail">
          {{ selected.detail }}
          <input :value="c.Detail" @input="set('Detail', $event)" />
        </label>
        <label v-if="c.Severance === 'Perpetual Discomfort'" class="check">
          <input
            type="checkbox"
            :checked="c.HeavyClothing === 'yes'"
            @change="set('HeavyClothing', $event)"
          />
          Wearing heavy clothing
        </label>
        <label v-if="c.Severance === 'Extreme Measures'" class="check">
          <input type="checkbox" :checked="c.Suppressed === 'yes'" @change="set('Suppressed', $event)" />
          Successful save · suppressed for 24 hours
        </label>
        <label v-if="c.Severance === 'Night Terrors'" class="check">
          <input type="checkbox" :checked="c.Fatigued === 'yes'" @change="set('Fatigued', $event)" />
          Failed nightly save · fatigued
        </label>
        <label v-if="['Phobia', 'Isolation Terror'].includes(c.Severance)">
          Current fear
          <select :value="c.Fear || ''" @change="set('Fear', $event)">
            <option value="">None</option>
            <option>Shaken</option>
            <option>Scared</option>
            <option>Frightened</option>
          </select>
        </label>
        <label v-if="c.Severance === 'Defeatism'">
          Active penalties
          <input
            type="number"
            min="0"
            step="1"
            :value="c.Stacks || '0'"
            @change="set('Stacks', $event)"
          />
        </label>
      </template>
    </template>
  </template>
</template>
