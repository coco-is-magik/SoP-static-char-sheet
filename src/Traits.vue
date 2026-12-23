<script setup lang="ts">
import { computed, ref } from 'vue'
import { type Actor, add, level, spent } from './model.ts'
import { traitOptions, traitAllowance, traitBudget, characterDrawback, traitData } from './traits.ts'
import spheres from './spheresData.json'
import Num from './Num.vue'
const props = defineProps<{ a: Actor }>()
const budget = computed(() => traitBudget(props.a))
const query = ref(''),
  name = ref(''),
  choice = ref(''),
  confirm = ref(false)
const options = computed(() =>
  traitOptions(props.a).filter((t) =>
    (t.name + ' ' + t.list).toLowerCase().includes(query.value.toLowerCase()),
  ),
)
const selected = computed(() => options.value.find((t) => t.name === name.value))
const magic = Object.keys(spheres).filter((s) => spheres[s as keyof typeof spheres].kind === 'Magic')
const skills = ['Knowledge (geography)', 'Survival']
function learn() {
  const a = props.a,
    t = selected.value
  if (!t || !budget.value) return
  const d = t.list === 'Drawback'
  const choices: Record<string, string> = { Catalog: 'yes', List: t.list }
  if (t.name === 'Gift for Magic') choices.Sphere = choice.value
  if (t.name === 'Daysense') choices.Skill = choice.value
  add(a, 'features', {
    category: d ? characterDrawback : 'Trait',
    source: t.list,
    book: t.url.includes('wikidot') ? 'Spheres' : 'PF1',
    name: t.name,
    level: level(a) || 1,
    choices,
    budget: d ? '' : budget.value.id,
    cost: d ? 0 : 1,
    wiki: t.url,
  })
  name.value = query.value = choice.value = ''
  confirm.value = false
}
function exchange(f: Actor['features'][number]) {
  if (f.choices?.Exchange) {
    f.budget = f.choices.Budget ?? ''
    f.cost = Number(f.choices.Cost)
    delete f.choices.Exchange
    return
  }
  if (!budget.value) return
  f.choices = { ...f.choices, Exchange: 'yes', Cost: String(f.cost), Budget: f.budget }
  f.budget = budget.value.id
  f.cost = 2
}
</script>
<template>
  <template v-if="budget">
    <div class="fields">
      <label>
        Starting traits
        <Num label="Starting traits" v-model="budget.earned" :min="0" />
      </label>
      <label>
        Search traits by list or name
        <input v-model="query" type="search" />
      </label>
    </div>
    <p>{{ spent(a, budget.id) }} of {{ traitAllowance(a) }} spent · one per list</p>
    <label>
      Character trait
      <select v-model="name" aria-label="Character trait" @change="confirm = false">
        <option value="">Choose a trait or drawback…</option>
        <option v-for="t in options" :value="t.name">{{ t.list }} · {{ t.name }}</option>
      </select>
    </label>
    <template v-if="selected">
      <a :href="selected.url" target="_blank" rel="noopener">{{ selected.name }} rules</a>
      <small>
        {{ selected.requires }}
        {{
          Object.keys(selected.bonus)
            .map((k) => k + ' +' + selected!.bonus[k])
            .join(' · ')
        }}
      </small>
      <label v-if="name === 'Gift for Magic' || name === 'Daysense'">
        Choose {{ name === 'Daysense' ? 'class skill' : 'sphere' }}
        <select v-model="choice">
          <option value="">Choose…</option>
          <option v-for="s in name === 'Daysense' ? skills : magic">{{ s }}</option>
        </select>
      </label>
      <label v-if="selected.check" class="check">
        <input type="checkbox" v-model="confirm" />
        I meet the listed requirements
      </label>
      <button
        :disabled="
          (selected.check && !confirm) ||
          (name === 'Daysense' && !skills.includes(choice)) ||
          (name === 'Gift for Magic' && !magic.includes(choice))
        "
        @click="learn"
      >
        Take {{ selected.name }}
      </button>
    </template>
    <template
      v-for="f in a.features.filter((f) => !f.archived && f.category === 'Trait' && f.choices?.Catalog)"
    >
      <label v-if="f.choices && ['Daysense', 'Gift for Magic'].includes(f.name)">
        {{ f.name }}
        <select v-if="f.name === 'Daysense'" v-model="f.choices.Skill">
          <option v-for="s in skills">{{ s }}</option>
        </select>
        <select v-else v-model="f.choices.Sphere">
          <option v-for="s in magic">{{ s }}</option>
        </select>
      </label>
      <small v-else-if="!Object.keys(traitData(f.name)?.bonus || {}).length">
        {{ f.name }} · Check rules and record situational effects below.
      </small>
    </template>
    <template
      v-for="f in a.features.filter(
        (f) => !f.archived && /talent$/.test(f.category) && /\[utility\]/i.test(f.name),
      )"
    >
      <button
        v-if="a.optionalRules?.traitExchange || f.choices?.Exchange"
        :disabled="!f.choices?.Exchange && spent(a, budget.id) + 2 > traitAllowance(a)"
        @click="exchange(f)"
      >
        {{ f.choices?.Exchange ? 'Undo exchange' : 'Spend two traits' }} · {{ f.name }}
      </button>
    </template>
  </template>
</template>
