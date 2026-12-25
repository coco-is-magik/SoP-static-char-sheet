<script setup lang="ts">
import { computed } from 'vue'
import { add, defaultSkillAbility, type Actor } from './model.ts'
import { skillKey, type TradeChoice } from './trade.ts'
import type { separateTraining } from './rules.ts'
const props = defineProps<{ a: Actor; report: Omit<ReturnType<typeof separateTraining>, 'swaps'> }>()
const virtuoso = computed(() => props.report.choices.find((s) => s.label === 'Virtuoso skill'))
function existing(name: string) {
  return props.a.skills.find((s) => skillKey(s.name) === skillKey(name))
}
const specialties = [
  'act',
  'comedy',
  'dance',
  'keyboard',
  'oratory',
  'percussion',
  'sing',
  'string',
  'wind',
]
const untrained = computed(() => {
  if (!virtuoso.value) return []
  const names = new Map(specialties.map((s) => ['perform (' + s + ')', 'Perform (' + s + ')']))
  for (const { name } of props.a.skills) {
    if (/^perform \([^)]+\)$/i.test(name.trim())) names.set(skillKey(name), name)
  }
  for (const name of virtuoso.value.options) names.delete(skillKey(name))
  return [...names.values()]
})
const generic = computed(() => existing('Perform'))
const unnamed = computed(() =>
  generic.value && generic.value.ranks > 0 ? untrained.value.filter((name) => !existing(name)) : [],
)

function choose(slot: TradeChoice, event: Event) {
  const value = (event.target as HTMLSelectElement).value
  if (slot.label !== 'Virtuoso skill' || !value) {
    props.a.details[slot.key] = value
    return
  }
  // Only ranked specialties qualify. An explicit action can first train a
  // new skill or give an existing generic Perform row its specialty.
  const name = value.replace(/^(train|name):/, '')
  const train = value.startsWith('train:') && untrained.value.includes(name)
  if (value.startsWith('name:') && generic.value && unnamed.value.includes(name)) {
    generic.value.name = name
  } else if (!train && !slot.options.includes(name)) return
  const row = existing(name)
  if (row) {
    if (train) row.ranks = 1
    if (!row.ability) row.ability = 'CHA'
  } else {
    // A Performance package can grant ranks before a skill row exists.
    add(props.a, 'skills', { name, ability: 'CHA', ranks: train ? 1 : 0 })
  }
  props.a.details[slot.key] = name
}
</script>
<template>
  <div class="fields">
    <label v-for="slot in report.choices" :key="slot.key">
      {{ slot.label }}
      <select
        :aria-label="slot.label"
        :value="slot.selected"
        :disabled="!slot.options.length && slot.label !== 'Virtuoso skill'"
        @change="choose(slot, $event)"
      >
        <option value="">{{ slot.bonus ? 'Choose a free talent…' : 'Choose…' }}</option>
        <option v-for="option in slot.options" :key="option" :value="option">{{ option }}</option>
        <template v-if="slot.label === 'Virtuoso skill'">
          <optgroup v-if="unnamed.length" label="Name your existing Perform skill">
            <option v-for="n in unnamed" :key="n" :value="'name:' + n">
              {{ n }} · use existing ranks
            </option>
          </optgroup>
          <optgroup v-if="untrained.length" label="Train and select">
            <option v-for="n in untrained" :key="n" :value="'train:' + n">{{ n }} · spend 1 rank</option>
          </optgroup>
        </template>
      </select>
      <small v-if="slot.hint">{{ slot.hint }}</small>
      <small v-if="slot.bonus">
        <template v-if="!slot.options.length">
          No eligible talents remain. Check existing purchases.
        </template>
        <template v-else>Included · No talent cost or extra skill ranks</template>
      </small>
      <small
        v-for="r in report.adjustments.filter((r) => slot.label.startsWith(r.talent + ' skill'))"
        :key="r.talent"
      >
        Use {{ r.abilities.join(' or ') }} if better{{ r.condition ? ' · ' + r.condition : '' }}.
      </small>
      <small v-if="slot.label === 'Virtuoso skill'">
        Ranked specialties are free to select. Changing this choice keeps any ranks you spent.
      </small>
      <small
        v-if="
          slot.options.length > 1 &&
          slot.label.startsWith('Faction') &&
          slot.label.endsWith('associated skill')
        "
      >
        Use Knowledge (local) or a skill that recalls members of your faction. Add other specialties on
        Skills.
      </small>
    </label>
    <slot />
  </div>
  <div class="trainingSummary">
    <template v-for="row in report.training" :key="row.sphere">
      <small
        v-if="
          row.packages.length &&
          (!row.choices.some((c) => c.label === row.sphere + ' package') || row.packages.length > 1)
        "
      >
        {{ row.sphere }} · {{ row.packages.join(' + ') }}
      </small>
      <small v-for="grant in row.bonuses" :key="grant.source">
        {{ grant.source }} ·
        <a :href="grant.url" target="_blank" rel="noopener">{{ grant.name }}</a>
        · Granted
      </small>
      <small v-if="row.spirit.length">Nature · Spirit only · {{ row.spirit.join(' + ') }}</small>
      <small v-for="link in row.links.filter((r) => r.selected)" :key="link.key">
        {{ row.sphere }}{{ link.package || link.talent ? ' · ' + (link.package || link.talent) : '' }} ·
        {{ link.selected }} · {{ link.ranks }} sphere ranks
        <button
          v-if="!existing(link.selected)"
          class="plain"
          @click="add(a, 'skills', { name: link.selected, ability: defaultSkillAbility(link.selected) })"
        >
          Add skill
        </button>
      </small>
    </template>
    <small v-for="rule in report.adjustments.filter((r) => r.skills.length)" :key="rule.key">
      {{ rule.talent }} · {{ rule.skills.join(', ') }} · {{ rule.abilities.join(' or ') }} if better
      <template v-if="rule.condition">· Conditional, enable on Skills</template>
    </small>
  </div>
</template>
<style scoped>
.trainingSummary small {
  display: block;
  margin: 0.3rem 0;
  overflow-wrap: anywhere;
}
</style>
