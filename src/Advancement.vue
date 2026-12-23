<script setup lang="ts">
import { computed } from 'vue'
import { displayedGrants } from './acquisitions.ts'
import { type Actor, spent, round } from './model.ts'
import { Milestone, ListChecks, ScrollText } from 'lucide-vue-next'
import HedgeChoices from './HedgeChoices.vue'
import Panel from './Panel.vue'
import Rows from './Rows.vue'
import Num from './Num.vue'
import Features from './Features.vue'
import { grants, progression, type ClassRow } from './progression.ts'
import { blended, earned } from './model.ts'
function roll(c: ClassRow, n: number, e: Event) {
  const input = e.target as HTMLInputElement
  if (input.value === '') {
    if (c.rolls) delete c.rolls[n]
    return
  }
  if (!input.validity.valid) {
    input.value = String(c.rolls?.[n] ?? '')
    return
  }
  c.rolls = { ...c.rolls, [n]: input.valueAsNumber }
}
const props = defineProps<{ a: Actor }>()
const granted = computed(() => displayedGrants(props.a))
const levels = computed(() =>
  Array.from(
    new Set([...props.a.features, ...props.a.history, ...granted.value].map((x) => x.level)),
  ).sort((a, b) => (a === '' ? 1 : b === '' ? -1 : b - a)),
)
</script>
<template>
  <div class="columns">
    <div class="stack">
      <Panel title="Selection Budgets" :icon="ListChecks">
        <p v-if="blended(a).total">
          Blended talents · {{ blended(a).left }} of {{ blended(a).total }} left. Applied to excess magic
          and combat selections.
        </p>
        <div v-for="b in a.budgets" :key="b.id" class="line wrap">
          <strong>{{ b.name }}</strong>
          <span>{{ spent(a, b.id) }} spent of {{ earned(a, b) }}</span>
          <b :class="{ danger: spent(a, b.id) > earned(a, b) }">
            {{ round(earned(a, b) - spent(a, b.id)) }} left
          </b>
        </div>
        <p>Choose a budget on each ability to count its cost. Granted and archived entries are free.</p>
      </Panel>
      <HedgeChoices :a="a" />
      <Panel title="Class progression" :icon="Milestone">
        <p v-if="!a.classes.length">Choose a class in Overview to start.</p>
        <p>
          First level uses the full die. Later levels use half + 1 unless you enter a roll. Constitution
          applies automatically.
        </p>
        <div v-for="(c, i) in a.classes" :key="c.id">
          <h3>{{ c.name }} · d{{ progression(c).die }}</h3>
          <article
            v-for="n in Math.min(20, Math.max(0, Math.floor(c.level)))"
            :key="n"
            class="classCard"
          >
            <b>Level {{ n }}</b>
            · {{ grants(c)[n - 1]?.features.join(', ') || '—' }}
            <div class="fields">
              <label v-if="(i || n > 1) && progression(c).die">
                HP roll
                <input
                  type="number"
                  :aria-label="c.name + ' HP roll ' + n"
                  min="1"
                  :max="progression(c).die"
                  :placeholder="String(Math.floor(progression(c).die / 2) + 1)"
                  :value="c.rolls?.[n]"
                  @change="roll(c, n, $event)"
                />
              </label>
              <label v-if="a.details['Favored class'] === c.name">
                Favored bonus
                <select
                  :value="c.choices?.['Favored ' + n] || ''"
                  @change="
                    c.choices = {
                      ...c.choices,
                      ['Favored ' + n]: ($event.target as HTMLSelectElement).value,
                    }
                  "
                >
                  <option value="">Choose…</option>
                  <option>HP</option>
                  <option>Rank</option>
                </select>
              </label>
            </div>
          </article>
        </div>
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
        <p v-for="g in granted.filter((g) => g.level === l)">
          <b>{{ g.name }}</b>
          · {{ g.category }} · {{ g.source }} · Granted
        </p>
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
