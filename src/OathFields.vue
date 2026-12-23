<script setup lang="ts">
import { ExternalLink } from 'lucide-vue-next'
import { computed, inject } from 'vue'
import { type Actor, level, stat } from './model.ts'
import { customOath, forbidden, oathList, oathInfo, severances, losses } from './oaths.ts'
import { blockageOptions } from './castingChoices.ts'
const openStrain = inject<() => void>('openStrain')
const props = defineProps<{ a: Actor; feature: Actor['features'][number]; active: boolean }>()
const c = computed(() => props.feature.choices ?? {})
const oath = computed(() => oathInfo(c.value))
const selected = computed(() =>
  oath.value?.name === forbidden ? severances.get(c.value.Severance) : undefined,
)
const commitments = new Map([
  ['Oath of Devotion', 'Chosen person'],
  ['Oath of Honor', 'Code of honor'],
  ['Oath of Loyalty', 'Patron and tenets'],
  ['Oath of Offerings', 'Beneficiary'],
  ['Oath of Ritual', 'Daily ritual'],
  ['Oath of Wardenship', 'Ward'],
])
function set(key: string, e: Event) {
  const el = e.target as HTMLInputElement
  const value = el.type === 'checkbox' ? (el.checked ? 'yes' : '') : el.value
  const choices = key === 'Oath' ? {} : key === 'Severance' ? { Oath: forbidden } : { ...c.value }
  props.feature.choices = { ...choices, [key]: value }
}
</script>
<template>
  <div class="fields oath-fields">
    <label>
      Sworn oath
      <select
        aria-label="Oathbound Casting Oath"
        :value="oath?.name || ''"
        @change="set('Oath', $event)"
      >
        <option value="">Choose an oath…</option>
        <optgroup
          v-for="(group, i) in [oathList.slice(0, 5), oathList.slice(5)]"
          :label="i ? 'With GM permission' : 'Oathbound Casting'"
        >
          <option v-for="[name, points] in group" :value="name">
            {{ name === forbidden ? 'Forbidden Knowledge' : name }} ·
            {{
              name === forbidden
                ? '2 or 4'
                : ['Oath of Ritual', 'Oath against Artifice'].includes(name)
                  ? '1–3'
                  : points
            }}
          </option>
        </optgroup>
        <option>{{ customOath }}</option>
      </select>
    </label>
    <template v-if="oath">
      <label v-if="commitments.has(oath.name)">
        {{ commitments.get(oath.name) }}
        <input :value="c.Commitment" @input="set('Commitment', $event)" />
      </label>
      <template v-if="oath.name === 'Oath of Ritual'">
        <label>
          Daily sacrifice
          <select :value="oath.points" @change="set('Tier', $event)">
            <option value="1">5 gp per level or HP · 1 point</option>
            <option value="2">25 gp per level · 2 points</option>
            <option value="3">100 gp per level · 3 points</option>
          </select>
        </label>
        <label class="check" v-if="oath.points === 1">
          <input type="checkbox" :checked="c.Sacrifice === 'yes'" @change="set('Sacrifice', $event)" />
          Paid with HP for 24 hours (−{{ level(a) }} maximum HP)
        </label>
      </template>
      <label v-if="oath.name === 'Oath against Artifice'">
        Oath points
        <select :value="oath.points" @change="set('Tier', $event)">
          <option value="1">1</option>
          <option value="2">2 · Advanced technology common</option>
          <option value="3">3 · Advanced technology common</option>
        </select>
      </label>
      <template v-if="oath.name === forbidden">
        <label>
          Permanent severance
          <select
            aria-label="Permanent severance"
            :value="c.Severance || ''"
            @change="set('Severance', $event)"
          >
            <option value="">Choose a severance…</option>
            <optgroup
              v-for="tier in ['Lesser', 'Greater']"
              :label="tier + (tier === 'Lesser' ? ' · 2 points' : ' · 4 points')"
            >
              <option v-for="[name] in [...severances].filter(([, s]) => s.tier === tier)">
                {{ name }}
              </option>
            </optgroup>
          </select>
        </label>
        <template v-if="selected">
          <label v-if="c.Severance === 'Severed Senses'">
            Lost function
            <select :value="c.Loss || ''" @change="set('Loss', $event)">
              <option value="">GM chooses…</option>
              <option v-for="item in losses">{{ item }}</option>
            </select>
          </label>
          <label v-if="c.Severance === 'Casting Blockage'">
            Imposed drawback
            <select :value="c.Detail || ''" @change="set('Detail', $event)">
              <option value="">GM chooses…</option>
              <option v-for="item in blockageOptions">{{ item }}</option>
            </select>
          </label>
          <label v-else-if="selected.detail">
            {{ selected.detail }}
            <input :value="c.Detail" @input="set('Detail', $event)" />
          </label>
          <label v-if="c.Severance === 'Perpetual Discomfort'" class="check">
            <input
              type="checkbox"
              :checked="c.HeavyClothing === 'yes'"
              @change="set('HeavyClothing', $event)"
            />
            Wearing heavy clothing
          </label>
          <label v-if="c.Severance === 'Extreme Measures'" class="check">
            <input
              type="checkbox"
              :checked="c.Suppressed === 'yes'"
              @change="set('Suppressed', $event)"
            />
            Successful save · suppressed for 24 hours
          </label>
          <label v-if="c.Severance === 'Night Terrors'" class="check">
            <input type="checkbox" :checked="c.Fatigued === 'yes'" @change="set('Fatigued', $event)" />
            Failed nightly save · fatigued
          </label>
          <label v-if="['Phobia', 'Isolation Terror'].includes(c.Severance)">
            Current fear
            <select :value="c.Fear || ''" @change="set('Fear', $event)">
              <option value="">None</option>
              <option>Shaken</option>
              <option>Scared</option>
              <option>Frightened</option>
            </select>
          </label>
          <label v-if="c.Severance === 'Defeatism'">
            Active penalties
            <input
              type="number"
              min="0"
              step="1"
              :value="c.Stacks || '0'"
              @change="set('Stacks', $event)"
            />
          </label>
        </template>
      </template>
    </template>
  </div>
  <div v-if="oath" class="oath-reference">
    <details>
      <summary>
        {{ selected ? selected.tier + ' · ' + selected.points + ' points · ' : '' }}Oath rules
      </summary>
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
      <p>
        Breaking or forsaking the oath costs you spellcasting until atonement or an 8-hour ritual to
        choose a new oath. Identifying your magic reveals the oath. As a move action, a creature can make
        a DC {{ 15 + stat(a, 'MSB') }} Spellcraft check for +2 AC and saves against your magical effects
        for 1 minute.
      </p>
    </details>
    <button v-if="active && selected" class="plain" type="button" @click="openStrain">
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
