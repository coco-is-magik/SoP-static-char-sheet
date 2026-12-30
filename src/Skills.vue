<script setup lang="ts">
import { ref, computed, inject } from 'vue'
import { GraduationCap, Trash2, Plus } from 'lucide-vue-next'
import { abilities, skillTotal, signed, type Actor, add, remove, abilityMod } from './model.ts'
import Num from './Num.vue'
import Track from './Track.vue'
import { restrictions, skillParts, skillAbility } from './model.ts'
import { vocation } from './vocation.ts'
import { tradeReport, skillfulChoices } from './rules.ts'
import { skillRanks, sphereTraining } from './training.ts'
import Panel from './Panel.vue'
import { automaticClassSkill, rankBudget, jobSkill, backgroundSkill } from './rules.ts'
const props = defineProps<{ a: Actor }>()
const navigate = inject<(tab: string, target: string) => void>('navigate')!
const skillful = computed(() => skillfulChoices(props.a))
const trade = computed(() => tradeReport(props.a))
const adjustments = computed(() => vocation(props.a).adjustments)
const resolved = computed(() =>
  Object.fromEntries(visible.value.map((s) => [s.id, skillAbility(props.a, s, adjustments.value)])),
)
const filter = ref('All')
const query = ref('')
const budget = computed(() => rankBudget(props.a, abilityMod(props.a, 'INT')))
const checks = computed(() => restrictions(props.a))
function penaltySteps(item: ReturnType<typeof restrictions>['penaltyItems'][number]) {
  const steps = [-item.base + ' base']
  if (item.quality) steps.push(item.label + ' +' + item.quality)
  if (item.training) steps.push('Armor training +' + item.training)
  if (item.tower) steps.push('Tower Shield Mastery +' + item.tower)
  if (item.expert) steps.push('Armor Expert +' + item.expert)
  else if (item.expert === 0) steps.push('Armor Expert (already at 0)')
  if (item.talent) steps.push(item.talentName + ' talent +' + item.talent)
  return steps.join(' · ')
}
const ranks = computed(() => {
  const training = sphereTraining(props.a)
  return Object.fromEntries(
    props.a.skills.map((s) => [s.id, skillRanks(props.a, s.name, s.ranks, training)]),
  )
})
const visible = computed(() =>
  props.a.skills.filter(
    (s) =>
      s.name.toLowerCase().includes(query.value.toLowerCase()) &&
      (filter.value === 'All' ||
        (filter.value === 'Trained'
          ? ranks.value[s.id].total > 0
          : filter.value === 'Job'
            ? jobSkill(s.name)
            : filter.value === 'Background'
              ? backgroundSkill(s.name)
              : s.classSkill || automaticClassSkill(props.a, s.name))),
  ),
)
function create() {
  filter.value = 'All'
  query.value = ''
  add(props.a, 'skills')
}
const sections = computed(() => {
  const rules = props.a.optionalRules
  const groups: Record<string, Actor['skills']> = { General: [] }
  if (rules?.backgroundSkills) groups.Background = []
  if (rules?.jobSkillPoint) groups.Job = []
  for (const s of visible.value)
    groups[
      groups.Job && jobSkill(s.name)
        ? 'Job'
        : groups.Background && backgroundSkill(s.name)
          ? 'Background'
          : 'General'
    ].push(s)
  return groups
})
const previous = ref<Record<string, number>>()
function reset() {
  previous.value = Object.fromEntries(props.a.skills.map((s) => [s.id, s.ranks]))
  for (const s of props.a.skills) s.ranks = 0
}
function undo() {
  for (const s of props.a.skills) if (previous.value?.[s.id] != null) s.ranks = previous.value[s.id]
  previous.value = undefined
}
</script>
<template>
  <Panel title="Skills" :inline="!!a.cardTraining" :icon="GraduationCap">
    <div v-if="skillful.length" class="fields">
      <label v-for="(choice, i) in skillful" :key="choice.key">
        Skillful Companion · class skill {{ i + 1 }}
        <select
          :aria-label="choice.key"
          :value="choice.selected"
          @change="a.details[choice.key] = ($event.target as HTMLSelectElement).value"
        >
          <option value="">Choose a new class skill…</option>
          <option v-for="name in choice.options" :key="name">{{ name }}</option>
        </select>
      </label>
    </div>
    <label v-if="a.cardTraining?.skills?.camouflaged" class="check">
      <input
        type="checkbox"
        :checked="a.details.Camouflage !== 'off'"
        @change="a.details.Camouflage = ($event.target as HTMLInputElement).checked ? 'on' : 'off'"
      />
      Camouflage · +{{ 1 + Math.floor(a.cardTraining.hd / 2) }} circumstance to Stealth while mimicking
      surroundings
    </label>
    <div class="line wrap">
      <input type="search" aria-label="Search skills" v-model="query" placeholder="Find a skill" />
      <select v-model="filter" aria-label="Skill filter">
        <option>All</option>
        <option>Trained</option>
        <option>Class skills</option>
        <option v-if="a.optionalRules?.backgroundSkills">Background</option>
        <option v-if="a.optionalRules?.jobSkillPoint">Job</option>
      </select>
      <strong>{{ budget.spent }} ranks spent · {{ budget.left }} left</strong>
      <span v-if="budget.background">
        Background: {{ budget.backgroundUsed }} / {{ budget.background }}
      </span>
      <span v-if="budget.job">Job: {{ budget.jobUsed }} / {{ budget.job }}</span>
      <span>Ordinary budget · {{ a.overrides.Ranks ?? budget.normal }}</span>
      <button v-if="a.overrides.Ranks != null" @click="delete a.overrides.Ranks">
        Clear legacy budget override
      </button>
      <button @click="reset" :disabled="!budget.spent">Reset ranks</button>
      <button v-if="previous" @click="undo">Undo reset</button>
    </div>
    <p v-if="budget.left < 0" role="alert" class="danger">
      Too many skill ranks invested: {{ -budget.left }} over budget.
    </p>
    <p>
      Trained class skills gain +3.
      <template v-if="Object.values(ranks).some((r) => r.sphere)">
        Enter only paid ranks. Free ranks count toward your Hit Dice cap.
      </template>
      <template v-if="trade">
        Class skill lists replaced by {{ trade.name }}.
        <template v-if="trade.increased.length">
          +4 when trained · {{ trade.increased.join(', ') }}.
        </template>
      </template>
      <button
        v-if="!a.cardTraining && a.classes.some((c) => c.name && c.level > 0)"
        class="plain"
        @click="navigate('Spheres', 'trade-tradition')"
      >
        {{ trade ? 'Manage trade tradition' : 'Trade class skills for a tradition' }} →
      </button>
    </p>
    <details v-if="checks.penaltyItems.length || checks.loadPenalty">
      <summary>Armor and load · {{ -checks.penalty }} to STR and DEX skills</summary>
      <small v-for="item in checks.penaltyItems" :key="item.id">
        <b>{{ item.name }}</b>
        · {{ penaltySteps(item) }} → {{ -item.penalty }}
      </small>
      <small v-if="checks.loadPenalty">
        Gear {{ -checks.gearPenalty }} · Load ({{ checks.category }}) {{ -checks.loadPenalty }}. The
        larger penalty applies.
      </small>
    </details>
    <label
      class="check"
      v-for="rule in adjustments.filter((r) => r.condition && r.skills.length)"
      :key="rule.key"
    >
      <input type="checkbox" v-model="a.details[rule.key]" true-value="yes" false-value="" />
      {{ rule.talent }} · {{ rule.condition }}
    </label>
    <div :class="{ skillGroups: Object.keys(sections).length > 1 }">
      <section v-for="(group, title) in sections" :key="title">
        <h3>{{ title }}</h3>
        <div class="scroller">
          <table class="rankTable">
            <thead>
              <tr>
                <th>Class</th>
                <th>Skill</th>
                <th>Total</th>
                <th>Paid ranks</th>
                <th>Misc / penalty</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in group" :key="s.id">
                <td>
                  <input
                    v-if="automaticClassSkill(a, s.name)"
                    type="checkbox"
                    checked
                    disabled
                    :aria-label="s.name + ' class skill'"
                  />
                  <input
                    v-else
                    type="checkbox"
                    :aria-label="s.name + ' class skill'"
                    v-model="s.classSkill"
                  />
                </td>
                <td>
                  <input v-model="s.name" aria-label="Skill name" />
                  <small v-if="resolved[s.id].source">
                    <strong>
                      {{ resolved[s.id].ability }} {{ signed(resolved[s.id].mod) }} ·
                      {{ resolved[s.id].source }}
                    </strong>
                    <br />
                    Base ability
                  </small>
                  <select v-model="s.ability" aria-label="Ability">
                    <option value="">—</option>
                    <option v-for="ab in abilities" :value="ab">
                      {{ ab }} {{ signed(abilityMod(a, ab)) }}
                    </option>
                  </select>
                </td>
                <td>
                  <Num
                    class="score"
                    :class="{ manual: s.override !== '' }"
                    v-model="s.override"
                    blank
                    :placeholder="signed(skillTotal(a, s, resolved[s.id]))"
                    :label="s.name + ' override'"
                  />
                </td>
                <td>
                  <Track v-model="s.ranks" :min="0" :label="s.name + ' ranks'" />
                  <small v-if="ranks[s.id].sphere" class="rankBreakdown">
                    {{ ranks[s.id].sphere }} free · {{ ranks[s.id].total }} total
                  </small>
                  <small v-if="ranks[s.id].excess" class="rankBreakdown danger">
                    {{ ranks[s.id].excess }} paid above cap
                  </small>
                </td>
                <td>{{ signed(skillParts(a, s).misc) }} / {{ -skillParts(a, s).penalty }}</td>
                <td>
                  <button
                    class="plain"
                    :aria-label="'Remove ' + s.name"
                    @click="remove(a, 'skills', s.id)"
                  >
                    <Trash2 />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
    <button class="add" @click="create">
      <Plus />
      Add skill
    </button>
  </Panel>
</template>
<style scoped>
.rankBreakdown {
  display: block;
}
</style>
