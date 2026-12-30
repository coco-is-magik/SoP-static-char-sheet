<script setup lang="ts">
import { ExternalLink } from 'lucide-vue-next'
import { computed, inject } from 'vue'
import { type Actor } from './model.ts'
import { castingRestriction } from './strain.ts'
import {
  customOath,
  forbidden,
  oathList,
  castingFocus,
  severances,
  recordedOath,
  focusTerms,
  creditLabel,
  oathboundRules,
} from './oaths.ts'
import OathTerms from './OathTerms.vue'
const openStrain = inject<() => void>('openStrain')
const props = defineProps<{ a: Actor; feature: Actor['features'][number]; active: boolean }>()
const linked = computed(() => recordedOath(props.a, props.feature.choices?.Oath))
const c = computed(() => focusTerms(props.a, props.feature.choices))
const oath = computed(() => castingFocus(c.value))
const casting = computed(() => castingRestriction(props.a, c.value.Suspended === 'yes'))
const selected = computed(() =>
  oath.value?.name === forbidden ? severances.get(c.value.Severance) : undefined,
)
const navigate = inject<(tab: string, id: string) => void>('navigate')
function set(key: string, value: string) {
  const f = props.feature
  f.choices =
    key === 'Oath'
      ? { Oath: value }
      : key === 'Severance'
        ? { Oath: forbidden, Severance: value, Suspended: c.value.Suspended || '' }
        : { ...f.choices, [key]: value }
}
</script>
<template>
  <div :id="a.cardTraining ? undefined : 'focus'" class="fields oath-fields">
    <label>
      Casting focus
      <select
        aria-label="Oathbound Casting Oath"
        :value="oath?.name || ''"
        @change="set('Oath', ($event.target as HTMLSelectElement).value)"
      >
        <option value="">Choose a sworn oath…</option>
        <optgroup
          v-for="(group, i) in [oathList.slice(0, 5), oathList.slice(5)]"
          :label="i ? 'With GM permission' : 'Listed casting foci'"
        >
          <option v-for="[name, points] in group" :value="name">
            {{ name === forbidden ? 'Forbidden Knowledge' : name }} ·
            {{
              name === forbidden
                ? '2 or 4 credits'
                : ['Oath of Ritual', 'Oath against Artifice'].includes(name)
                  ? '1–3 credits'
                  : creditLabel(points)
            }}
          </option>
        </optgroup>
        <option>{{ customOath }}</option>
      </select>
    </label>
    <template v-if="oath">
      <label class="check" v-if="active">
        <input
          type="checkbox"
          :checked="casting.suspended"
          :disabled="!!linked && linked.status !== 'Kept'"
          @change="set('Suspended', ($event.target as HTMLInputElement).checked ? 'yes' : '')"
        />
        Spellcasting suspended
      </label>
      <template v-if="linked">
        <small>
          Shared with {{ linked.name }} · {{ linked.status }}
          <button type="button" class="plain" @click="navigate?.('Abilities', 'oaths')">
            Manage oath →
          </button>
        </small>
      </template>
      <OathTerms v-else :a="a" :c="c" @change="set" />
    </template>
  </div>
  <small>
    Choose an oath already sworn or a GM-approved code. This focus grants casting drawback credits only.
  </small>
  <small v-if="active && casting.suspended" class="danger" role="status">
    {{ casting.restriction }}
  </small>
  <div v-if="oath" class="oath-reference">
    <details>
      <summary>
        {{ selected ? selected.tier + ' · ' : '' }}Casting rules · Spellcraft DC
        {{ casting.spellcraftDC }}
      </summary>
      <p>
        <a :href="oathboundRules" target="_blank" rel="noopener">Oathbound Casting</a>
        · {{ casting.restriction }} {{ casting.vulnerability }}
      </p>
      <p>
        <a
          :href="'https://spheresofpower.wikidot.com/oaths#toc' + oath.toc"
          target="_blank"
          rel="noopener"
        >
          {{ oath.name }}
          <ExternalLink aria-hidden="true" />
        </a>
        · {{ oath.summary }}
      </p>
      <p v-if="selected">
        <a
          :href="'https://spheresofpower.wikidot.com/strain#toc' + selected.toc"
          target="_blank"
          rel="noopener"
        >
          {{ c.Severance }}
          <ExternalLink aria-hidden="true" />
        </a>
        {{ selected.effect }}
      </p>
    </details>
    <button
      v-if="active && selected && (!linked || linked.status === 'Kept')"
      class="plain"
      type="button"
      @click="openStrain"
    >
      Track strain →
    </button>
  </div>
</template>
<style scoped>
.oath-fields {
  grid-template-columns: repeat(auto-fit, minmax(min(210px, 100%), 1fr));
  align-items: end;
}
.oath-fields label {
  margin: 4px 0;
}
.oath-reference {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 12px;
  margin: 3px 0;
  font-size: 0.92rem;
}
.oath-reference details {
  border: 0;
  padding: 0;
}
.oath-reference button {
  color: var(--teal);
}
</style>
