<script setup lang="ts">
import { computed } from 'vue'
import type { Actor } from './model.ts'
import { hands } from './hands.ts'
const props = defineProps<{ a: Actor }>()
const klars = computed(() => props.a.items.filter((item) => item.stats.Blade === 'Klar'))
const status = computed(() => hands(props.a))
function set(id: string, e: Event) {
  const i = props.a.items.find((i) => i.id === id)
  if (i) i.stats.Grip = (e.target as HTMLSelectElement).value
}
</script>
<template>
  <div class="line wrap">
    <b>{{ status.free }} of {{ status.total }} hands free</b>
    <label>
      Available hands
      <input
        type="number"
        min="0"
        step="1"
        aria-label="Available hands"
        :value="a.nums.Hands ?? 2"
        @change="
          a.nums.Hands = Math.max(0, Math.trunc(($event.target as HTMLInputElement).valueAsNumber || 0))
        "
      />
    </label>
  </div>
  <p v-if="status.over" role="alert">
    Need {{ status.over }} more hand(s). Change grip or unequip an item.
  </p>
  <div v-for="i in status.held" :key="i.id" class="line wrap">
    <label>
      {{ i.name }} · {{ i.used }}H
      <select :aria-label="i.name + ' grip'" :value="i.selected" @change="set(i.id, $event)">
        <option value="">Auto ({{ i.natural }}H)</option>
        <option v-for="n in i.choices" :value="n">{{ n }}H</option>
      </select>
    </label>
    <template v-for="item in klars.filter((item) => item.id === i.id)">
      <label class="check">
        <input
          type="checkbox"
          v-model="item.stats['Shield suspended']"
          true-value="yes"
          false-value=""
        />
        Klar attack · suspend shield bonus until next action
      </label>
    </template>
    <small v-if="i.coat">1H assumes proficiency and attachment to the chain coat.</small>
  </div>
</template>
