<script setup lang="ts">
import { computed } from 'vue'
import { type Actor, remove, wikiLink } from './model.ts'
import {
  short,
  formOptions,
  planar,
  regenerationOptions,
  activeForms,
  advancedForm,
  type Feature,
} from './companionForms.ts'
import { addForm, freeForms, formAllowed } from './roster.ts'
import spheres from './spheresData.json'
import type { companionStats } from './companions.ts'
const props = defineProps<{
  a: Actor
  c: Actor
  p: ReturnType<typeof companionStats>
  cards: Actor[]
  unassigned: { name: string; id: string }[]
}>()
const learned = computed(() =>
  props.c.features.filter((f) => !f.archived && f.category === 'Companion talent'),
)
const active = computed(() => activeForms(props.a, props.c, props.cards))
const remaining = computed(
  () => freeForms(props.c) - learned.value.filter((f) => !f.choices?.Purchase).length,
)
const free = computed(() =>
  remaining.value > 0
    ? Object.keys(spheres.Conjuration.talents).filter(
        (n) => formAllowed(props.c, n, true) && advancedForm(props.a, props.c, n, active.value),
      )
    : [],
)
const paid = computed(() =>
  props.c.details.Source === 'Leadership'
    ? []
    : props.unassigned.filter(
        (f) =>
          formAllowed(props.c, f.name, false) && advancedForm(props.a, props.c, f.name, active.value),
      ),
)
function choose(event: Event) {
  const el = event.target as HTMLSelectElement
  const purchase = paid.value.find((f) => f.id === el.value)
  const name = purchase?.name || el.value
  el.value = ''
  if (!purchase && !free.value.includes(name)) return
  addForm(props.c, name, purchase?.id)
}
function release(f: Feature) {
  if (f.choices?.Purchase) props.a.details['Grant: assign ' + f.choices.Purchase] = 'manual'
  remove(props.c, 'features', f.id)
}
function set(f: Feature, key: string, e: Event) {
  f.choices = { ...f.choices, [key]: (e.target as HTMLSelectElement).value }
}
</script>
<template>
  <div class="formPicks">
    <label v-if="remaining > 0 || paid.length">
      Companion talent · {{ Math.max(0, remaining) }} free
      <select aria-label="Companion talent" value="" @change="choose">
        <option value="" disabled>Choose a talent…</option>
        <optgroup label="Free selection" v-if="free.length">
          <option v-for="n in free">{{ n }}</option>
        </optgroup>
        <optgroup label="Learned on hero" v-if="paid.length">
          <option v-for="f in paid" :value="f.id">{{ f.name }}</option>
        </optgroup>
      </select>
    </label>
    <small v-else-if="c.details.Source === 'Leadership'">
      Strange Bedfellows · additional form available in place of a feat with GM approval.
    </small>
    <small v-else>Additional form and type talents come from Conjuration purchases in Spheres.</small>
    <div class="line wrap" v-for="f in learned" :key="f.id">
      <div>
        <a v-if="wikiLink(f.wiki)" :href="wikiLink(f.wiki)" target="_blank" rel="noopener">
          {{ f.name }}
        </a>
        <b v-else>{{ f.name }}</b>
        <small>
          {{ f.choices?.Purchase ? 'Assigned' : 'Free' }}{{ active.includes(f) ? '' : ' · inactive' }}
        </small>
      </div>
      <small v-if="short(f) === 'Altered Size' && p.sizeSummary">Size · {{ p.sizeSummary }}</small>
      <template v-for="list in [formOptions(a, c, f, active)]">
        <label
          v-if="
            list.length &&
            !(short(f) === 'Planar Creature' && learned.find((t) => t.name === f.name) !== f)
          "
        >
          {{ short(f) }} choice
          <select
            :aria-label="short(f) + ' choice'"
            :value="f.choices?.Option || ''"
            @change="set(f, 'Option', $event)"
          >
            <option value="">Choose…</option>
            <option v-for="n in list">{{ n }}</option>
          </select>
        </label>
      </template>
      <template
        v-if="short(f) === 'Planar Creature' && learned.filter((t) => t.name === f.name).length === 1"
      >
        <label v-for="k in ['Benefit', 'Second']">
          {{ k }}
          <select :value="f.choices?.[k] || ''" @change="set(f, k, $event)">
            <option value="">Choose…</option>
            <option
              v-for="n in planar.filter(
                (n) => n !== f.choices?.[k === 'Benefit' ? 'Second' : 'Benefit'],
              )"
            >
              {{ n }}
            </option>
          </select>
        </label>
      </template>
      <template v-if="short(f) === 'Regenerating Companion'">
        <label v-for="k in ['First', 'Second']">
          {{ k }} damage type
          <select :value="f.choices?.[k] || ''" @change="set(f, k, $event)">
            <option value="">Choose…</option>
            <option
              v-for="n in regenerationOptions(active).filter(
                (n) => n !== f.choices?.[k === 'First' ? 'Second' : 'First'],
              )"
            >
              {{ n }}
            </option>
          </select>
        </label>
        <label class="check">
          <input type="checkbox" true-value="yes" false-value="" v-model="c.details.Suppressed" />
          Regeneration suppressed
        </label>
      </template>
      <label v-if="short(f) === 'Draconic Creature'">
        Breath shape
        <select :value="f.choices?.Shape || ''" @change="set(f, 'Shape', $event)">
          <option value="">Choose…</option>
          <option>30 ft cone</option>
          <option>60 ft line</option>
        </select>
      </label>
      <label v-if="short(f) === 'Monstrous Attacks' || f.choices?.Option === 'Bleed'">
        Natural attack
        <select :value="f.choices?.Attack || ''" @change="set(f, 'Attack', $event)">
          <option value="">Choose…</option>
          <option v-for="n in p.natural">{{ n }}</option>
        </select>
      </label>
      <button class="plain" :aria-label="'Remove ' + f.name" @click="release(f)">Remove</button>
    </div>
    <label v-if="active.some((f) => short(f) === 'Raging Companion')" class="check">
      <input type="checkbox" v-model="c.details.Rage" true-value="yes" false-value="" />
      Raging
    </label>
    <label v-if="active.some((f) => short(f) === 'Empower Familiar')" class="check">
      <input type="checkbox" v-model="c.details.Empower" true-value="yes" false-value="" />
      Empowered familiar
    </label>
    <label v-if="active.some((f) => short(f) === 'Swarm Companion')">
      Swarm size
      <select v-model="c.details.Swarm">
        <option>Tiny</option>
        <option v-if="p.scale >= 10">Diminutive</option>
        <option v-if="p.scale >= 15">Fine</option>
      </select>
    </label>
  </div>
</template>
<style scoped>
.formPicks {
  display: grid;
  gap: 8px;
  margin: 10px 0;
}
.line {
  align-items: center;
  border-top: 1px solid var(--line);
  padding-top: 6px;
}
.line button {
  margin-left: auto;
}
</style>
