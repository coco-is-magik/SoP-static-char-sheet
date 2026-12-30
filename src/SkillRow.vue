<script setup lang="ts">
import { computed } from 'vue'
import { Trash2 } from 'lucide-vue-next'
import { abilities, signed, skillTotal, skillParts, skillAbility, type Actor, remove } from './model.ts'
import { curseBlocksSkill } from './innateCurse.ts'
import { automaticClassSkill } from './rules.ts'
import { skillRanks } from './training.ts'
import type { vocation } from './vocation.ts'
import Num from './Num.vue'
import Track from './Track.vue'
const props = defineProps<{
  a: Actor
  s: Actor['skills'][number]
  mods: Record<string, string>
  adjustments: ReturnType<typeof vocation>['adjustments']
}>()
const resolved = computed(() => skillAbility(props.a, props.s, props.adjustments))
const parts = computed(() => skillParts(props.a, props.s))
const ranks = computed(() => skillRanks(props.a, props.s.name, props.s.ranks))
</script>
<template>
  <tr>
    <td data-label="Class">
      <input
        v-if="automaticClassSkill(a, s.name)"
        type="checkbox"
        checked
        disabled
        :aria-label="s.name + ' class skill'"
      />
      <input
        v-else-if="curseBlocksSkill(a, s.name)"
        type="checkbox"
        disabled
        title="Demonic curse"
        :aria-label="s.name + ' class skill'"
      />
      <input v-else type="checkbox" :aria-label="s.name + ' class skill'" v-model="s.classSkill" />
    </td>
    <td>
      <input v-model="s.name" aria-label="Skill name" />
      <small v-if="resolved.source">
        <strong>
          {{ resolved.ability }} {{ signed(resolved.mod) }} ·
          {{ resolved.source }}
        </strong>
        <br />
        Base ability
      </small>
      <select v-model="s.ability" aria-label="Ability">
        <option value="">—</option>
        <option v-for="ab in abilities" :value="ab">{{ ab }} {{ mods[ab] }}</option>
      </select>
    </td>
    <td data-label="Total">
      <Num
        class="score"
        :class="{ manual: s.override !== '' }"
        v-model="s.override"
        blank
        :placeholder="signed(skillTotal(a, s, resolved, parts, ranks.total))"
        :label="s.name + ' override'"
      />
    </td>
    <td data-label="Paid ranks">
      <Track v-model="s.ranks" :min="0" :label="s.name + ' ranks'" />
      <small v-if="ranks.sphere" class="rankBreakdown">
        {{ ranks.sphere }} free · {{ ranks.total }} total
      </small>
      <small v-if="ranks.excess" class="rankBreakdown danger">{{ ranks.excess }} paid above cap</small>
    </td>
    <td data-label="Misc / penalty">
      {{ signed(parts.misc) }} / {{ -parts.penalty }}
      <small v-if="parts.size">Includes {{ signed(parts.size) }} size</small>
    </td>
    <td>
      <button class="plain" :aria-label="'Remove ' + s.name" @click="remove(a, 'skills', s.id)">
        <Trash2 />
      </button>
    </td>
  </tr>
</template>
<style scoped>
.rankBreakdown {
  display: block;
}
</style>
