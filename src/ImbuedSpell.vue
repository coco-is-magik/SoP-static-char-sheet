<script setup lang="ts">
import { computed } from 'vue'
import type { Actor } from './model.ts'
import {
  apparatusLinks,
  apparatusPowers,
  apparatusPower,
  apparatusSchema,
  apparatusExamples,
  exampleUrl,
  choiceCount,
  sphereTalents,
} from './apparatus.ts'
import { complexityLimit, type oathLedger } from './oathLedger.ts'

const props = defineProps<{
  boon: Actor['oathBoons'][number]
  result: ReturnType<typeof oathLedger>['boons'][number]
  level: number
}>()
const setup = computed(() => props.boon.apparatus)
const power = computed(() => apparatusPower(setup.value?.power || ''))
const limit = computed(() => complexityLimit(props.level, true))
const choices = computed(() =>
  power.value && setup.value ? choiceCount(power.value, props.level, setup.value.increase) : 0,
)
const report = computed(() => props.result.apparatus)
const groups = [...new Set(apparatusPowers.map((p) => p.sphere))].sort().map((sphere) => ({
  sphere,
  powers: apparatusPowers.filter((p) => p.sphere === sphere),
}))
const talents = computed(() =>
  power.value
    ? Object.keys(sphereTalents(power.value.sphere)).filter(
        (name) =>
          name !== power.value?.includedTalent && !setup.value?.talents.some((t) => t.name === name),
      )
    : [],
)
const selectedExample = computed(() => exampleUrl(props.boon.choice))
function choose(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  if (value) props.boon.apparatus = apparatusSchema.parse({ power: value })
  else delete props.boon.apparatus
}
function setChoice(index: number, event: Event) {
  const a = setup.value
  if (!a) return
  // Save blank earlier choices as strings even when filled out of order.
  while (a.choices.length <= index) a.choices.push('')
  a.choices[index] = (event.target as HTMLSelectElement).value
}
function example(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  if (value !== props.boon.choice) delete props.boon.complexity
  props.boon.choice = value
}
function addTalent(event: Event) {
  const input = event.target as HTMLSelectElement
  if (talents.value.includes(input.value))
    setup.value?.talents.push({ name: input.value, advanced: false, spellPoints: 0 })
  input.value = ''
}
function complexity(event: Event) {
  const input = event.target as HTMLInputElement
  if (input.value === '') delete props.boon.complexity
  else if (Number.isSafeInteger(input.valueAsNumber) && input.valueAsNumber >= 0)
    props.boon.complexity = input.valueAsNumber
}
function adjustment(event: Event) {
  const el = event.target as HTMLInputElement
  if (!setup.value) return
  if (!el.value) setup.value.adjustment = 0
  else if (Number.isSafeInteger(el.valueAsNumber)) setup.value.adjustment = el.valueAsNumber
}
</script>
<template>
  <div class="apparatus">
    <div class="line wrap">
      <a :href="apparatusLinks.craft" target="_blank" rel="noopener">Craft Apparatus ↗</a>
      <a :href="apparatusLinks.complexity" target="_blank" rel="noopener">Complexity rules ↗</a>
      <a :href="apparatusLinks.powers" target="_blank" rel="noopener">Item base powers ↗</a>
    </div>
    <small>
      Choose one constant effect over your body with GM approval. Its caster level equals your character
      level. No minimum CL applies. You can change the effect at level-up.
    </small>
    <small>
      Each power shows its starting complexity, including duration. You can preview powers above your
      cap.
    </small>
    <label>
      Apparatus power
      <select aria-label="Apparatus power" :value="setup?.power || ''" @change="choose">
        <option value="">Custom or published example</option>
        <optgroup v-for="group in groups" :key="group.sphere" :label="group.sphere">
          <option v-for="p in group.powers" :key="p.name" :value="p.name">
            {{ p.name }} · {{ p.initial
            }}{{ p.initial > limit ? ' (over by ' + (p.initial - limit) + ')' : '' }}
          </option>
        </optgroup>
      </select>
    </label>
    <div class="total" aria-live="polite">
      <strong>CL {{ level }} · complexity {{ result.complexity ?? '—' }} / {{ limit }}</strong>
      <small v-if="report">
        {{
          report.parts.map((p, i) => p.label + ' ' + (i && p.value > 0 ? '+' : '') + p.value).join(' · ')
        }}
      </small>
      <small v-if="result.complexity && result.complexity > limit" class="danger">
        Over the cap by {{ result.complexity - limit }}. Effect inactive until it fits.
      </small>
      <small v-else-if="result.complexity">{{ limit - result.complexity }} complexity remaining</small>
      <small>Cap of 2 + half your level, rounded down (minimum 3).</small>
    </div>
    <template v-if="setup && power && report">
      <div class="line wrap">
        <a :href="report.powerUrl" target="_blank" rel="noopener">{{ power.sphere }} item rules ↗</a>
        <a :href="report.effectUrl" target="_blank" rel="noopener">{{ power.name }} ↗</a>
      </div>
      <small>{{ power.help }}</small>
      <small v-if="boon.modifiers.length">
        Review Additional modifiers below. Saved modifiers also apply to this power.
      </small>
      <small v-if="report.detail !== power.help && !report.issue">
        <strong>{{ report.detail }}</strong>
      </small>
      <label v-if="power.range !== 'personal'" class="check">
        <input type="checkbox" v-model="setup.personal" />
        Reduce {{ power.range }} range to personal (−{{ power.range === 'close' ? 2 : 1 }})
      </label>
      <div v-if="power.field || power.increase" class="fields">
        <label v-if="power.binaryIncrease" class="check">
          <input type="checkbox" v-model="setup.increase" :true-value="1" :false-value="0" />
          {{ power.increase }} (+1 complexity)
        </label>
        <label v-else-if="power.increase">
          {{ power.increase }}
          <select v-model="setup.increase" :aria-label="power.increase">
            <option
              v-for="n in Math.min(30, Math.max(limit, setup.increase)) + 1"
              :key="n"
              :value="n - 1"
            >
              {{ n - 1 }} · +{{ n - 1 }}
            </option>
          </select>
        </label>
        <label v-for="n in choices" :key="n">
          {{ power.field }}{{ choices > 1 ? ' ' + n : '' }}
          <select
            :aria-label="power.field + (choices > 1 ? ' ' + n : '')"
            :value="setup.choices[n - 1] || ''"
            @change="setChoice(n - 1, $event)"
          >
            <option value="">Choose…</option>
            <option
              v-for="o in power.options"
              :key="o"
              :disabled="
                power.name === 'Continual restore' &&
                o !== 'Other eligible effect' &&
                setup.choices[n - 1] !== o &&
                setup.choices.slice(0, choices).includes(o)
              "
            >
              {{ o }}
            </option>
          </select>
        </label>
      </div>
      <details>
        <summary>Talents and complexity adjustments · {{ setup.talents.length }}</summary>
        <small>
          Use compatible talents only. Check the item rules for special costs. Advanced talents require
          access, their prerequisite talents and sufficient CL. Extend duration with complexity steps
          only.
        </small>
        <div class="extra" v-for="(t, i) in setup.talents" :key="t.name">
          <a v-if="report.talents[i].url" :href="report.talents[i].url" target="_blank" rel="noopener">
            {{ t.name }} ↗
          </a>
          <b v-else>{{ t.name }}</b>
          <label class="check">
            <input type="checkbox" v-model="t.advanced" />
            Advanced (+2 instead of +1)
          </label>
          <label>
            Additional spell points
            <select v-model="t.spellPoints">
              <option
                v-for="n in Math.min(30, Math.max(limit, t.spellPoints)) + 1"
                :value="n - 1"
                :key="n"
              >
                {{ n - 1 }} · +{{ n - 1 }}
              </option>
            </select>
          </label>
          <button type="button" class="plain" @click="setup.talents.splice(i, 1)">
            Remove {{ t.name }}
          </button>
        </div>
        <label>
          Add {{ power.sphere }} talent
          <select value="" aria-label="Add apparatus talent" @change="addTalent">
            <option value="">Choose a talent…</option>
            <option v-for="t in talents" :key="t">{{ t }}</option>
          </select>
        </label>
        <label>
          GM-approved complexity adjustment
          <input
            type="number"
            step="1"
            :value="setup.adjustment"
            @input="adjustment"
            @blur="($event.target as HTMLInputElement).value = String(setup.adjustment)"
          />
        </label>
        <small>
          Use a signed difference for special costs or unique changes. A drawback-equivalent limitation
          reduces complexity by 1. Minimum total 1.
        </small>
        <label v-if="setup.adjustment">
          Reason for adjustment
          <input v-model="setup.reason" />
        </label>
        <small v-if="setup.talents.length">
          Record any extra stat changes under Additional modifiers.
        </small>
      </details>
    </template>
    <template v-else>
      <label>
        Published apparatus example
        <select
          aria-label="Published apparatus example"
          :value="selectedExample ? boon.choice : ''"
          @change="example"
        >
          <option value="">Browse examples…</option>
          <option v-for="n in apparatusExamples" :key="n">{{ n }}</option>
        </select>
      </label>
      <a :href="selectedExample || apparatusLinks.examples" target="_blank" rel="noopener">
        {{ selectedExample ? boon.choice : 'Apparatus examples' }} ↗
      </a>
      <small>
        Use an example as a starting point. Confirm that it works on your body and enter the complexity
        agreed with your GM. The item's printed CL and price do not set this value.
      </small>
      <div class="fields">
        <label>
          Apparatus effect
          <input aria-label="Apparatus effect" v-model="boon.choice" placeholder="Name your effect" />
        </label>
        <label>
          Complexity
          <input
            aria-label="Complexity"
            type="number"
            min="1"
            :max="limit"
            :value="boon.complexity"
            @input="complexity"
            @blur="($event.target as HTMLInputElement).value = String(boon.complexity ?? '')"
          />
        </label>
      </div>
    </template>
    <details>
      <summary>How to build an effect</summary>
      <p>
        Start with a sphere’s item base power at complexity 1. An apparatus needs an hours-long effect.
        Each step from rounds to minutes, then 10 minutes, then hours adds 2. The picker includes those
        steps.
      </p>
      <p>
        Continual cure and restore start at 6. Temporary hit points cannot be continuous. For a power
        with special duration or targeting, check the item rules with your GM and use a custom effect.
      </p>
      <p>
        Use Additional modifiers for changes the sheet does not apply. Review saved modifiers when
        switching powers.
      </p>
    </details>
    <small>
      <a :href="result.url" target="_blank" rel="noopener">Imbued Spell ↗</a>
      · Cannot be dispelled. Suppress it like a magic item.
    </small>
  </div>
</template>
<style scoped>
.apparatus,
.extra,
.fields {
  display: grid;
  gap: 0.5rem;
  grid-template-columns: minmax(0, 1fr);
}
.fields {
  grid-template-columns: repeat(auto-fit, minmax(min(10rem, 100%), 1fr));
}
.apparatus :is(select, input:not([type='checkbox'])) {
  width: 100%;
  min-width: 0;
}
.apparatus :is(label, details) {
  min-width: 0;
}
.total {
  border-left: 3px solid var(--teal);
  padding-left: 0.65rem;
}
.total small {
  display: block;
}
.extra {
  border-block-start: 1px solid var(--line);
  padding-block: 0.5rem;
}
summary {
  cursor: pointer;
}
</style>
