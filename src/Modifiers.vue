<script setup lang="ts">
import { targets, types, type Adjustment } from './effects.ts'
import type { Actor } from './model.ts'
defineProps<{ a: Actor; list: Adjustment[] }>()
</script>
<template>
  <div v-for="(m, i) in list" class="fields" :key="i">
    <label>
      Applies to
      <select v-model="m.target" @change="m.value = m.target === 'Capacity' ? 2 : 1">
        <option v-for="t in targets">{{ t }}</option>
        <option
          v-if="m.target.startsWith('Skill: ') && !a.skills.some((s) => 'Skill: ' + s.name === m.target)"
        >
          {{ m.target }}
        </option>
        <option v-for="s in a.skills.filter((s) => s.name.trim())">Skill: {{ s.name }}</option>
      </select>
    </label>
    <label>
      Bonus type
      <select v-model="m.type">
        <option v-for="t in types">{{ t }}</option>
      </select>
    </label>
    <label>
      {{ m.target === 'Capacity' ? 'Multiply by' : 'Adjustment' }}
      <input
        type="number"
        step="any"
        :min="m.target === 'Capacity' ? 0.0001 : undefined"
        :value="m.value"
        @change="
          (e) => {
            const n = e.target as HTMLInputElement
            if (Number.isFinite(n.valueAsNumber) && n.validity.valid) m.value = n.valueAsNumber
            else n.value = String(m.value)
          }
        "
      />
    </label>
    <button type="button" @click="list.splice(i, 1)">Remove modifier</button>
  </div>
  <button type="button" @click="list.push({ target: 'STR', type: 'Untyped', value: 1 })">
    + Add modifier
  </button>
</template>
