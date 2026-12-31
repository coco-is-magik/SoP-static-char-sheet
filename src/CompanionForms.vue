<script setup lang="ts">
import { computed, shallowReactive } from 'vue'
import { trainingActor } from './cardTraining.ts'
import { archetypeTrades } from './companionArchetypes.ts'
import Tradition from './Tradition.vue'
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
  cards: Actor[]
  p: ReturnType<typeof companionStats>
  unassigned: { name: string; id: string }[]
}>()
const learned = computed(() =>
  props.c.features.filter((f) => !f.archived && f.category === 'Companion talent'),
)
const active = computed(() => learned.value.filter((f) => !props.p.inactiveForms[f.id]))
const slots = computed(() => freeFormSlots(props.c, props.a, props.cards))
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
        (n) =>
          formAllowed(props.c, n, true, props.a, props.cards) &&
          advancedForm(props.a, props.c, n, active.value),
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
const battle = 'Battle Creature (form)'
const training = computed(() =>
  props.c.details.Source === 'Conjuration' && props.p.training
    ? shallowReactive(trainingActor(props.c, props.p.training))
    : undefined,
)
const paidBattle = computed(() => paid.value.find((f) => f.name === battle))
const offerTrade = computed(
  () =>
    props.p.training?.practitioner !== undefined &&
    archetypeTrades(props.c).canBattle &&
    !archetypeTrades(props.c).battle,
)
function choose(event: Event) {
  const el = event.target as HTMLSelectElement
  select(el.value)
  el.value = ''
}
function select(value: string) {
  const purchase = paid.value.find((f) => f.id === value)
  const name = purchase?.name || value
  if (!purchase && !free.value.includes(name)) return
  // An assignment chosen through the dropdown should repair the same
  // saved row as its inline Link button, keeping the selected direction.
  const saved = learned.value.find((f) => f.name === name && props.p.inactiveForms[f.id] && canRelink(f))
  if (saved) relink(saved, purchase?.id || '')
  else addForm(props.c, name, purchase?.id, props.a, props.cards)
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
    <section
      v-if="
        training &&
        (p.training?.martial ||
          p.training?.practitioner !== undefined ||
          p.battleForms ||
          c.details['Martial tradition'])
      "
      class="battleTraining"
    >
      <template v-if="p.training?.martial">
        <Tradition
          :a="training"
          kind="Combat"
          :none-label="p.battleForms === 2 ? 'Keep all martial weapon proficiencies' : undefined"
        />
        <small v-if="p.battleForms === 2">
          Battle Creature 2/2 · Choose a tradition in place of proficiency with all martial weapons. Keep
          simple weapons and fighter level {{ p.hd }} for prerequisites.
        </small>
      </template>
      <template v-else>
        <strong>Martial tradition · Battle Creature {{ p.battleForms }}/2</strong>
        <small v-if="c.details['Martial tradition']" role="status">
          Saved tradition inactive · {{ c.details['Martial tradition'] }}
        </small>
        <small>
          <a href="https://spheresofpower.wikidot.com/conjuration#toc33" target="_blank" rel="noopener">
            Battle Creature
          </a>
          grants simple weapons on the first pick. The second unlocks a martial tradition or proficiency
          with all martial weapons.
        </small>
        <small v-if="offerTrade">Use the base attack exchange above for one bonus pick.</small>
        <div class="line wrap" v-if="free.includes(battle) || paidBattle">
          <button type="button" v-if="free.includes(battle)" @click="select(battle)">
            Use free pick for Battle Creature
          </button>
          <button type="button" v-if="paidBattle" @click="select(paidBattle.id)">
            Assign purchased Battle Creature
          </button>
        </div>
        <small v-else-if="!offerTrade || !p.battleForms">
          Learn Battle Creature in the hero’s Conjuration sphere, then assign it here.
        </small>
      </template>
    </section>
    <small v-if="slots.missingMage">Mage requires Magical Companion as its free pick.</small>
    <small v-if="slots.missingDragon">
      Draconic Debtor requires Draconic Creature as its free pick.
    </small>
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
        v-if="slots.missingDragon && short(f) === 'Draconic Creature' && f.choices?.Purchase"
        @click="relink(f, '')"
      >
        Use Draconic Debtor’s free pick
      </button>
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
.battleTraining {
  display: grid;
  gap: 0.35rem;
  grid-template-columns: minmax(0, 1fr);
  border-left: 3px solid var(--teal);
  padding-left: 0.7rem;
  overflow-wrap: anywhere;
}
.battleTraining .line {
  border: 0;
  padding-top: 0;
}
.battleTraining .line button {
  margin-left: 0;
}
.battleTraining :deep(h3) {
  margin: 0;
}
.formPicks {
  grid-template-columns: minmax(0, 1fr);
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
