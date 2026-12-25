<script setup lang="ts">
import { computed } from 'vue'
import type { Actor } from './model.ts'
import { background, benefitLabel, benefitSkills } from './adventurePath.ts'
const props = defineProps<{ a: Actor; name: string; choices: Record<string, string> }>()
const emit = defineEmits<{ change: [values: Record<string, string>] }>()
const benefits = computed(() => background(props.name)?.benefits ?? [])
const selected = computed(() => benefits.value.find((b) => b.name === props.choices.Benefit))
const skills = computed(() => benefitSkills(props.a, selected.value))
</script>
<template>
  <div class="fields">
    <label>
      {{ name }} benefit
      <select
        :aria-label="name + ' benefit'"
        :value="selected?.name ?? ''"
        @change="emit('change', { Benefit: ($event.target as HTMLSelectElement).value, Skill: '' })"
      >
        <option value="">Choose a benefit…</option>
        <option v-for="b in benefits" :value="b.name">{{ b.name }} · {{ benefitLabel(b) }}</option>
      </select>
      <small v-if="selected">{{ benefitLabel(selected) }}</small>
    </label>
    <label v-if="selected && skills.length">
      {{ selected.name }} skill
      <select
        :aria-label="selected.name + ' skill'"
        :value="skills.includes(choices.Skill) ? choices.Skill : ''"
        @change="
          emit('change', { Benefit: selected.name, Skill: ($event.target as HTMLSelectElement).value })
        "
      >
        <option value="">Choose a skill…</option>
        <option v-for="s in skills">{{ s }}</option>
      </select>
    </label>
  </div>
</template>
