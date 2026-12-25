<script setup lang="ts">
import { crimsonThrone } from './adventurePath.ts'
import { SlidersHorizontal } from 'lucide-vue-next'
import { type Sheet, add } from './model.ts'
import { options, type Rule } from './rules.ts'
import Panel from './Panel.vue'
const props = defineProps<{ sheet: Sheet }>()
function selectPath(event: Event) {
  if ((event.target as HTMLSelectElement).value === crimsonThrone)
    props.sheet.optionalRules.adventurePath = crimsonThrone
  else delete props.sheet.optionalRules.adventurePath
}
function toggle(key: Rule, e: Event) {
  const { sheet } = props
  if (!(e.target as HTMLInputElement).checked) {
    delete sheet.optionalRules[key]
    return
  }
  sheet.optionalRules[key] = true
  const names =
    key === 'backgroundSkills' ? ['Artistry', 'Lore'] : key === 'jobSkillPoint' ? ['Artistry'] : []
  for (const a of [sheet.hero, ...sheet.companions])
    for (const name of names)
      if (!a.skills.some((s) => s.name.trim().toLowerCase() === name.toLowerCase()))
        add(a, 'skills', { name, ability: 'INT' })
}
</script>
<template>
  <Panel title="Optional Rules" :icon="SlidersHorizontal">
    <label>
      Adventure Path
      <select
        aria-label="Adventure Path"
        :value="sheet.optionalRules.adventurePath ?? ''"
        @change="selectPath"
      >
        <option value="">None</option>
        <option>{{ crimsonThrone }}</option>
      </select>
    </label>
    <p v-if="sheet.optionalRules.adventurePath">
      Find campaign traits in Overview, feats in Abilities and Korvosan equipment in Inventory. Choosing
      None pauses campaign traits and feats. You keep your items and saved choices.
    </p>
    <p v-else>Choose a campaign to add options from its player’s guide.</p>
    <div v-for="([name, description], key) in options" :key="key">
      <label class="check">
        <input type="checkbox" :checked="!!sheet.optionalRules[key]" @change="toggle(key, $event)" />
        {{ name }}
      </label>
      <p>{{ description }}</p>
    </div>
  </Panel>
</template>
