<script setup lang="ts">
import { campaignTraitSlot } from './traits.ts'
import { inactivePath } from './adventurePath.ts'
import { resources } from './playTools.ts'
import { cardTitle } from './roster.ts'
import { bonusSlots } from './slots.ts'
type Entry = Actor['features'][number]
function setOption(f: Entry, key: string, value: string) {
  f.choices = { ...f.choices, [key]: value }
}
function assign(f: Entry, id: string) {
  setOption(f, 'Slot', id)
  setOption(f, 'Reviewed', '')
  const slot = bonusSlots(props.a).find((x) => x.id === id)
  f.source = slot?.source || ''
  f.budget = props.a.budgets.find((b) => b.name === 'Feats')?.id || ''
  if (slot) f.level = slot.level
}

import { ref, computed } from 'vue'
import { Plus } from 'lucide-vue-next'
import { type Actor, add, categories, level } from './model.ts'
import { chosenSkill } from './acquisitions.ts'
import Rows from './Rows.vue'
import Num from './Num.vue'
import Modifiers from './Modifiers.vue'
import { energized } from './effects.ts'
import { selectionCost } from './rules.ts'
import { rewardSource } from './drawbacks.ts'
import { sphereLevel, featureActive } from './progression.ts'
function activate(f: Actor['features'][number]) {
  const a = props.a
  const cl = sphereLevel(a, 'Enhancement') || 1
  if (!Number.isSafeInteger(cl) || cl < 1 || cl > 1000) {
    alert('Enter a numeric caster level (1–1000) or use Effects.')
    return
  }
  add(a, 'conditions', { ...energized(cl), source: f.name + ' · CL ' + cl })
}
const props = defineProps<{
  a: Actor
  cards?: Actor[]
  sphere?: string
  level?: number | ''
  ledger?: boolean
  group?: string[]
  kind?: string
  heading?: string
}>()
function recipient(id: string) {
  const cards = props.cards ?? []
  const i = cards.findIndex((c) => c.id === id)
  return i < 0
    ? 'Missing companion'
    : cardTitle(cards[i], i) + (cards[i].details.Parked ? ' (inactive)' : '')
}
const query = ref('')
const category = ref('')
const archived = ref(false)
const list = ref<InstanceType<typeof Rows>>()
const included = computed(() =>
  props.a.features
    .filter(
      (f) =>
        (!props.group || props.group.includes(f.category)) &&
        (props.sphere === undefined || f.sphere === props.sphere) &&
        (props.level === undefined || f.level === props.level) &&
        (props.ledger || f.archived === archived.value) &&
        (!category.value || category.value === f.category) &&
        [f.name, f.notes, f.source, f.book].join(' ').toLowerCase().includes(query.value.toLowerCase()),
    )
    .map((f) => f.id),
)
function create() {
  const seed = {
    category: category.value || props.group?.[0] || (props.kind || 'Magic') + ' talent',
    budget:
      props.a.budgets.find(
        (b) =>
          b.name === (props.kind ? props.kind + ' talents' : (category.value || props.group?.[0]) + 's'),
      )?.id ?? '',
    sphere: props.sphere ?? '',
    level: props.level ?? (level(props.a) || ''),
  }
  query.value = ''
  archived.value = false
  list.value?.edit(add(props.a, 'features', seed))
}
</script>
<template>
  <label v-if="sphere !== undefined && !ledger" class="check">
    <input type="checkbox" v-model="archived" />
    Archived talents
  </label>
  <div v-if="sphere === undefined && !ledger" class="line wrap">
    <input
      type="search"
      placeholder="Search abilities, notes or source"
      v-model="query"
      aria-label="Search abilities"
    />
    <select v-model="category" aria-label="Category filter">
      <option value="">All categories</option>
      <option v-for="c in group || categories">{{ c }}</option>
    </select>
    <label class="check">
      <input type="checkbox" v-model="archived" />
      Archived
    </label>
  </div>
  <p v-if="!included.length && (query || category || archived)">No matching abilities.</p>
  <slot v-if="!archived" name="granted" />
  <Rows ref="list" :a="a" k="features" label="ability" :include="included" no-add>
    <template #summary="{ i }">
      <template v-for="f in [a.features[i]]">
        <small>
          {{
            [
              f.archived
                ? 'Archived'
                : inactivePath(a, f)
                  ? 'Adventure Path inactive'
                  : !featureActive(a, f)
                    ? 'Grant inactive'
                    : '',
              f.category,
              f.choices?.Companion && recipient(f.choices.Companion),
              f.choices?.AdventurePath && f.choices.Benefit,
              f.choices?.AdventurePath && f.choices.Skill,
              /^Skill Focus$/i.test(f.name) ? chosenSkill(a, f) || 'Choose a skill' : '',
              a.spheres.find((s) => s.id === f.sphere)?.name,
              f.level !== '' ? 'Level ' + f.level : '',
              f.source,
              f.book,
              f.budget
                ? selectionCost(a, f) + ' ' + a.budgets.find((b) => b.id === f.budget)?.name
                : 'Granted',
            ]
              .filter(Boolean)
              .join(' · ')
          }}
        </small>
      </template>
    </template>
    <template #default="{ i }">
      <template v-for="f in [a.features[i]]">
        <label class="check">
          <input
            type="checkbox"
            :checked="f.choices?.Pin === 'yes'"
            @change="setOption(f, 'Pin', ($event.target as HTMLInputElement).checked ? 'yes' : '')"
          />
          Pin to Combat
        </label>
        <div v-if="f.choices?.Pin === 'yes'" class="fields">
          <label v-for="k in ['Action', 'Range', 'DC', 'Duration', 'Cost']">
            {{ k }}
            <input
              :type="k === 'Cost' ? 'number' : 'text'"
              :value="f.choices?.[k]"
              @input="setOption(f, k, ($event.target as HTMLInputElement).value)"
            />
          </label>
          <label>
            Resource
            <select
              :value="f.choices?.Resource || ''"
              @change="setOption(f, 'Resource', ($event.target as HTMLSelectElement).value)"
            >
              <option value="">None</option>
              <option value="SP">Spell points</option>
              <option v-for="p in resources(a)" :value="p.key">{{ p.name }}</option>
            </select>
          </label>
        </div>
        <template v-if="f.category === 'Feat' && (bonusSlots(a).length || f.choices?.Slot)">
          <label>
            Class bonus source
            <select
              :value="f.choices?.Slot || ''"
              @change="assign(f, ($event.target as HTMLSelectElement).value)"
            >
              <option value="">Ordinary or other source</option>
              <option
                v-for="s in bonusSlots(a)"
                :value="s.id"
                :disabled="
                  !!s.pick ||
                  a.features.some(
                    (x) =>
                      x.id !== f.id && !x.archived && !inactivePath(a, x) && x.choices?.Slot === s.id,
                  )
                "
              >
                {{ s.source }} · {{ s.kind }}
              </option>
            </select>
          </label>
          <label
            v-if="
              f.choices?.Slot &&
              !bonusSlots(a)
                .find((s) => s.id === f.choices?.Slot)
                ?.automatic.includes(f.name)
            "
            class="check"
          >
            <input
              type="checkbox"
              :checked="f.choices.Reviewed === f.choices.Slot + ' ' + f.name"
              @change="
                setOption(
                  f,
                  'Reviewed',
                  ($event.target as HTMLInputElement).checked ? f.choices!.Slot + ' ' + f.name : '',
                )
              "
            />
            I checked the class restriction and feat prerequisites
          </label>
        </template>
        <label v-if="/^Skill Focus$/i.test(f.name)">
          Skill Focus skill
          <select v-model="f.skillId">
            <option value="">Choose a skill…</option>
            <option v-for="s in a.skills" :value="s.id">{{ s.name }}</option>
          </select>
        </label>
        <button v-if="!f.archived && /^energize body\b/i.test(f.name)" @click="activate(f)">
          Concentrate on Energize Body
        </button>
        <details>
          <summary>Passive modifiers · disabled when archived</summary>
          <Modifiers :a="a" :list="f.modifiers" />
        </details>
        <div class="fields">
          <label>
            Category
            <select v-model="f.category">
              <option v-for="c in group || categories">{{ c }}</option>
            </select>
          </label>
          <label>
            Sphere
            <select v-model="f.sphere">
              <option value="">None</option>
              <option v-for="s in a.spheres" :value="s.id">{{ s.name || 'Unnamed sphere' }}</option>
            </select>
          </label>
          <label>
            Level acquired
            <Num v-model="f.level" blank label="Level acquired" />
          </label>
          <label>
            Granted by
            <input v-model="f.source" placeholder="Class, tradition, feat…" />
          </label>
          <label>
            Book / page
            <input v-model="f.book" />
          </label>
          <label>
            Selection budget
            <select v-model="f.budget">
              <option value="">Granted (free)</option>
              <option v-for="b in a.budgets" :value="b.id">{{ b.name || 'Unnamed budget' }}</option>
            </select>
          </label>
          <label v-if="f.budget">
            Cost
            <small v-if="rewardSource(a, f)">Bonus from {{ rewardSource(a, f)?.name }}</small>
            <small v-else-if="inactivePath(a, f)">Adventure Path inactive</small>
            <small v-else-if="f.category === 'Trait' && campaignTraitSlot(a)?.id === f.id">
              Uses the extra campaign trait
            </small>
            <small v-else-if="f.category === 'Feat' && selectionCost(a, f) !== f.cost">
              Waived by Elephant in the Room
            </small>
            <button v-if="f.drawbackId" @click="delete f.drawbackId">Unlink drawback</button>
            <Num v-model="f.cost" :min="0" label="Cost" />
          </label>
        </div>
        <label class="check">
          <input type="checkbox" v-model="f.archived" />
          Archived · exclude from spending and active lists
        </label>
      </template>
    </template>
  </Rows>
  <button v-if="!ledger" class="add" @click="create">
    <Plus />
    Add {{ heading || (sphere !== undefined ? 'talent' : 'ability') }}
  </button>
</template>
