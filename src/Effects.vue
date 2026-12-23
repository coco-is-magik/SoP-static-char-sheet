<script setup lang="ts">
import { computed, ref } from 'vue'
import { Activity, Clock, Scale } from 'lucide-vue-next'
import { type Actor, add, load } from './model.ts'
import {
  advance,
  maintain,
  contributions,
  describe,
  duration,
  energized,
  running,
  type Effect,
} from './effects.ts'
import Rows from './Rows.vue'
import Panel from './Panel.vue'
import Modifiers from './Modifiers.vue'
const props = defineProps<{ a: Actor }>()
const cl = ref(
  Number(props.a.spheres.find((s) => s.name.toLowerCase() === 'enhancement')?.cl) ||
    Number(props.a.details['Caster level']) ||
    1,
)
const count = ref(1),
  unit = ref(1),
  message = ref('')
const entries = computed(() => contributions(props.a).filter((m) => !m.ancestryAbility))
const burden = computed(() => load(props.a))
const valid = (n: number) => Number.isSafeInteger(n) && n > 0
function tick(n: number) {
  const a = props.a
  const before = a.conditions.filter(running).length
  a.conditions = advance(a, n)
  message.value = `Advanced ${n} rounds · ${before - a.conditions.filter(running).length} expired`
}
function toggle(e: Effect) {
  e.active = !e.active
}
function setTime(e: Effect, event: Event) {
  const input = event.target as HTMLInputElement
  if (input.value === '') e.rounds = ''
  else if (valid(input.valueAsNumber)) e.rounds = input.valueAsNumber
  else input.value = String(e.rounds)
}
</script>
<template>
  <div class="columns">
    <div class="stack">
      <Panel title="Active effects" :icon="Activity">
        <p v-if="!a.conditions.length">
          Add an effect to track a spell, condition or ongoing bonus. Changes apply only to this
          character.
        </p>
        <p v-if="a.conditions.filter((e) => running(e) && e.concentrating).length > 1" role="alert">
          Multiple concentration effects. Check which you can maintain.
        </p>
        <Rows :a="a" k="conditions" label="effect">
          <template #summary="{ i }">
            <small>{{ duration(a.conditions[i]) }} · {{ a.conditions[i].source }}</small>
            <small>{{ a.conditions[i].modifiers.map(describe).join(' · ') }}</small>
          </template>
          <template #after="{ i }">
            <button
              v-if="
                running(a.conditions[i]) &&
                !a.conditions[i].concentrating &&
                a.conditions[i].rounds !== ''
              "
              :aria-label="'Next round for ' + a.conditions[i].name"
              @click="a.conditions = advance(a, 1, a.conditions[i].id)"
            >
              −1 rd
            </button>
            <button
              :aria-label="(running(a.conditions[i]) ? 'End ' : 'Start ') + a.conditions[i].name"
              :disabled="a.conditions[i].rounds === 0"
              @click="toggle(a.conditions[i])"
            >
              {{ running(a.conditions[i]) ? 'End' : 'Start' }}
            </button>
          </template>
          <template #default="{ i }">
            <template v-for="e in [a.conditions[i]]">
              <label>
                Source
                <input v-model="e.source" list="sources" placeholder="Spell, ability, caster…" />
              </label>
              <label class="check">
                <input type="checkbox" v-model="e.concentrating" @change="e.rounds = ''" />
                Requires concentration
              </label>
              <template v-if="e.concentrating">
                <label>
                  Rounds after spending 1 SP (zero disables)
                  <input
                    type="number"
                    min="0"
                    :value="e.extend"
                    @change="
                      (event) => {
                        const input = event.target as HTMLInputElement
                        if (input.validity.valid && Number.isSafeInteger(input.valueAsNumber))
                          e.extend = input.valueAsNumber
                        else input.value = String(e.extend)
                      }
                    "
                  />
                </label>
                <button
                  v-if="e.extend && running(e)"
                  :disabled="a.sp < 1"
                  @click="Object.assign(a, maintain(a, e.id))"
                >
                  Spend 1 SP · continue {{ e.extend }} rounds
                </button>
              </template>
              <label v-else>
                Rounds remaining · blank until ended
                <input type="number" min="1" :value="e.rounds" @change="setTime(e, $event)" />
              </label>
              <Modifiers :list="e.modifiers" :a="a" />
            </template>
          </template>
        </Rows>
        <datalist id="sources"><option v-for="f in a.features" :value="f.name" /></datalist>
      </Panel>
      <Panel title="Game time" :icon="Clock">
        <p>Only running timers on this character advance. Concentration continues until ended.</p>
        <div class="line wrap">
          <button @click="tick(1)">Next round</button>
          <button @click="tick(10)">+1 minute</button>
          <button @click="tick(100)">+10 minutes</button>
        </div>
        <div class="fields">
          <label>
            Advance by
            <input type="number" min="1" v-model.number="count" />
          </label>
          <label>
            Unit
            <select v-model="unit">
              <option :value="1">Rounds</option>
              <option :value="10">Minutes</option>
              <option :value="600">Hours</option>
              <option :value="14400">Days</option>
            </select>
          </label>
        </div>
        <button :disabled="!valid(count) || !valid(count * unit)" @click="tick(count * unit)">
          Advance time
        </button>
        <p role="status">{{ message }}</p>
      </Panel>
    </div>
    <div class="stack">
      <Panel title="Load & concentration" :icon="Scale">
        <h3 aria-live="polite">
          {{ burden.carried }} lb · {{ burden.category }} · {{ burden.thresholds.join(' / ') }} lb
        </h3>
        <p>
          Energize Body · carrying capacity only. End concentration or spend 1 SP in the effect to
          continue for one minute per caster level.
        </p>
        <label>
          Caster level
          <input v-model.number="cl" type="number" min="1" max="1000" />
        </label>
        <button
          class="primary"
          :disabled="!valid(cl) || cl > 1000"
          @click="add(a, 'conditions', energized(cl))"
        >
          Concentrate · Energize Body
          <span v-if="valid(cl) && cl <= 1000">×{{ energized(cl).modifiers[0].value }}</span>
        </button>
      </Panel>
      <Panel title="Modifier sources" :icon="Activity">
        <p>
          Before manual overrides. Highest positive typed bonus per target wins, except dodge,
          circumstance and untyped. Penalties combine. Capacity multiplies.
        </p>
        <p v-if="!entries.length">No additional modifiers.</p>
        <p v-for="m in entries">
          <strong>{{ m.source }}</strong>
          · {{ describe(m) }}
          <b v-if="m.suppressed">· Suppressed</b>
        </p>
      </Panel>
    </div>
  </div>
</template>
