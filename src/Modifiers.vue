<script setup lang="ts">
import { targets, types, physicalTargets, type Adjustment } from './effects.ts'
import type { Actor } from './model.ts'
defineProps<{ a: Actor; list: Adjustment[]; effect?: boolean; constant?: boolean }>()
function resetValue(m: Adjustment) {
  if (m.target === 'Item weight') {
    m.itemId = ''
    m.type = 'Untyped'
    m.value = 0.5
  } else {
    delete m.itemId
    m.value = m.target === 'Capacity' ? 2 : 1
  }
}
</script>
<template>
  <div v-for="(m, i) in list" class="fields" :key="i">
    <label>
      Applies to
      <select aria-label="Applies to" v-model="m.target" @change="resetValue(m)">
        <option
          v-for="t in targets.filter(
            (t) =>
              t !== 'Armored' &&
              (effect || ((constant || !physicalTargets.includes(t)) && t !== 'Temporary HP')),
          )"
        >
          {{ t }}
        </option>
        <option v-if="effect">Item weight</option>
        <option
          v-if="!effect && !constant && physicalTargets.includes(m.target)"
          disabled
          :value="m.target"
        >
          {{ m.target }} (inactive — effects only)
        </option>
        <option
          v-if="m.target.startsWith('Skill: ') && !a.skills.some((s) => 'Skill: ' + s.name === m.target)"
        >
          {{ m.target }}
        </option>
        <option v-for="s in a.skills.filter((s) => s.name.trim())">Skill: {{ s.name }}</option>
      </select>
    </label>
    <label v-if="m.target === 'Item weight'">
      Inventory item
      <select aria-label="Inventory item" v-model="m.itemId">
        <option value="">
          {{ a.items.length ? 'Choose an item…' : 'Add an item in Inventory first' }}
        </option>
        <option v-for="(item, index) in a.items" :key="item.id" :value="item.id">
          {{ index + 1 }}. {{ item.name || 'Unnamed item' }} × {{ item.qty }}
        </option>
      </select>
    </label>
    <label v-else-if="m.target !== 'Body'">
      Bonus type
      <select v-model="m.type">
        <option v-for="t in types">{{ t }}</option>
      </select>
    </label>
    <label v-if="m.target === 'Body'">
      Body form
      <select v-model="m.value">
        <option :value="1">Quadruped</option>
        <option :value="-1">Biped</option>
      </select>
    </label>
    <label v-else>
      {{
        ['Capacity', 'Item weight'].includes(m.target)
          ? 'Multiply by'
          : m.target === 'Size'
            ? 'Size steps'
            : 'Adjustment'
      }}
      <input
        type="number"
        :step="m.target === 'Size' ? 1 : 'any'"
        :min="m.target === 'Capacity' ? 0.0001 : m.target === 'Item weight' ? 0 : undefined"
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
