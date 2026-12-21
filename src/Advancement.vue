<script setup lang="ts">
import { computed } from 'vue'
import { type Actor, spent, round } from './model.ts'
import { Milestone, ListChecks, ScrollText } from 'lucide-vue-next'
import Panel from './Panel.vue'
import Rows from './Rows.vue'
import Num from './Num.vue'
import Features from './Features.vue'
const props = defineProps<{ a: Actor }>()
const levels = computed(() =>
  Array.from(new Set([...props.a.features, ...props.a.history].map((x) => x.level))).sort((a, b) =>
    a === '' ? 1 : b === '' ? -1 : b - a,
  ),
)
</script>
<template>
  <div class="columns">
    <div class="stack">
      <Panel title="Selection Budgets" :icon="ListChecks">
        <Rows :a="a" k="budgets" label="budget">
          <template #summary="{ i }">
            <small>{{ spent(a, a.budgets[i].id) }} spent of {{ a.budgets[i].earned }}</small>
          </template>
          <template #after="{ i }">
            <b :class="{ danger: spent(a, a.budgets[i].id) > a.budgets[i].earned }">
              {{ round(a.budgets[i].earned - spent(a, a.budgets[i].id)) }} left
            </b>
          </template>
          <template #default="{ i }">
            <label>
              Earned
              <Num v-model="a.budgets[i].earned" label="Earned" />
            </label>
          </template>
        </Rows>
        <p>Choose a budget on each ability to count its cost. Granted and archived entries are free.</p>
      </Panel>
      <Panel title="Level History" :icon="Milestone">
        <Rows :a="a" k="history" label="level record">
          <template #summary="{ i }">
            <small>
              Level {{ a.history[i].level || '—' }} · {{ a.history[i].hp }} HP ·
              {{ a.history[i].ranks }} ranks
            </small>
          </template>
          <template #default="{ i }">
            <div class="fields">
              <label>
                Level
                <Num label="History level" v-model="a.history[i].level" blank />
              </label>
              <label>
                HP gained
                <Num label="HP gained" v-model="a.history[i].hp" />
              </label>
              <label>
                Ranks gained
                <Num label="Ranks gained" v-model="a.history[i].ranks" />
              </label>
            </div>
          </template>
        </Rows>
        <p>Record changes for reference. Character stats stay under your control.</p>
      </Panel>
    </div>
    <Panel title="Acquisition Ledger" :icon="ScrollText">
      <p v-if="!levels.length">Add an ability or level record to begin your history.</p>
      <details open v-for="l in levels" :key="l">
        <summary>{{ l === '' ? 'Unassigned' : 'Level ' + l }}</summary>
        <p v-for="h in a.history.filter((x) => x.level === l)" class="multiline">
          {{ h.name }} · {{ h.hp }} HP · {{ h.ranks }} ranks
          <br />
          {{ h.notes }}
        </p>
        <Features :a="a" :level="l" ledger />
      </details>
    </Panel>
  </div>
</template>
