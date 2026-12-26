<script setup lang="ts">
import { computed, ref } from 'vue'
import { type Actor, add, remove, level, spent, defaultSkillAbility, wikiLink } from './model.ts'
import {
  campaignTraitSlot,
  traitOptions,
  traitAllowance,
  traitBudget,
  characterDrawback,
} from './traits.ts'
import { traitFields } from './traitChoices.ts'
import { crimsonThrone, background, backgroundEffect, inactivePath } from './adventurePath.ts'
import CampaignBenefit from './CampaignBenefit.vue'
import Features from './Features.vue'
import Num from './Num.vue'

type Feature = Actor['features'][number]
type Option = ReturnType<typeof traitOptions>[number]
const props = defineProps<{ a: Actor }>()
const query = ref('')
const advanced = ref(false)
const budget = computed(() => traitBudget(props.a)!)
const campaign = computed(() => campaignTraitSlot(props.a))
const allowance = computed(() => traitAllowance(props.a))
const used = computed(() => spent(props.a, budget.value.id))
const remaining = computed(() => Math.floor(allowance.value - used.value))
const records = computed(() =>
  props.a.features.filter(
    (f) => !f.archived && (f.category === 'Trait' || f.category === characterDrawback),
  ),
)
const manual = computed(() =>
  records.value.filter((f) => !f.choices?.Catalog || inactivePath(props.a, f)),
)
const available = computed(() => traitOptions(props.a))
const drawback = computed(() => records.value.find((f) => f.category === characterDrawback))
const drawbacks = computed(() =>
  (drawback.value ? traitOptions(props.a, drawback.value.id) : available.value).filter(
    (t) => t.list === 'Drawback',
  ),
)
// Remember which menu was used even when the second slot is filled first.
// Older choices fill the first available slot in acquisition order.
const slots = computed(() => {
  const chosen = records.value.filter(
    (f) =>
      f.category === 'Trait' &&
      f.id !== campaign.value?.id &&
      f.choices?.Catalog === 'yes' &&
      !inactivePath(props.a, f),
  )
  // Render extra slots in batches for unusually large imported budgets.
  const slots = Array<Feature | undefined>(
    chosen.length + Math.min(6, Math.max(0, remaining.value)),
  ).fill(undefined)
  const rest = []
  for (const f of chosen) {
    const i = Number(f.choices?.TraitSlot) - 1
    if (Number.isInteger(i) && i >= 0 && i < slots.length && !slots[i]) slots[i] = f
    else rest.push(f)
  }
  for (const f of rest) slots[slots.indexOf(undefined)] = f
  const campaignIndex = slots.length
  if (campaign.value) slots.push(records.value.find((f) => f.id === campaign.value?.id))
  return slots.map((f, i) => {
    const reserved = i === campaignIndex
    const menu = (f ? traitOptions(props.a, f.id) : available.value).filter(
      (t) => t.list !== 'Drawback' && (!campaign.value || (t.list === 'Campaign') === reserved),
    )
    const current = f && menu.find((t) => t.name === f.name)
    const options = menu.filter(
      (t) =>
        t.name === f?.name ||
        [t.name, t.list, t.book].join(' ').toLowerCase().includes(query.value.trim().toLowerCase()),
    )
    return {
      label: reserved ? 'Campaign trait' : 'Trait ' + (i + 1),
      index: reserved ? undefined : i,
      f,
      menu,
      current,
      guide: options.filter((t) => t.book),
      regular: options.filter((t) => !t.book),
      fields: f ? traitFields(props.a, f.name, f.choices) : [],
    }
  })
})
function select(event: Event, menu: Option[], previous?: Feature, index?: number) {
  const value = (event.target as HTMLSelectElement).value
  const a = props.a
  if (previous?.name === value) return
  const t = menu.find((t) => t.name === value)
  if (value && !t) return
  if (previous) {
    // Keep annotated entries available in the archive when replacing them.
    if (previous.notes || previous.modifiers.length || previous.choices?.Pin) previous.archived = true
    else remove(a, 'features', previous.id)
  }
  if (!t) return
  const d = t.list === 'Drawback'
  const choices: Record<string, string> = { Catalog: 'yes', List: t.list }
  if (t.book) choices.AdventurePath = crimsonThrone
  if (index != null) choices.TraitSlot = String(index + 1)
  add(a, 'features', {
    category: d ? characterDrawback : 'Trait',
    source: t.list,
    book: t.book ?? (t.url.includes('wikidot') ? 'Spheres' : 'PF1'),
    name: t.name,
    level: level(a) || 1,
    choices,
    budget: d ? '' : budget.value.id,
    cost: d ? 0 : 1,
    wiki: t.url,
  })
  query.value = ''
}
function update(f: Feature, changes: Record<string, string>) {
  const c = { ...f.choices, ...changes }
  if ('Race' in changes) delete c['Race trait']
  if ('Race' in changes || 'Race trait' in changes) delete c.Skill
  if ('Terrain' in changes) delete c.Plane
  if ('Herb 1' in changes && c['Herb 1'] === c['Herb 2']) delete c['Herb 2']
  f.choices = c
  const effect = backgroundEffect(props.a, f.name, c)
  const names = effect ? [...effect.classes] : changes.Skill ? [changes.Skill] : []
  if (effect?.target?.startsWith('Skill: ')) names.push(effect.target.slice(7))
  for (const skill of names) {
    if (!props.a.skills.some((s) => s.name.toLowerCase() === skill.toLowerCase()))
      add(props.a, 'skills', {
        name: skill,
        ability: skill === 'Gather Information' ? 'CHA' : defaultSkillAbility(skill),
      })
  }
}
function allowanceChange(value: number | '') {
  budget.value.customAllowance = true
  budget.value.earned = Math.max(0, Math.trunc(Number(value)))
}
function bonusText(t: Option) {
  if (t.name === 'Armor Expert')
    return 'Reduce the worn suit’s check penalty by 1, down to 0. Shields and load are unaffected.'
  return Object.entries(t.bonus)
    .map(([k, v]) => k + ' +' + v)
    .join(' · ')
}
function exchange(f: Feature) {
  if (f.choices?.Exchange) {
    f.budget = f.choices.Budget ?? ''
    f.cost = Number(f.choices.Cost)
    delete f.choices.Exchange
    return
  }
  f.choices = { ...f.choices, Exchange: 'yes', Cost: String(f.cost), Budget: f.budget }
  f.budget = budget.value.id
  f.cost = 2
}
</script>
<template>
  <div class="line wrap">
    <strong :class="{ danger: remaining < 0 }">{{ used }} of {{ allowance }} spent</strong>
    <small v-if="campaign">Campaign {{ campaign.id ? 1 : 0 }} of 1</small>
    <small>One trait per list</small>
  </div>
  <input
    v-if="slots.length"
    v-model="query"
    type="search"
    aria-label="Search traits by list or name"
    placeholder="Find a trait or list"
  />
  <div
    v-for="{ label, index, f, menu, current, guide, regular, fields } in slots"
    :key="label"
    :id="f ? 'trait-' + f.id : undefined"
    class="traitChoice"
  >
    <label>
      {{ label }}
      <select
        :aria-label="label"
        :value="f?.name ?? ''"
        :disabled="!!f && f.choices?.Catalog !== 'yes'"
        @change="select($event, menu, f, index)"
      >
        <option value="">{{ f ? 'Clear trait' : 'Choose a trait…' }}</option>
        <option v-if="f && !current" :value="f.name">{{ f.name }} · review requirements</option>
        <optgroup v-if="guide.length" :label="crimsonThrone">
          <option v-for="t in guide" :value="t.name">{{ t.list }} · {{ t.name }}</option>
        </optgroup>
        <option v-for="t in regular" :value="t.name">{{ t.list }} · {{ t.name }}</option>
      </select>
    </label>
    <small v-if="f && f.choices?.Catalog !== 'yes'">Edit this custom trait under records.</small>
    <small v-else-if="!guide.length && !regular.length">No matches. Try another name or list.</small>
    <template v-if="f && f.choices?.Catalog === 'yes'">
      <CampaignBenefit
        v-if="f.choices.AdventurePath"
        :a="a"
        :name="f.name"
        :choices="f.choices"
        @change="update(f, $event)"
      />
      <template v-else>
        <label v-for="field in fields" :key="field.key">
          {{ field.label }}
          <input
            v-if="field.free"
            :aria-label="f.name + ' ' + field.label.toLowerCase()"
            :value="f.choices[field.key]"
            @input="update(f, { [field.key]: ($event.target as HTMLInputElement).value })"
          />
          <select
            v-else
            :aria-label="f.name + ' ' + field.label.toLowerCase()"
            :value="f.choices[field.key] ?? ''"
            @change="update(f, { [field.key]: ($event.target as HTMLSelectElement).value })"
          >
            <option value="">{{ field.optional ? 'None' : 'Choose…' }}</option>
            <option v-for="n in field.options" :value="n">{{ n }}</option>
          </select>
          <small v-if="field.hint">{{ field.hint }}</small>
        </label>
      </template>
      <small v-if="f.choices.AdventurePath">{{ background(f.name)?.hook }} · {{ f.book }}</small>
      <small v-else-if="current">
        <a :href="current.url" target="_blank" rel="noopener">{{ f.name }} rules</a>
        {{ bonusText(current) }} {{ current.requires }}
        <template v-if="current.check">Check eligibility with your GM.</template>
      </small>
    </template>
  </div>
  <small v-for="f in manual">
    {{ f.name }} · {{ inactivePath(a, f) ? 'Adventure Path inactive' : 'Custom entry' }}
  </small>
  <p v-if="remaining < 0" role="alert" class="danger">
    Over the trait allowance by {{ -remaining }}. Clear a selection or adjust the allowance.
  </p>
  <details :open="!!drawback" @toggle="advanced = ($event.target as HTMLDetailsElement).open">
    <summary>Character drawback, allowance and records</summary>
    <div class="fields">
      <label>
        Character drawback
        <select
          aria-label="Character drawback"
          :value="drawback?.name ?? ''"
          :disabled="!!drawback && !drawback.choices?.Catalog"
          @change="select($event, drawbacks, drawback)"
        >
          <option value="">None</option>
          <option v-if="drawback && !drawbacks.some((t) => t.name === drawback?.name)">
            {{ drawback.name }}
          </option>
          <option v-for="t in drawbacks">{{ t.name }}</option>
        </select>
      </label>
      <label>
        Starting traits
        <Num
          label="Starting traits"
          :model-value="budget.earned"
          :min="0"
          @update:model-value="allowanceChange"
        />
      </label>
    </div>
    <small>A character drawback adds one trait. Additional Traits adds two.</small>
    <p v-if="drawback?.wiki && drawback.choices?.Catalog">
      <a :href="wikiLink(drawback.wiki)" target="_blank" rel="noopener">{{ drawback.name }} rules</a>
    </p>
    <Features v-if="advanced" :a="a" :group="['Trait', 'Character drawback']" heading="custom trait" />
  </details>
  <template
    v-for="f in a.features.filter(
      (f) => !f.archived && /talent$/.test(f.category) && /\[utility\]/i.test(f.name),
    )"
  >
    <button
      v-if="a.optionalRules?.traitExchange || f.choices?.Exchange"
      :disabled="!f.choices?.Exchange && remaining < 2"
      @click="exchange(f)"
    >
      {{ f.choices?.Exchange ? 'Undo exchange' : 'Spend two traits' }} · {{ f.name }}
    </button>
  </template>
</template>
<style scoped>
.traitChoice {
  padding: 0.3rem 0 0.7rem;
  border-bottom: 1px solid var(--line);
}
.traitChoice small {
  display: block;
  margin: 0.3rem 0;
  font-weight: 400;
}
input[type='search'] {
  margin-top: 0.6rem;
}
</style>
