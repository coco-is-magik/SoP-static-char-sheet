<script setup lang="ts">
import { computed } from 'vue'
import { BookOpen } from 'lucide-vue-next'
import Panel from './Panel.vue'
import { add, defaultSkillAbility, type Actor } from './model.ts'
import { table, type ClassRow } from './progression.ts'
import { tradeRank, tradeNames, tradeKey, skillKey } from './trade.ts'
import { tradeReport } from './rules.ts'
import traditions from './traditions.json'

const props = defineProps<{ a: Actor }>()
const chosen = computed(() => props.a.details['Trade tradition'] || '')
const rank = computed(() => tradeRank(props.a))
const report = computed(() => tradeReport(props.a))
const url = computed(() =>
  Object.hasOwn(traditions.Skill, chosen.value)
    ? traditions.Skill[chosen.value as keyof typeof traditions.Skill]
    : 'https://spheresofpower.wikidot.com/trade-traditions',
)
function setRanks(c: ClassRow, event: Event) {
  const input = event.target as HTMLInputElement
  if (input.validity.valid) c.choices = { ...c.choices, 'Skill ranks per level': input.value }
}
function hasRow(name: string) {
  return props.a.skills.some((s) => skillKey(s.name) === skillKey(name))
}
</script>
<template>
  <Panel v-if="rank" id="trade-tradition" title="Trade tradition" :icon="BookOpen">
    <div class="line wrap">
      <strong v-if="rank.count">
        {{ rank.count === 6 ? 'Adroit' : 'Competent' }} · {{ rank.count }} talents
      </strong>
      <a :href="url" target="_blank" rel="noopener">{{ chosen || 'Trade tradition' }} rules</a>
    </div>
    <small v-if="rank.ranks">
      {{ rank.first.name }} · {{ rank.ranks }} + INT ranks per level
      <template v-if="rank.first.name === 'Bravo'">· always Adroit</template>
      <template v-if="rank.upgrade">· Bonus talents from {{ rank.upgrade.name }}</template>
    </small>
    <label
      v-for="c in [rank.first, ...rank.others].filter((c) => !table(c) && !c.twoPlusInt)"
      :key="c.id"
    >
      {{ c.name }} · Base skill ranks per level before INT
      <input
        type="number"
        min="1"
        step="1"
        :value="c.choices?.['Skill ranks per level']"
        @input="setRanks(c, $event)"
      />
    </label>
    <p v-if="!report">
      At 1st level, trade your classes’ skill lists for one tradition. Keep your skill ranks and skills
      from traits, feats and other sources.
    </p>
    <label>
      Trade tradition
      <select
        aria-label="Trade tradition"
        :value="chosen"
        @change="a.details['Trade tradition'] = ($event.target as HTMLSelectElement).value"
      >
        <option value="">None · Keep class skills</option>
        <option v-if="chosen && chosen !== 'Custom' && !tradeNames.includes(chosen)" :value="chosen">
          {{ chosen }} · Review
        </option>
        <option v-for="name in tradeNames" :key="name">{{ name }}</option>
        <option value="Custom">Custom · GM approval</option>
      </select>
    </label>
    <small v-if="!rank.ranks">Enter the first class’s base ranks to activate the exchange.</small>
    <template v-if="report">
      <p>
        Replaces all class skill lists. {{ report.grants.length }} of
        {{ report.count + report.multiclass }} grants chosen
        <span v-if="report.multiclass">· {{ report.multiclass }} from multiclassing</span>
      </p>
      <div class="fields">
        <label v-for="slot in report.choices" :key="slot.key">
          {{ slot.label }}
          <select
            :aria-label="slot.label"
            :value="slot.selected"
            @change="a.details[slot.key] = ($event.target as HTMLSelectElement).value"
          >
            <option value="">Choose…</option>
            <option v-for="option in slot.options" :key="option">{{ option }}</option>
          </select>
        </label>
        <label
          v-if="chosen === 'Custom' && a.details[tradeKey('Custom', 'Automatic skill')] === 'Skill feat'"
        >
          Skill feat
          <input v-model="a.details[tradeKey('Custom', 'Skill feat')]" />
        </label>
      </div>
      <small v-if="report.choices.some((c) => c.label.startsWith('Dilettante'))">
        Choose four different skills for each Dilettante talent, including a background skill.
      </small>
      <small v-if="report.choices.some((c) => c.label.startsWith('Replace '))">
        You already own a grant. Pick another talent from the same sphere and check its prerequisites.
      </small>
      <div class="grantedTrades">
        <template v-for="(grant, i) in report.grants" :key="i">
          <span v-if="i">·</span>
          <a v-if="grant.url" :href="grant.url" target="_blank" rel="noopener" :title="grant.source">
            {{ grant.name.split(' (trade)')[0] }}{{ grant.category === 'Skill sphere' ? ' sphere' : '' }}
          </a>
          <span v-else>{{ grant.name }}</span>
        </template>
      </div>
      <small v-for="row in report.links.filter((r) => r.selected)" :key="row.key">
        {{ row.sphere }} · {{ row.selected }} · {{ row.ranks }} sphere ranks
        <button
          v-if="!hasRow(row.selected)"
          class="plain"
          @click="
            add(a, 'skills', {
              name: row.selected,
              ability: defaultSkillAbility(row.selected),
            })
          "
        >
          Add skill
        </button>
      </small>
      <details>
        <summary>Class skills and overlaps</summary>
        <p>{{ report.skills.join(', ') }}</p>
        <small v-if="report.increased.length">+4 when trained · {{ report.increased.join(', ') }}</small>
        <template v-if="report.swaps.length">
          <p>
            Replace one overlap per two trade talents. Unreplaced overlaps give +4 in place of +3.
            {{ report.used }} of {{ report.limit }} replacements used.
          </p>
          <div class="fields">
            <label v-for="swap in report.swaps" :key="swap.key">
              {{ swap.label }}
              <select
                :aria-label="'Replace duplicate ' + swap.label"
                :value="swap.selected"
                :disabled="!swap.options.length"
                @change="a.details[swap.key] = ($event.target as HTMLSelectElement).value"
              >
                <option value="">Keep +4</option>
                <option v-for="n in swap.options" :key="n">{{ n }}</option>
              </select>
            </label>
          </div>
        </template>
      </details>
      <small>
        Check the linked talent rules for situational effects. Changing a tradition after character
        creation requires retraining.
      </small>
    </template>
  </Panel>
</template>
<style scoped>
.grantedTrades {
  margin: 12px 0 6px;
  overflow-wrap: anywhere;
}
details {
  margin: 12px 0;
}
</style>
