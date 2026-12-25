<script setup lang="ts">
import { computed } from 'vue'
import { add, defaultSkillAbility, type Actor } from './model.ts'
import { skillKey } from './trade.ts'
import type { separateTraining } from './rules.ts'
const props = defineProps<{ a: Actor; report: Omit<ReturnType<typeof separateTraining>, 'swaps'> }>()
const virtuoso = computed(() => props.report.choices.find((s) => s.label === 'Virtuoso skill'))
function existing(name: string) {
  return props.a.skills.find((s) => skillKey(s.name) === skillKey(name))
}
function train(event: Event) {
  const el = event.target as HTMLSelectElement
  const name = el.value
  if (!name || !virtuoso.value) return
  const row = existing(name)
  if (row) row.ranks = Math.max(1, row.ranks)
  else add(props.a, 'skills', { name, ability: 'CHA', ranks: 1 })
  props.a.details[virtuoso.value.key] = name
  el.value = ''
}
</script>
<template>
  <div class="fields">
    <label v-for="slot in report.choices" :key="slot.key">
      {{ slot.label }}
      <select
        :aria-label="slot.label"
        :value="slot.selected"
        :disabled="!slot.options.length"
        @change="a.details[slot.key] = ($event.target as HTMLSelectElement).value"
      >
        <option value="">{{ slot.bonus ? 'Choose a free talent…' : 'Choose…' }}</option>
        <option v-for="option in slot.options" :key="option">{{ option }}</option>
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
        Choose a ranked Perform specialty. Ranks from Performance count.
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
    <label v-if="virtuoso && !virtuoso.options.length">
      Train a Perform skill for Virtuoso
      <select aria-label="Train a Perform skill for Virtuoso" value="" @change="train">
        <option disabled value="">Spend 1 skill rank…</option>
        <option
          v-for="n in [
            'act',
            'comedy',
            'dance',
            'keyboard',
            'oratory',
            'percussion',
            'sing',
            'string',
            'wind',
          ]"
          :key="n"
        >
          Perform ({{ n }})
        </option>
      </select>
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
