<script setup lang="ts">
import { computed, ref } from 'vue'
import { ListChecks, Plus, ExternalLink } from 'lucide-vue-next'
import Panel from './Panel.vue'
import { add, remove, type Actor } from './model.ts'
import { combatActions, type CombatAction } from './combatActions.ts'
import { timings, type Timing } from './actionRules.ts'

const props = defineProps<{ a: Actor }>()
const query = ref('')
const filter = ref<Timing | ''>('')
const adding = ref(false)
const editing = ref(false)
const name = ref('')
const note = ref('')
const type = ref<Timing>('Standard')
const types = timings.filter((t) => t !== 'Check timing')
const actions = computed(() => combatActions(props.a))
const groups = computed(() => {
  const words = query.value.toLowerCase().trim().split(/\s+/).filter(Boolean)
  return timings
    .map((t) => {
      const rows = actions.value.filter(
        (r) =>
          r.type === t &&
          words.every((word) => [r.name, r.source, r.note, t].join(' ').toLowerCase().includes(word)),
      )
      return {
        type: t,
        rows: rows.filter((r) => !r.core),
        basics: rows.filter((r) => r.core),
        count: rows.length,
      }
    })
    .filter((g) => g.count && (!filter.value || filter.value === g.type))
})
function create() {
  if (!name.value.trim()) return
  add(props.a, 'features', {
    name: name.value.trim(),
    category: 'Special ability',
    source: 'Combat',
    cost: 0,
    notes: note.value.trim(),
    choices: { Action: type.value, CombatAction: 'yes' },
  })
  name.value = note.value = query.value = ''
  filter.value = ''
  adding.value = false
}
const feature = (r: CombatAction) => props.a.features.find((f) => f.id === r.feature)
function setTiming(r: CombatAction, value: string) {
  const f = feature(r)
  if (f) {
    const choices = (f.choices ??= {})
    if (value) choices.Action = value
    else delete choices.Action
  } else if (r.key) {
    if (value) props.a.details[r.key] = value
    else delete props.a.details[r.key]
  }
}
</script>
<template>
  <Panel id="combat-actions" title="Combat actions" :icon="ListChecks">
    <template #action>
      <button
        class="plain"
        aria-label="Add combat action"
        :aria-expanded="adding"
        @click="adding = !adding"
      >
        <Plus />
      </button>
    </template>
    <form v-if="adding" class="new" @submit.prevent="create">
      <label>
        Action name
        <input required v-model="name" />
      </label>
      <label>
        Action type
        <select v-model="type">
          <option v-for="t in types" :key="t">{{ t }}</option>
        </select>
      </label>
      <label>
        Action notes
        <input v-model="note" placeholder="Trigger, cost or effect" />
      </label>
      <div class="tools">
        <button :disabled="!name.trim()">Save action</button>
        <button class="plain" type="button" @click="adding = false">Cancel</button>
      </div>
    </form>
    <div class="tools">
      <input
        type="search"
        v-model="query"
        aria-label="Search combat actions"
        placeholder="Search actions"
        title="Search names, sources and notes"
      />
      <select aria-label="Filter by action type" v-model="filter">
        <option value="">All types</option>
        <option v-for="t in timings" :key="t">{{ t }}</option>
      </select>
    </div>
    <div class="options">
      <small>Using an immediate action off turn costs your next swift action.</small>
      <button class="plain" :aria-pressed="editing" @click="editing = !editing">
        {{ editing ? 'Done' : 'Edit timing' }}
      </button>
    </div>
    <p v-if="!groups.length">No matching actions.</p>
    <details
      class="group"
      v-for="g in groups"
      :key="g.type"
      :data-timing="g.type"
      :open="g.type !== 'Check timing' || !!filter || !!query"
    >
      <summary>
        {{ g.type }}
        <span>{{ g.count }}</span>
      </summary>
      <small v-if="g.type === 'Check timing'">
        These entries may be passive. Choose a time to include one in the reference.
      </small>
      <div
        class="entry"
        v-for="r in g.rows"
        :key="[r.feature || r.key, r.name, r.source, r.note].join('|')"
      >
        <div>
          <strong>{{ r.name }}</strong>
          <a
            v-if="r.url"
            :href="r.url"
            target="_blank"
            rel="noopener noreferrer"
            :aria-label="r.name + ' rules · ' + r.source"
          >
            {{ r.source }}
            <ExternalLink />
          </a>
          <small v-else>{{ r.source }}</small>
          <small v-if="r.manual">· Manual</small>
        </div>
        <div class="note" v-if="r.note">{{ r.note }}</div>
        <div class="tools" v-if="(editing || g.type === 'Check timing') && (r.feature || r.key)">
          <select
            :aria-label="'Timing for ' + r.name"
            :value="r.manual || ''"
            @change="setTiming(r, ($event.target as HTMLSelectElement).value)"
          >
            <option v-if="feature(r)?.choices?.CombatAction !== 'yes'" value="">Use rules</option>
            <option v-if="feature(r)?.choices?.CombatAction !== 'yes'" value="Passive">
              Mark passive
            </option>
            <option v-if="r.manual && r.manual !== 'Passive' && !types.some((t) => t === r.manual)">
              {{ r.manual }}
            </option>
            <option v-for="t in types" :key="t">{{ t }}</option>
          </select>
          <button
            v-if="r.feature && feature(r)?.choices?.CombatAction === 'yes'"
            class="plain"
            :aria-label="'Remove ' + r.name"
            @click="remove(a, 'features', r.feature)"
          >
            Remove
          </button>
        </div>
      </div>
      <details
        class="basics"
        v-if="g.basics.length"
        :open="!!query || !!filter || (!g.rows.length && g.count <= 4)"
      >
        <summary>Pathfinder basics ({{ g.basics.length }})</summary>
        <div v-for="r in g.basics" :key="r.name" class="entry">
          <a :href="r.url" target="_blank" rel="noopener noreferrer">{{ r.name }}</a>
          <span v-if="r.note" class="note">· {{ r.note }}</span>
        </div>
      </details>
    </details>
  </Panel>
</template>
<style scoped>
.new {
  background: var(--paper);
  padding: 12px;
  display: grid;
  gap: 8px;
  margin-bottom: 12px;
}
.tools,
.options {
  display: flex;
  gap: 8px;
  align-items: center;
}
.options {
  margin: 6px 0 10px;
  justify-content: space-between;
}
.options button,
.tools button {
  flex-shrink: 0;
  min-height: 32px;
  white-space: nowrap;
}
.tools input,
.tools select {
  min-width: 0;
  flex: 3;
}
.tools input + select {
  flex: 2;
}
.group {
  padding: 0;
  border: none;
  overflow-wrap: anywhere;
}
.group + .group {
  margin-top: 6px;
}
.group > summary {
  background: var(--paper);
  padding: 7px 10px;
  border-left: 3px solid var(--gold);
  border-radius: 3px;
}
.group > summary span {
  float: right;
  font-variant-numeric: tabular-nums;
}
.entry {
  padding: 7px 3px;
  line-height: 1.3;
}
.entry + .entry {
  border-top: 1px solid var(--line);
}
.entry strong {
  margin-right: 8px;
}
.entry .tools {
  margin-top: 6px;
}
.entry a {
  font-size: 0.93rem;
  color: var(--teal);
  display: inline-block;
  max-width: 100%;
}
.entry svg {
  height: 12px;
  width: 12px;
  vertical-align: baseline;
}
.note {
  font-size: 0.93rem;
  white-space: pre-wrap;
}
.basics {
  border: none;
  padding: 6px 4px;
}
.basics summary {
  font-size: 0.94rem;
  color: var(--muted);
}
</style>
