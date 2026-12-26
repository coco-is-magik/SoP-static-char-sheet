<script setup lang="ts">
import { computed } from 'vue'
import type { Actor } from './model.ts'
import { defensiveReport } from './defenses.ts'
const props = defineProps<{ a: Actor }>()
const report = computed(() => defensiveReport(props.a))
</script>
<template>
  <details v-if="report">
    <summary>Defensive talents · {{ report.talents.length }}</summary>
    <small v-for="note in report.notes" :key="note">{{ note }}</small>
    <template v-if="report.scaling.force.length">
      <label class="check">
        <input
          type="checkbox"
          v-model="a.details['Force Redirection Technique']"
          true-value="STR"
          false-value=""
        />
        Use STR for AC
      </label>
      <small>
        Toggle once at the start of your turn as a free action. Stays on until you turn it off.
      </small>
      <label v-if="report.scaling.force.length > 1">
        Force Redirection scaling
        <select
          aria-label="Force Redirection scaling"
          :value="report.scaling.forceBasis"
          @change="a.details['Force Redirection scaling'] = ($event.target as HTMLSelectElement).value"
        >
          <option v-for="c in report.scaling.force" :value="c.name">{{ c.name }} · {{ c.value }}</option>
        </select>
      </label>
    </template>
    <template v-if="report.scaling.unarmored.length">
      <label v-if="report.scaling.unarmored.length > 1">
        Unarmored Training scaling
        <select
          aria-label="Unarmored Training scaling"
          :value="report.scaling.trainingBasis"
          @change="a.details['Unarmored Training scaling'] = ($event.target as HTMLSelectElement).value"
        >
          <option v-for="c in report.scaling.unarmored" :value="c.name">
            {{ c.name }} · {{ c.value }}
          </option>
        </select>
      </label>
      <label class="check">
        <input
          type="checkbox"
          v-model="a.details['Suspend Unarmored Training']"
          true-value="yes"
          false-value=""
        />
        Suspend Unarmored Training
      </label>
      <small>
        Use while helpless, immobilized, in a disallowed form or using a monk-style AC bonus.
      </small>
    </template>
    <template v-if="report.talents.includes('Balanced Defense')">
      <label class="check">
        <input
          type="checkbox"
          v-model="a.details['Suspend Balanced Defense']"
          true-value="yes"
          false-value=""
        />
        Suspend Balanced Defense
      </label>
      <small>
        After an off-hand attack, multiple natural attacks, flurry or spell combat, restore at the start
        of your next turn.
      </small>
    </template>
  </details>
</template>
