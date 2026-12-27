<script setup lang="ts">
import { computed } from 'vue'
import { finesseKind, isBackpack, type Gear } from './gear.ts'
import { effectiveGear, effectiveSize, type Actor } from './model.ts'
const props = defineProps<{
  a: Actor
  item: Gear & { stats: Record<string, string> }
  editor?: boolean
}>()
const result = computed(() => effectiveGear(props.a, props.item))
const detected = computed(() =>
  finesseKind({ ...props.item, stats: { ...props.item.stats, Finesse: '' } }),
)
</script>
<template>
  <div class="fields">
    <label>
      Special material
      <select
        aria-label="Special material"
        :value="item.stats.Material || ''"
        @change="item.stats.Material = ($event.target as HTMLSelectElement).value"
      >
        <option value="">Standard</option>
        <option v-for="m in result.options" :key="m">{{ m }}</option>
        <option
          v-if="item.stats.Material && !result.options.includes(item.stats.Material)"
          :value="item.stats.Material"
          disabled
        >
          {{ item.stats.Material }} (inactive)
        </option>
      </select>
    </label>
    <label v-if="item.stats.Material === 'Custom'">
      Custom material
      <input v-model="item.stats['Custom material']" />
    </label>
    <label class="check">
      <input
        type="checkbox"
        aria-label="Masterwork"
        :checked="result.masterwork"
        :disabled="result.included"
        @change="item.stats.Masterwork = ($event.target as HTMLInputElement).checked ? 'yes' : ''"
      />
      Masterwork {{ result.included ? '(included)' : '' }}
    </label>
    <label v-if="result.fitOptions.length">
      {{ result.fitKey }} · weight
      <select
        :aria-label="result.fitKey"
        :value="item.stats[result.fitKey] || ''"
        @change="item.stats[result.fitKey] = ($event.target as HTMLSelectElement).value"
      >
        <option value="">Follow character · {{ effectiveSize(a) }}</option>
        <option v-for="size in result.fitOptions" :key="size" :value="size">
          {{ size }}{{ size === 'Medium' ? ' · use listed weight' : '' }}
        </option>
      </select>
      <small v-if="isBackpack(item)">{{ result.fit === 'Small' ? '½' : '2' }} cu ft</small>
      <small v-if="editor">Enter the Medium weight. Choose Medium if already adjusted.</small>
    </label>
    <template v-if="editor && result.weapon && !/ranged/i.test(item.stats.Type)">
      <label>
        Finesse type
        <select
          aria-label="Finesse type"
          :value="item.stats.Finesse || ''"
          @change="item.stats.Finesse = ($event.target as HTMLSelectElement).value"
        >
          <option value="">Auto · {{ detected }}</option>
          <option>Finesse</option>
          <option>Agile</option>
          <option>Neither</option>
        </select>
      </label>
      <label v-if="finesseKind(item) !== 'Neither'">
        Attack ability when eligible
        <select
          aria-label="Attack ability when eligible"
          :value="item.stats['Attack ability'] || ''"
          @change="item.stats['Attack ability'] = ($event.target as HTMLSelectElement).value"
        >
          <option value="">Higher of STR / DEX</option>
          <option>STR</option>
          <option>DEX</option>
        </select>
      </label>
    </template>
  </div>
  <small v-if="editor || result.label">
    {{ result.label }} · {{ result.weight }} lb · {{ result.value }} gp each
    <template v-if="result.attack">· +1 enhancement to attack</template>
    <template v-if="result.damage">· −1 piercing/slashing damage (minimum 1)</template>
    <template v-if="result.defense">
      · {{ result.stats.Type }} · Max DEX {{ result.stats['Max DEX'] || '—' }} · Check penalty
      {{ result.stats['Check penalty'] || '0' }} · Spell failure
      {{ result.stats['Spell failure'] || '—' }}
    </template>
  </small>
  <small v-if="item.stats.Material === 'Custom'">Enter custom costs, weight and effects manually.</small>
  <small v-if="item.stats.Material === 'Darkwood'">For primarily wooden items.</small>
  <small v-if="item.stats.Material === 'Mithral'">
    For primarily metal items. Original armor proficiency still applies.
  </small>
</template>
