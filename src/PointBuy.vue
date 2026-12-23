<script setup lang="ts">
import { ref, computed } from 'vue'
import { abilities, type Actor, copy, costs } from './model.ts'
import Num from './Num.vue'
import { abilityScore } from './model.ts'
const props = defineProps<{ a: Actor }>()
const emit = defineEmits(['close'])
const plan = ref(copy(props.a.pointBuy))
const scores = ref(
  plan.value.purchased ??
    props.a.scores.map((s) => (s.base >= 7 && s.base <= 18 && Number.isInteger(s.base) ? s.base : 10)),
)
const used = computed(() => scores.value.reduce((sum, s) => sum + plan.value.costs[s - 7], 0))
function apply() {
  props.a.pointBuy = { ...plan.value, purchased: [...scores.value] }
  scores.value.forEach((s, i) => (props.a.scores[i].base = s))
  emit('close')
}
</script>
<template>
  <p>
    Preview base scores before racial and other bonuses. Applying leaves all modifiers and overrides
    intact.
  </p>
  <div class="line wrap">
    <label>
      Budget
      <Num label="Point budget" v-model="plan.budget" />
    </label>
    <button v-for="b in [10, 15, 20, 25]" @click="plan.budget = b">{{ b }}</button>
  </div>
  <table>
    <thead>
      <tr>
        <th>Ability</th>
        <th>Current</th>
        <th>Planned</th>
        <th>Cost</th>
        <th>Final</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="(s, i) in scores">
        <th>{{ abilities[i] }}</th>
        <td>{{ a.scores[i].base }}</td>
        <td>
          <div class="step">
            <button :disabled="s <= 7" @click="scores[i]--">−</button>
            <b>{{ s }}</b>
            <button :disabled="s >= 18" @click="scores[i]++">+</button>
          </div>
        </td>
        <td>{{ plan.costs[s - 7] }}</td>
        <td>
          {{
            a.scores[i].total === ''
              ? abilityScore(a, i) - a.scores[i].base + s
              : a.scores[i].total + ' (override)'
          }}
        </td>
      </tr>
    </tbody>
  </table>
  <h3 :class="{ danger: used > plan.budget }">{{ used }} spent · {{ plan.budget - used }} remaining</h3>
  <details>
    <summary>Customize costs</summary>
    <div class="fields small">
      <label v-for="(_, i) in plan.costs">
        Score {{ i + 7 }}
        <Num :label="'Cost of ' + (i + 7)" v-model="plan.costs[i]" />
      </label>
    </div>
    <button @click="plan.costs = [...costs]">Standard costs</button>
  </details>
  <div class="line">
    <button @click="scores = scores.map(() => 10)">Reset scores</button>
    <button class="primary" @click="apply">Apply base scores</button>
  </div>
</template>
