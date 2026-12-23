<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { type Actor, strainAbilities } from './model.ts'
import { adjustStrain, strainStatus } from './strain.ts'
const props = defineProps<{ a: Actor }>()
const pairs = strainAbilities.flatMap((first, i) =>
  strainAbilities.slice(i + 1).map((second) => [first, second]),
)
const pair = computed(() =>
  pairs.find((pair) => pair.every((k) => props.a.strain.abilities?.includes(k))),
)
function choose(e: Event) {
  const selected = pairs.find((p) => p.join(' + ') === (e.target as HTMLSelectElement).value)
  props.a.strain.abilities = selected ? [selected[0], selected[1]] : undefined
  notice.value = ''
}
const status = computed(() => strainStatus(props.a))
const amount = ref(1)
const notice = ref('')
function adjust(delta: number) {
  const result = adjustStrain(props.a, delta)
  notice.value = result ? result + ' severance triggered. Record the GM’s choice below.' : ''
}
function change(key: 'damage' | 'abilityDamage', event: Event) {
  const el = event.target as HTMLInputElement
  const value = el.valueAsNumber
  if (Number.isSafeInteger(value) && value >= 0) props.a.strain[key] = value
  el.value = String(props.a.strain[key])
  notice.value = ''
}
watch(
  () => status.value?.insanity,
  (active) => {
    if (active) props.a.strain.insanity = true
  },
  { immediate: true },
)
</script>
<template>
  <div class="strain">
    <div class="line wrap">
      <b>Strain</b>
      <a href="https://spheresofpower.wikidot.com/strain#toc1" target="_blank" rel="noopener">Rules ↗</a>
    </div>
    <div class="fields small">
      <label>
        Strain abilities
        <select aria-label="Strain abilities" :value="pair?.join(' + ') || ''" @change="choose">
          <option value="">Choose two…</option>
          <option v-for="p in pairs" :value="p.join(' + ')">{{ p.join(' + ') }}</option>
        </select>
      </label>
      <label>
        Ability damage / drain
        <input
          type="number"
          min="0"
          :value="a.strain.abilityDamage"
          @change="change('abilityDamage', $event)"
        />
      </label>
      <label>
        Strain damage
        <input
          aria-label="Strain damage"
          type="number"
          min="0"
          :value="a.strain.damage"
          @change="change('damage', $event)"
        />
      </label>
    </div>
    <small>
      Count damage and drain to the chosen abilities once. Use the damage total for corrections.
    </small>
    <template v-if="status">
      <p>
        <b>Score {{ status.score }} · Edge {{ status.edge }} · Threshold {{ status.threshold }}</b>
      </p>
      <div class="line wrap">
        <label>
          Amount
          <input type="number" min="1" aria-label="Strain amount" v-model="amount" />
        </label>
        <button :disabled="!Number.isSafeInteger(amount) || amount < 1" @click="adjust(amount)">
          Take strain
        </button>
        <button
          :disabled="!Number.isSafeInteger(amount) || amount < 1 || !status.damage"
          @click="adjust(-amount)"
        >
          Heal strain
        </button>
        <button :disabled="!status.damage" @click="adjust(-status.rest)">
          7 days of rest (−{{ status.rest }})
        </button>
      </div>
      <p role="status" v-if="notice">{{ notice }}</p>
      <p v-if="status.atEdge">At or above the edge. Dormant lesser severances reawaken.</p>
      <p v-if="status.insanity" class="danger">
        Insanity lasts until all strain damage heals and all severances are cured.
      </p>
      <label class="check" v-if="a.strain.insanity && status.damage < status.score">
        <input type="checkbox" v-model="a.strain.insanity" />
        Insanity recorded
      </label>
    </template>
    <label>
      Other severances and strain notes
      <textarea rows="2" v-model="a.strain.notes" />
    </label>
  </div>
</template>
<style scoped>
.strain {
  background: var(--paper);
  padding: 0.75rem;
  border-left: 3px solid var(--gold);
  margin: 0.65rem 0;
}
.line input {
  width: 5rem;
}
</style>
