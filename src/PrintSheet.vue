<script setup lang="ts">
import {
  currency,
  assets,
  type Sheet,
  type Actor,
  type ListKey,
  type Stat,
  nameOf,
  level,
  parts,
  stat,
  component,
  abilities,
  total,
  mod,
  signed,
  skillTotal,
  load,
  wealth,
  spent,
  weight,
  wikiLink,
} from './model.ts'
defineProps<{ sheet: Sheet }>()
const groups: Partial<Record<ListKey, string>> = {
  classes: 'Classes',
  attacks: 'Attacks',
  conditions: 'Conditions',
  pools: 'Resources',
  spheres: 'Spheres',
  features: 'Abilities & acquisitions',
  budgets: 'Selection budgets',
  history: 'Level history',
  containers: 'Containers',
  items: 'Inventory',
  notes: 'Notes',
}
function describe(a: Actor, key: ListKey, item: Actor[ListKey][number]) {
  const links = { sphere: a.spheres, budget: a.budgets, container: a.containers }
  const fields = Object.entries(item)
    .filter(([k, v]) => !['id', 'name', 'notes', 'wiki', 'stats'].includes(k) && v !== '')
    .map(([k, v]) => {
      const list = links[k as keyof typeof links]
      const value = list
        ? list.find((e) => e.id === v)?.name
        : typeof v === 'boolean'
          ? v
            ? 'yes'
            : 'no'
          : v
      return k + ' ' + value
    })
  if (key === 'budgets') fields.push('spent ' + spent(a, item.id))
  if ('qty' in item) {
    fields.push('carried ' + weight(a, item) + ' lb')
    for (const [key, v] of Object.entries(item.stats)) if (v) fields.push(key + ' ' + v)
  }
  return fields.join(' · ')
}
</script>
<template>
  <div class="print">
    <section v-for="(a, i) in [sheet.hero, ...sheet.companions]" :key="a.id">
      <img :src="a.portrait || '/ranger.webp'" alt="" />
      <h1>{{ nameOf(a) }}</h1>
      <strong>
        {{ i ? 'Companion of ' + nameOf(sheet.hero) : 'Spheres of Power' }} · Level {{ level(a) }}
      </strong>
      <p>
        HP {{ a.hp }} / {{ a.maxHp }} (+{{ a.tempHp }} temp, {{ a.nonlethal }} nonlethal) · Spell points
        {{ a.sp }} / {{ stat(a, 'Spell points') }} (+{{ a.tempSp }} temp) · Martial / greater focus
        {{ a.focus ? 'yes' : 'no' }} / {{ a.greater ? 'yes' : 'no' }}
      </p>
      <p>
        <template v-for="(v, k) in a.details">
          <span v-if="v">
            <b>{{ k }}</b>
            {{ v }} ·
          </span>
        </template>
      </p>
      <table>
        <thead>
          <tr>
            <th>Ability</th>
            <th>Mod</th>
            <th>Score</th>
            <th>Base</th>
            <th>Racial</th>
            <th>Enh.</th>
            <th>Misc</th>
            <th>Temp</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(s, j) in a.scores">
            <th>{{ abilities[j] }}</th>
            <td>{{ signed(mod(s)) }}</td>
            <td>{{ total(s) }}</td>
            <td>{{ s.base }}</td>
            <td>{{ s.racial }}</td>
            <td>{{ s.enhance }}</td>
            <td>{{ s.misc }}</td>
            <td>{{ s.temp }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="a.pointBuy.purchased">
        Point buy · {{ a.pointBuy.budget }} budget · {{ a.pointBuy.purchased.join(' / ') }}
      </p>
      <h2>Combat</h2>
      <div v-for="(ps, k) in parts">
        <b>{{ k }} {{ stat(a, k as Stat) }}</b>
        <i v-if="a.overrides[k] != null">(override)</i>
        ·
        {{
          ps
            .map((p) => (p === '10' || p === '11' ? p : p + ' ' + component(a, k as Stat, p)))
            .join(' · ')
        }}
      </div>
      <p>
        <template v-for="k in ['Speed', 'Armored', 'Swim', 'Climb', 'Fly', 'Burrow']">
          <span v-if="a.nums[k] != null">
            <b>{{ k }}</b>
            {{ a.nums[k] }} ft ·
          </span>
        </template>
      </p>
      <h2>Skills</h2>
      <div class="printSkills">
        <div v-for="s in a.skills">
          {{ s.classSkill ? '★ ' : '' }}{{ s.name }}
          <b>{{ signed(skillTotal(a, s)) }}</b>
          ({{ s.ability }}, {{ s.ranks }} ranks, {{ s.misc }} misc, {{ -s.armor }} penalty)
        </div>
      </div>
      <h2>Wealth & Load</h2>
      <p>
        <template v-for="k in [...currency, ...assets]">
          <span v-if="a.nums[k] != null">
            <b>{{ k }}</b>
            {{ a.nums[k] }} ·
          </span>
        </template>
      </p>
      <p>
        Cash {{ wealth(a).cash }} gp · Inventory {{ wealth(a).goods }} gp · Net {{ wealth(a).net }} gp
        <br />
        Carried {{ load(a).carried }} lb · {{ load(a).category }} · Thresholds
        {{ load(a).thresholds.join(' / ') }} lb
      </p>
      <template v-for="(title, k) in groups">
        <template v-if="a[k].length">
          <h2>{{ title }}</h2>
          <article v-for="item in a[k]">
            <b>{{ item.name }}</b>
            {{ describe(a, k, item) }}
            <a v-if="'wiki' in item && wikiLink(item.wiki)" :href="wikiLink(item.wiki)">
              {{ item.wiki }}
            </a>
            <div v-if="'notes' in item">{{ item.notes }}</div>
          </article>
        </template>
      </template>
    </section>
  </div>
</template>
