<script setup lang="ts">
import { computed } from 'vue'
import { type Actor, remove, wikiLink } from './model.ts'
import {
  short,
  formOptions,
  planar,
  regenerationOptions,
  advancedForm,
  type Feature,
} from './companionForms.ts'
import { addForm, freeFormSlots, formAllowed, archInvalid } from './roster.ts'
import spheres from './spheresData.json'
import type { companionStats } from './companions.ts'
const props = defineProps<{
  a: Actor
  c: Actor
  p: ReturnType<typeof companionStats>
  unassigned: { name: string; id: string }[]
}>()
const learned = computed(() =>
  props.c.features.filter((f) => !f.archived && f.category === 'Companion talent'),
)
const active = computed(() => learned.value.filter((f) => !props.p.inactiveForms[f.id]))
const slots = computed(() => freeFormSlots(props.c))
const remaining = computed(() => slots.value.remaining)
function canRelink(f: Feature) {
  return (
    !archInvalid(props.c, f.name) &&
    advancedForm(props.a, props.c, f.name, active.value) &&
    !slots.value.allowed.has(f.id)
  )
}
function replacement(f: Feature) {
  if (props.c.details.Source !== 'Conjuration' || !canRelink(f)) return
  return props.unassigned.find((p) => p.name === f.name)
}
function relink(f: Feature, purchase = replacement(f)?.id) {
  if (purchase === undefined || (!purchase && !slots.value.accepts(f.name))) return
  if (f.choices?.Purchase) props.a.details['Grant: assign ' + f.choices.Purchase] = 'manual'
  f.choices = { ...f.choices, Purchase: purchase }
}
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
  // An assignment chosen through the dropdown should repair the same
  // saved row as its inline Link button, keeping the selected direction.
  const saved = learned.value.find((f) => f.name === name && props.p.inactiveForms[f.id] && canRelink(f))
  if (saved) relink(saved, purchase?.id || '')
  else addForm(props.c, name, purchase?.id)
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
    <div class="line wrap" v-for="f in p.bonusForms" :key="f.id">
      <a :href="f.wiki" target="_blank" rel="noopener">{{ f.name }}</a>
      <small>Bonus · {{ f.source }}</small>
    </div>
    <small v-if="slots.missingMage">Mage requires Magical Companion as its free pick.</small>
    <label v-if="free.length || paid.length">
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
          {{ f.choices?.Purchase ? 'Assigned' : 'Free' }}
        </small>
      </div>
      <button
        v-if="slots.missingMage && short(f) === 'Magical Companion' && f.choices?.Purchase"
        @click="relink(f, '')"
      >
        Use Mage’s free pick
      </button>
      <template v-if="p.inactiveForms[f.id]">
        <small class="reason" role="status">Inactive · {{ p.inactiveForms[f.id] }}</small>
        <button v-if="replacement(f)" @click="relink(f)">Link purchased {{ short(f) }}</button>
        <button
          v-if="
            f.choices?.Purchase &&
            slots.accepts(f.name) &&
            canRelink(f) &&
            !(slots.missingMage && short(f) === 'Magical Companion')
          "
          @click="relink(f, '')"
        >
          Use free pick
        </button>
      </template>
      <template v-else-if="short(f) === 'Altered Size' || short(f) === 'Greater Altered Size'">
        <small v-if="p.sizeSummary">Size · {{ p.sizeSummary }}</small>
        <small v-if="p.sizeNotes[f.id]" class="reason" role="status">{{ p.sizeNotes[f.id] }}</small>
        <small v-else-if="!p.sizeSummary">
          Choose a base form and check the companion’s progression to calculate size.
        </small>
      </template>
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
.reason {
  flex-basis: 100%;
  overflow-wrap: anywhere;
  color: var(--ink);
}
.line button {
  margin-left: auto;
}
</style>
