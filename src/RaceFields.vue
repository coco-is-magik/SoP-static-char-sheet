<script setup lang="ts">
import { computed } from 'vue'
import { type Actor, customRace, add } from './model.ts'
import { raceGroups, sizes, racialChoices, preset, type Race } from './presets.ts'
const props = defineProps<{ a: Actor }>()
const race = computed(() => props.a.ancestry?.name ?? (customRace(props.a) ? 'Custom' : ''))
const choices = computed(() => racialChoices(race.value))
const flexible = computed(() =>
  props.a.ancestry?.modifiers.find(
    (m) => choices.value.includes(m.target) && m.type === 'Racial' && m.value === 2,
  ),
)
function selectRace(event: Event) {
  const name = (event.target as HTMLSelectElement).value as Race | 'Custom' | ''
  const a = props.a
  if (!name || name === 'Custom') {
    delete a.ancestry
    if (name) a.details.Race = ''
    else {
      delete a.details.Race
      for (const s of a.scores) s.racial = 0
    }
    return
  }
  a.ancestry = preset(name, 'STR')
  if (name === 'Kobold') {
    for (const [skill, ability] of [
      ['Craft (traps)', 'INT'],
      ['Profession (miner)', 'WIS'],
    ] as const)
      if (!a.skills.some((s) => s.name.trim().toLowerCase() === skill.toLowerCase()))
        add(a, 'skills', { name: skill, ability })
  }
  a.details.Race = name
}
</script>
<template>
  <label>
    Race
    <select aria-label="Race" :value="race" @change="selectRace">
      <option value="">Not set</option>
      <option value="Custom">Custom</option>
      <optgroup v-for="(names, group) in raceGroups" :label="group" :key="group">
        <option v-for="r in names" :key="r" :value="r">{{ r }}</option>
      </optgroup>
    </select>
  </label>
  <label v-if="race === 'Custom'">
    Custom race
    <input v-model="a.details.Race" />
  </label>
  <label v-if="race === 'Custom' || race === 'Created'">
    Initial size
    <select aria-label="Initial size" v-if="a.ancestry" v-model="a.ancestry.size">
      <option>Small</option>
      <option>Medium</option>
    </select>
    <select
      aria-label="Initial size"
      v-else
      :value="a.details['Custom size'] || a.details.Size || 'Medium'"
      @change="a.details['Custom size'] = ($event.target as HTMLSelectElement).value"
    >
      <option v-for="size in sizes">{{ size }}</option>
    </select>
  </label>
  <label v-if="flexible">
    Bonus ability
    <select aria-label="Bonus ability" v-model="flexible.target">
      <option v-for="v in choices" :key="v">{{ v }}</option>
    </select>
  </label>
</template>
