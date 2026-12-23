<script setup lang="ts">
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
  sphere?: string
  level?: number | ''
  ledger?: boolean
  group?: string[]
  kind?: string
  heading?: string
}>()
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
  <label v-if="sphere !== undefined" class="check">
    <input type="checkbox" v-model="archived" />
    {{ sphere ? 'Archived talents' : 'Archived unlinked talents' }}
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
  <Rows ref="list" :a="a" k="features" label="ability" :include="included" no-add>
    <template #summary="{ i }">
      <template v-for="f in [a.features[i]]">
        <small>
          {{
            [
              f.archived ? 'Archived' : !featureActive(a, f) ? 'Grant inactive' : '',
              f.category,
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
            <small v-else-if="selectionCost(a, f) !== f.cost">Waived by Elephant in the Room</small>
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
