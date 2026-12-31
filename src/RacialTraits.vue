<script setup lang="ts">
import { computed } from 'vue'
import { abilities, add, type Actor } from './model.ts'
import { dwarven, detailedAncestry, materialSkill, racialKey, racialGift } from './ancestry.ts'
import { bosavian, mousegard } from './ratfolk.ts'
import { fey, feySkills, racialMap, senses } from './traits.ts'
import RaceFields from './RaceFields.vue'

const props = defineProps<{ a: Actor }>()
const report = computed(() => racialMap(props.a))
const groups = computed(() =>
  ['Pathfinder', 'Spheres']
    .map((source) => ({
      source,
      options: report.value.options.filter((o) => o.source === source),
    }))
    .filter((group) => group.options.length),
)
const crafts = computed(() => props.a.skills.filter((s) => materialSkill(s.name)))
function choose(event: Event) {
  const el = event.target as HTMLSelectElement
  const name = el.value
  el.value = ''
  const a = props.a
  if (!a.ancestry || !report.value.options.some((o) => o.name === name)) return
  a.ancestry.alternate = [...(a.ancestry.alternate ?? []), name]
  const profession =
    name === 'Cavern Dweller'
      ? 'Profession (miner)'
      : name === 'Stoic Negotiator'
        ? 'Profession (merchant)'
        : ''
  if (profession && !a.skills.some((s) => s.name.toLowerCase() === profession.toLowerCase()))
    add(a, 'skills', { name: profession, ability: 'WIS' })
}
function remove(name: string, inactive = false) {
  const list = props.a.ancestry?.alternate
  if (!list) return
  const i = inactive ? list.lastIndexOf(name) : list.indexOf(name)
  if (i >= 0) list.splice(i, 1)
}
</script>
<template>
  <div id="racial-traits">
    <div class="fields">
      <RaceFields :a="a" />
    </div>
    <template v-if="a.ancestry">
      <div class="line wrap">
        <span v-if="senses(a)">{{ senses(a) }}</span>
        <a v-if="report.rows.length" :href="report.url" target="_blank" rel="noopener">Racial rules</a>
      </div>
      <small v-if="a.ancestry.name === 'Duergar'">
        Dwarf options can replace Stability or trade Duergar Immunities for a Hardy replacement.
      </small>
      <small v-if="a.ancestry.name === bosavian">
        Bravado can be traded in place of Swarming. Bosavians have no Slow Speed to trade.
      </small>
      <small v-if="a.ancestry.name === mousegard">
        Trade Brave in place of Rodent Empathy and Jolly Explorers in place of Tinker.
      </small>
      <label v-if="groups.length || report.active.length">
        Alternate racial trait
        <select aria-label="Alternate racial trait" value="" :disabled="!groups.length" @change="choose">
          <option disabled value="">
            {{ groups.length ? 'Choose a replacement…' : 'No replacements available' }}
          </option>
          <optgroup v-for="group in groups" :key="group.source" :label="group.source">
            <option v-for="o in group.options" :key="o.name" :value="o.name" :title="o.description">
              {{ o.name }} · replaces {{ o.replaces.join(', ') }}
            </option>
          </optgroup>
        </select>
      </label>
      <div v-for="t in report.selections" :key="t.name" class="alternate">
        <div class="line">
          <b>{{ t.name }}</b>
          <a :href="t.url" rel="noopener" target="_blank">{{ t.source }}</a>
          <button type="button" :aria-label="'Remove ' + t.name" @click="remove(t.name)">Remove</button>
        </div>
        <small>Replaces {{ t.replaces.join(', ') }}</small>
        <p v-if="t.description">{{ t.description }}</p>
        <a
          v-if="t.name === 'Gourmand'"
          href="https://spheresofpower.wikidot.com/iron-chef"
          rel="noopener"
          target="_blank"
        >
          Iron Chef recipes
        </a>
        <div v-if="t.fields.length" class="fields">
          <label v-for="field in t.fields" :key="field.key">
            {{ field.label }}
            <select
              v-if="field.options.length"
              :aria-label="t.name + ' ' + field.label.toLowerCase()"
              :value="field.selected"
              @change="a.details[field.key] = ($event.target as HTMLSelectElement).value"
            >
              <option value="">Choose…</option>
              <option v-for="n in field.options" :key="n">{{ n }}</option>
            </select>
            <input
              v-else
              :aria-label="t.name + ' ' + field.label.toLowerCase()"
              v-model="a.details[field.key]"
            />
          </label>
        </div>
        <small v-if="t.name === 'Duergar Weapon Training' && racialGift(a, 'Equipment')?.talent">
          Equipment catalog · {{ racialGift(a, 'Equipment')?.talent }}
        </small>
        <template v-if="['Craftsman', 'Tinkerer'].includes(t.name)">
          <small>Mark skills that always involve stone or metal. Add specialties in Skills.</small>
          <label v-for="s in crafts" :key="s.id" class="check">
            <input
              type="checkbox"
              v-model="a.details[racialKey(t.name, s.id)]"
              true-value="yes"
              false-value=""
            />
            {{ s.name }}
          </label>
        </template>
        <small v-if="t.name === 'Heart of the Sea'">
          Swim and Profession (sailor) are class skills with +2. Twice normal breath. +4 concentration
          underwater.
        </small>
      </div>
      <div class="line" v-for="(name, i) in report.inactive" :key="i">
        <small role="alert">{{ name }} · inactive or conflicting replacement</small>
        <button type="button" :aria-label="'Remove inactive ' + name" @click="remove(name, true)">
          Remove
        </button>
      </div>
      <label v-if="report.active.includes('Dual Talent')">
        Second ability
        <select v-model="a.details['Dual Talent']">
          <option
            v-for="key in abilities"
            :disabled="a.ancestry?.modifiers.some((m) => m.target === key)"
          >
            {{ key }}
          </option>
        </select>
      </label>
      <template v-if="!dwarven(a) && fey(a)">
        <label v-for="i in [1, 2]">
          Fey Thoughts class skill {{ i }}
          <select v-model="a.details['Fey skill ' + i]">
            <option value="">Choose…</option>
            <option v-for="s in feySkills" :disabled="s === a.details['Fey skill ' + (3 - i)]">
              {{ s }}
            </option>
          </select>
        </label>
        <label v-if="a.ancestry?.name === 'Human' || report.active.includes('Fey Magic')">
          Fey Magic terrain and druid spells
          <textarea v-model="a.details['Fey magic']" />
        </label>
      </template>
      <template v-if="report.uses.length">
        <h3>Daily abilities</h3>
        <div v-for="p in report.uses" :key="p.key" class="line daily">
          <div>
            <b>{{ p.name }}</b>
            <small>{{ p.detail }}</small>
          </div>
          <span>{{ p.current }} / {{ p.max }}</span>
          <button
            type="button"
            :aria-label="(p.current ? 'Use ' : 'Restore ') + p.name"
            @click="a.nums[p.key] = p.current ? p.current - 1 : p.max"
          >
            {{ p.current ? 'Use' : 'Restore' }}
          </button>
        </div>
      </template>
      <details v-if="report.rows.length" :key="a.ancestry.name" :open="detailedAncestry(a)">
        <summary>Base abilities · {{ report.rows.filter((r) => !r.replacedBy).length }} active</summary>
        <div v-for="row in report.rows" :key="row.name" class="base">
          <template v-if="row.replacedBy">
            <s>{{ row.name }}</s>
            · Replaced by {{ row.replacedBy }}
          </template>
          <template v-else>
            <b>{{ row.name }}</b>
            {{ row.description }}
          </template>
        </div>
      </details>
    </template>
  </div>
</template>
<style scoped>
.alternate,
.base,
.daily {
  border-bottom: 1px solid var(--line);
  padding: 0.42rem 0;
  overflow-wrap: anywhere;
}
.alternate b,
.daily div {
  flex: 1;
  min-width: 0;
}
.daily span {
  white-space: nowrap;
}
.base s {
  color: var(--muted);
}
.alternate p {
  margin: 0.25rem 0;
}
</style>
