<script setup lang="ts">
import { computed, inject, ref } from 'vue'
import { ScrollText } from 'lucide-vue-next'
import Panel from './Panel.vue'
import OathTerms from './OathTerms.vue'
import ImbuedSpell from './ImbuedSpell.vue'
import { apparatusLinks } from './apparatus.ts'
import Modifiers from './Modifiers.vue'
import { describe } from './effects.ts'
import { type Actor, abilities, oathStatuses, oathBoon, swornOath } from './model.ts'
import {
  oathList,
  forbidden,
  oathboundChoices,
  oathTerms,
  recordedOath,
  focusTerms,
  castingFocus,
  severances,
  type Sworn,
} from './oaths.ts'
import {
  allocate,
  integralEligible,
  availableBoon,
  boonCatalog,
  oathLedger,
  oathLink,
  complexityLimit,
} from './oathLedger.ts'
const props = defineProps<{ a: Actor }>()
const ledger = computed(() => oathLedger(props.a))
const openStrain = inject<() => void>('openStrain')
const last = ref('')
const menu = computed(() => oathList.filter(([n]) => !props.a.oaths.some((o) => o.name === n)))
const boons = computed(() => boonCatalog.filter((d) => availableBoon(props.a, d)))
const definition = (name: string) => boonCatalog.find((d) => d.name === name)
const boon = ref('')
const selected = computed(() => definition(boon.value))
function choose(e: Event) {
  boon.value = (e.target as HTMLSelectElement).value
  points.value = selected.value?.cost ?? 1
}
const points = ref(1)
type Entry = Actor['oathBoons'][number]
function swear(event: Event) {
  const select = event.target as HTMLSelectElement
  const name = select.value
  select.value = ''
  if (!menu.value.some(([n]) => n === name)) return
  const focus = oathboundChoices(props.a)
  const choices = { ...(castingFocus(focus)?.name === name ? focus : {}) }
  delete choices.Suspended
  delete choices.Oath
  props.a.oaths.push(swornOath.parse({ name, choices }))
  last.value = name
}
function terms(o: Sworn, key: string, value: string) {
  o.choices = key === 'Severance' ? { Severance: value } : { ...o.choices, [key]: value }
}
function removeOath(o: Sworn, index: number) {
  // Keep the current terms if the character continues to track just the casting focus.
  for (const f of props.a.features) {
    if (
      f.category === 'Drawback' &&
      /^Oathbound Casting\b/i.test(f.name.trim()) &&
      recordedOath(props.a, f.choices?.Oath) === o
    )
      f.choices = focusTerms(props.a, f.choices)
  }
  props.a.oaths.splice(index, 1)
}
function buy() {
  const d = selected.value
  if (!d || !availableBoon(props.a, d)) return
  const cost = d.max ? points.value : d.cost
  const row = oathBoon.parse({
    name: d.name,
    points: cost,
    funding: d.name === 'Integral Oath' ? {} : allocate(props.a, cost),
  })
  props.a.oathBoons.push(row)
  last.value = row.id
  boon.value = ''
}
function costs(d: (typeof boonCatalog)[number]) {
  const max = Math.min(d.max ?? d.cost, ledger.value.cap)
  return Array.from({ length: max - d.cost + 1 }, (_, i) => i + d.cost).filter(
    (v) => d.toc !== 45 || v % 2 === 0,
  )
}
function amount(b: Entry, event: Event) {
  b.points = Number((event.target as HTMLSelectElement).value)
  b.funding = allocate(props.a, b.points, b.id)
}
function assign(b: Entry, name: string, event: Event) {
  const el = event.target as HTMLInputElement
  const v = el.valueAsNumber
  if (Number.isSafeInteger(v) && v > 0 && v <= ledger.value.cap) b.funding[name] = v
  else delete b.funding[name]
  el.value = String(b.funding[name] ?? 0)
}
function complexity(b: Entry, event: Event) {
  const input = event.target as HTMLInputElement
  const value = input.valueAsNumber
  if (!input.value) delete b.complexity
  else if (Number.isSafeInteger(value) && value >= 0) b.complexity = value
  input.value = String(b.complexity ?? '')
}
</script>
<template>
  <Panel id="oaths" title="Oaths & boons" :icon="ScrollText">
    <template #action><a :href="oathLink(2)" target="_blank" rel="noopener">Rules</a></template>
    <div class="ledger">
      <div class="line wrap totals" aria-live="polite">
        <strong>{{ ledger.remaining }} available</strong>
        <span>
          {{ ledger.earned }} earned · {{ ledger.committed }} committed ·
          {{ ledger.uncapped ? 'no limit' : 'limit ' + ledger.cap }}
        </span>
      </div>
      <label>
        Swear an oath
        <select aria-label="Swear an oath" value="" @change="swear">
          <option disabled value="">Choose an oath…</option>
          <option v-for="[n, p] in menu" :value="n" :key="n">
            {{ n }} ·
            {{
              n === forbidden
                ? '2 or 4'
                : n === 'Oath of Ritual' || n === 'Oath against Artifice'
                  ? '1–3'
                  : p
            }}
          </option>
        </select>
      </label>
      <small v-if="!a.oaths.length">
        Record sworn oaths here to earn oath points. Choosing a casting focus alone grants no oath
        points.
      </small>
      <details v-for="(o, i) in a.oaths" :key="o.name" :open="last === o.name" class="sworn">
        <summary>
          {{ o.name }} · {{ o.status }} · {{ ledger.oaths[i].spent }} /
          {{ ledger.oaths[i].points }} points
          <small v-if="ledger.oaths[i].issue" class="danger">{{ ledger.oaths[i].issue }}</small>
        </summary>
        <p>
          {{ ledger.oaths[i].summary }}
          <a :href="ledger.oaths[i].url" target="_blank" rel="noopener">Defiance &amp; atonement ↗</a>
        </p>
        <div class="fields">
          <label>
            Status
            <select v-model="o.status" :aria-label="o.name + ' status'">
              <option v-for="s in oathStatuses" :key="s">{{ s }}</option>
            </select>
          </label>
          <OathTerms :a="a" :c="oathTerms(o)" sworn @change="(k, v) => terms(o, k, v)" />
        </div>
        <small v-if="o.status === 'Broken'" class="danger">
          Apply manually · {{ ledger.oaths[i].defiance }} Mark Kept after atonement, or Lapsed after one
          week without atonement. Allocations stay saved.
        </small>
        <small v-else-if="o.status === 'Forsworn'">
          No defiance penalty. Wait at least a year to swear this oath again.
        </small>
        <p v-if="o.name === forbidden && o.choices.Severance">
          {{ severances.get(o.choices.Severance)?.effect }}
          <button v-if="o.status === 'Kept'" class="plain" @click="openStrain">Track strain →</button>
        </p>
        <label>
          Commitment, dates &amp; atonement notes
          <input v-model="o.notes" />
        </label>
        <button class="plain" @click="removeOath(o, i)">Remove {{ o.name }}</button>
      </details>
      <template v-if="a.oaths.length || a.oathBoons.length">
        <h3>Oath boons</h3>
        <div class="fields">
          <label>
            Oath boon
            <select :value="boon" aria-label="Oath boon" @change="choose">
              <option value="">Choose a boon…</option>
              <option v-for="d in boons" :value="d.name" :key="d.name">
                {{ d.name }} · {{ d.cost }}{{ d.max ? '+' : '' }}
              </option>
            </select>
          </label>
          <label v-if="selected?.max">
            Oath points
            <select aria-label="Oath points" v-model="points">
              <option v-for="n in costs(selected)" :key="n" :value="n">{{ n }}</option>
            </select>
          </label>
        </div>
        <div v-if="selected" class="line wrap">
          <button
            :disabled="selected.name !== 'Integral Oath' && points > ledger.remaining"
            @click="buy"
          >
            Add boon
          </button>
          <a :href="oathLink(selected.toc)" target="_blank" rel="noopener">
            {{ selected.name }} rules ↗
          </a>
          <a
            v-if="selected.name === 'Imbued Spell'"
            :href="apparatusLinks.craft"
            target="_blank"
            rel="noopener"
          >
            Apparatus rules ↗
          </a>
          <small v-if="selected.name !== 'Integral Oath' && points > ledger.remaining">
            Needs {{ points - ledger.remaining }} more oath point(s).
          </small>
        </div>
        <small>
          Points stay assigned to their original oaths. Change allocations only for corrections or
          retraining. Record any bonuses missing from the applied list under Additional modifiers.
        </small>
      </template>
      <details v-for="(b, i) in a.oathBoons" :key="b.id" :open="last === b.id" class="boon">
        <summary>
          {{ b.name }}{{ ledger.boons[i].choice ? ' · ' + ledger.boons[i].choice : '' }} ·
          {{ ledger.boons[i].cost }} pt
          <small v-if="ledger.boons[i].issue" class="danger">{{ ledger.boons[i].issue }}</small>
          <small v-else-if="ledger.boons[i].suppressed">Suppressed</small>
        </summary>
        <template v-for="d in [definition(b.name)]">
          <template v-if="d">
            <ImbuedSpell
              v-if="d.name === 'Imbued Spell'"
              :boon="b"
              :level="ledger.level"
              :result="ledger.boons[i]"
            />
            <div v-else class="fields">
              <label v-if="d.max">
                Oath points
                <select aria-label="Oath points" :value="b.points" @change="amount(b, $event)">
                  <option v-for="n in costs(d)" :key="n" :value="n">{{ n }}</option>
                </select>
              </label>
              <label v-if="d.field">
                {{ d.field }}
                <select v-if="d.name === 'Advanced Ability'" v-model="b.choice">
                  <option value="">Choose…</option>
                  <option v-for="n in abilities">{{ n }}</option>
                </select>
                <select v-else-if="d.name === 'Integral Oath'" v-model="b.choice">
                  <option value="">Choose…</option>
                  <option v-for="o in a.oaths.filter((r) => integralEligible(r.name))">
                    {{ o.name }}
                  </option>
                </select>
                <input v-else v-model="b.choice" :aria-label="d.field" />
              </label>
              <label v-if="b.name === 'Momentary Spell'">
                Complexity
                <input
                  type="number"
                  min="0"
                  :max="complexityLimit(ledger.level, false)"
                  :value="b.complexity"
                  @input="complexity(b, $event)"
                />
              </label>
            </div>
            <p v-if="b.name !== 'Imbued Spell'">
              {{ ledger.boons[i].description }}
              <a :href="ledger.boons[i].url" target="_blank" rel="noopener">Rules ↗</a>
            </p>
            <label v-if="ledger.boons[i].suppressible" class="check">
              <input v-model="b.suppressed" type="checkbox" />
              {{ b.name === 'Spell Resistance' ? 'Lower resistance' : 'Suppress effect' }}
            </label>
            <details v-if="ledger.boons[i].cost && b.name !== 'Integral Oath'">
              <summary>
                Point allocation · {{ ledger.boons[i].funded }} / {{ ledger.boons[i].cost }}
              </summary>
              <div class="fields">
                <label
                  v-for="name in new Set([...a.oaths.map((o) => o.name), ...Object.keys(b.funding)])"
                  :key="name"
                >
                  {{ name }}
                  <input
                    type="number"
                    min="0"
                    :value="b.funding[name] ?? 0"
                    @change="assign(b, name, $event)"
                  />
                </label>
              </div>
              <button class="plain" @click="b.funding = allocate(a, ledger.boons[i].cost, b.id)">
                Use available points
              </button>
            </details>
            <small v-if="ledger.boons[i].active && ledger.boons[i].modifiers.length">
              Applied · {{ ledger.boons[i].modifiers.map(describe).join(' · ') }}
            </small>
            <details v-if="!d.triggered">
              <summary>Additional modifiers · {{ b.modifiers.length }}</summary>
              <Modifiers :a="a" :list="b.modifiers" constant />
            </details>
          </template>
        </template>
        <label>
          Boon notes
          <input v-model="b.notes" />
        </label>
        <button class="plain" @click="a.oathBoons.splice(i, 1)">Remove {{ b.name }}</button>
      </details>
    </div>
  </Panel>
</template>
<style scoped>
.ledger {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.5rem;
  min-width: 0;
  overflow-wrap: anywhere;
}
.ledger > * {
  min-width: 0;
}
.ledger h3,
.ledger p {
  margin: 0.4rem 0;
}
.ledger summary {
  cursor: pointer;
}
.ledger small {
  display: block;
}
.ledger details[open] > summary {
  margin-bottom: 0.5rem;
}
.ledger .fields {
  grid-template-columns: repeat(auto-fit, minmax(min(11rem, 100%), 1fr));
}
.totals {
  justify-content: space-between;
}
.totals span {
  font-size: 0.88rem;
}
</style>
