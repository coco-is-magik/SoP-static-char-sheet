<script setup lang="ts">
import { computed, ref } from 'vue'
import { Activity, Brain, Clock, ExternalLink } from 'lucide-vue-next'
import { type Actor, remove, add, effectiveGear } from './model.ts'
import { sizes } from './presets.ts'
import { modes, minimumCL, lightenSummary } from './lighten.ts'
import { cardTitle, tickSummon } from './roster.ts'
import { advance, maintain, describe, duration, running, type Effect } from './effects.ts'
import Rows from './Rows.vue'
import Panel from './Panel.vue'
import { has, castingChoices, sphereLevel } from './progression.ts'
import { knownSpheres } from './play.ts'
import { permanent } from './oaths.ts'
import StrainTracker from './StrainTracker.vue'
import Modifiers from './Modifiers.vue'
const props = defineProps<{ a: Actor; companions?: Actor[] }>()
const selected = ref('')
const cards = computed(() => props.companions?.filter((c) => !c.details.Parked) ?? [])
const target = computed(() => cards.value.find((c) => c.id === selected.value) ?? props.a)
const count = ref(1),
  unit = ref(1),
  message = ref('')
const valid = (n: number) => Number.isSafeInteger(n) && n > 0
const records = ref<InstanceType<typeof Rows>[]>([])
function addLighten() {
  const a = target.value
  const level = sphereLevel(a, 'Enhancement')
  const cl = valid(level) && level <= 1000 ? level : 1
  const id = add(a, 'conditions', {
    name: 'Lighten',
    source: 'Enhancement',
    concentrating: true,
    extend: cl * 10,
    lighten: { itemId: '', cl, size: 'Small', mode: 'Half' },
  })
  records.value[0]?.edit(id)
}
function setCL(e: Effect, event: Event) {
  if (!e.lighten) return
  const input = event.target as HTMLInputElement
  const cl = input.valueAsNumber
  if (!valid(cl) || cl > 1000) {
    input.value = String(e.lighten.cl)
    return
  }
  if (e.extend === 10 * e.lighten.cl) e.extend = 10 * cl
  e.lighten.cl = cl
}
function tick(n: number) {
  let expired = 0
  for (const actor of [props.a, ...cards.value]) {
    if (actor !== props.a) tickSummon(actor, n)
    const before = actor.conditions.filter(running).length
    if (before) actor.conditions = advance(actor, n)
    expired += before - actor.conditions.filter(running).length
  }
  message.value = `Advanced ${n} rounds · ${expired} expired`
}
function toggle(e: Effect) {
  if (running(e)) remove(target.value, 'conditions', e.id)
  else e.active = true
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
        <label v-if="cards.length">
          Effect target
          <select aria-label="Effect target" v-model="selected">
            <option value="">{{ a.name || 'Player character' }} · PC</option>
            <option v-for="c in cards" :key="c.id" :value="c.id">
              {{ cardTitle(c, companions!.indexOf(c)) }} · {{ c.details.Source }}
            </option>
          </select>
        </label>
        <template v-for="a in [target]" :key="a.id">
          <p v-if="!a.conditions.length">
            Add an effect to track a spell, condition or ongoing bonus. Changes apply only to this
            character.
          </p>
          <p v-if="a.conditions.filter((e) => running(e) && e.concentrating).length > 1" role="alert">
            Multiple concentration effects. Check which you can maintain.
          </p>
          <p v-if="has(a, 'Tabulated Mind') && knownSpheres(a).includes('Divination')">
            <b>Tabulated Mind</b>
            · Concentrating on a divine effect lets you keep swift and immediate actions and does not
            leave you flat-footed. As a free action, spend 1 SP to reduce the concentration action by one
            step for 1 round per caster level.
            <span v-if="castingChoices(a).active.has('Easy Focus')">
              With Easy Focus, use a standard action, or a move action after spending the point.
            </span>
          </p>
          <button type="button" @click="addLighten">Add Lighten</button>
          <Rows ref="records" :a="a" k="conditions" label="effect">
            <template #summary="{ i }">
              <small>{{ duration(a.conditions[i]) }} · {{ a.conditions[i].source }}</small>
              <small v-if="a.conditions[i].lighten">
                {{ lightenSummary(a, a.conditions[i].lighten!) }}
              </small>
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
                <template v-if="e.lighten">
                  <label>
                    Lighten item
                    <select aria-label="Lighten item" v-model="e.lighten.itemId">
                      <option value="">Choose an inventory row…</option>
                      <option v-for="(item, index) in a.items" :value="item.id" :key="item.id">
                        {{ index + 1 }}. {{ item.name || 'Unnamed item' }} × {{ item.qty }} ·
                        {{ effectiveGear(a, item).weight }} lb each
                      </option>
                    </select>
                  </label>
                  <small v-if="!a.items.length">Add an item in Inventory first.</small>
                  <small>
                    Applies to the entire row, not container contents. Split a stack to target one unit.
                    Use the object's size, not the wearer's.
                  </small>
                  <div class="fields">
                    <label>
                      Lighten caster level
                      <input
                        aria-label="Lighten caster level"
                        type="number"
                        min="1"
                        max="1000"
                        :value="e.lighten.cl"
                        @change="setCL(e, $event)"
                      />
                    </label>
                    <label>
                      Object size
                      <select aria-label="Object size" v-model="e.lighten.size">
                        <option v-for="size in sizes" :key="size">{{ size }}</option>
                      </select>
                    </label>
                    <label>
                      Lighten mode
                      <select aria-label="Lighten mode" v-model="e.lighten.mode">
                        <option
                          v-for="mode in modes"
                          :key="mode"
                          :value="mode"
                          :disabled="minimumCL(e.lighten.size, mode) > e.lighten.cl"
                        >
                          {{ mode === 'Half' ? 'Half weight' : mode }} · CL
                          {{ minimumCL(e.lighten.size, mode) }}+
                        </option>
                      </select>
                    </label>
                  </div>
                  <small role="alert" v-if="e.lighten.cl < minimumCL(e.lighten.size, e.lighten.mode)">
                    Not applied. This choice requires CL {{ minimumCL(e.lighten.size, e.lighten.mode) }}.
                  </small>
                  <small v-else-if="e.lighten.mode === 'Float'">
                    Float vertically at 20 ft. per round.
                  </small>
                  <small>
                    <a
                      href="https://spheresofpower.wikidot.com/enhancement#toc27"
                      target="_blank"
                      rel="noopener"
                    >
                      Lighten rules
                    </a>
                    · Track the initial 1 SP separately.
                  </small>
                </template>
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
                <Modifiers effect :list="e.modifiers" :a="a" />
              </template>
            </template>
          </Rows>
          <datalist id="sources"><option v-for="f in a.features" :value="f.name" /></datalist>
        </template>
      </Panel>
    </div>
    <div class="stack">
      <Panel v-if="permanent(a)" id="strain" title="Strain" :icon="Brain">
        <template #action>
          <a
            href="https://spheresofpower.wikidot.com/strain#toc1"
            target="_blank"
            rel="noopener"
            class="strainRules"
          >
            Rules
            <ExternalLink aria-hidden="true" />
          </a>
        </template>
        <StrainTracker :a="a" />
      </Panel>
      <Panel title="Game time" :icon="Clock">
        <p>Time advances for the PC and all active companions. Concentration continues until ended.</p>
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
  </div>
</template>
<style scoped>
.strainRules {
  color: var(--gold);
}
</style>
