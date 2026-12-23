<script setup lang="ts">
import { ref, computed } from 'vue'
import { add, remove } from './model.ts'
import { effectiveRanks } from './rules.ts'
import { type Sheet, type Actor, actor, copy, uid, nameOf } from './model.ts'
import { companionStats, sources, template } from './companions.ts'
import { knownSpheres } from './play.ts'
import Track from './Track.vue'
const props = defineProps<{ a: Actor; sheet: Sheet }>()
const source = ref(
  knownSpheres(props.a).find((s) => s === 'Conjuration' || s === 'Leadership') || 'Other',
)
const removed = ref<Actor>()
const cohorts = computed(() => props.sheet.companions.filter((c) => c.details.Source === 'Leadership'))
const used = computed(() => cohorts.value.reduce((sum, c) => sum + companionStats(props.a, c).hd, 0))
function learn(c: Actor, event: Event) {
  const el = event.target as HTMLSelectElement
  const t = template(c)!
  add(c, 'features', {
    name: el.value,
    category: 'Companion talent',
    source: c.details.Source,
    wiki: t.url + '#' + (t.talents as Record<string, string>)[el.value],
  })
  el.value = ''
}
function undo() {
  if (removed.value) props.sheet.companions.push(removed.value)
  removed.value = undefined
}
function create() {
  props.sheet.companions.push(actor.parse({ details: { Source: source.value } }))
}
</script>
<template>
  <div class="stack">
    <div class="line wrap">
      <label>
        Companion source
        <select aria-label="Companion source" v-model="source">
          <option v-for="s in [...sources, 'Beastmastery', 'Familiar', 'Other']">{{ s }}</option>
        </select>
      </label>
      <button class="primary" @click="create">Add companion</button>
      <button v-if="removed" @click="undo">Undo removal</button>
    </div>
    <p v-if="cohorts.length" :role="used > effectiveRanks(a, 'Diplomacy') ? 'alert' : 'status'">
      Cohort HD · {{ used }} / {{ effectiveRanks(a, 'Diplomacy') }}
      <b v-if="used > effectiveRanks(a, 'Diplomacy')">Over recruitment limit</b>
    </p>
    <section v-for="(c, i) in sheet.companions" :key="c.id" class="panel companionCard">
      <h2>{{ nameOf(c) }} · {{ c.details.Source || 'Companion' }}</h2>
      <div class="fields">
        <label>
          Companion name
          <input v-model="c.name" />
        </label>
        <label>
          Source
          <select v-model="c.details.Source" @change="delete c.details.Form">
            <option v-for="s in [...sources, 'Beastmastery', 'Familiar', 'Other']">{{ s }}</option>
          </select>
        </label>
        <label v-if="template(c)">
          {{ c.details.Source === 'Leadership' ? 'Cohort type' : 'Base form' }}
          <select
            :aria-label="c.details.Source === 'Leadership' ? 'Cohort type' : 'Base form'"
            v-model="c.details.Form"
          >
            <option v-for="n in Object.keys(template(c)!.bases)">{{ n }}</option>
          </select>
        </label>
        <label v-if="c.details.Source === 'Conjuration'">
          Archetype
          <select v-model="c.details.Archetype">
            <option value="">Standard</option>
            <option
              v-for="n in template(c)?.forms"
              :disabled="n === 'Warrior' && c.details.Form !== 'Biped'"
            >
              {{ n }}
            </option>
          </select>
        </label>
      </div>
      <p v-if="template(c) && !knownSpheres(a).includes(c.details.Source)" role="alert">
        {{ c.details.Source }} sphere not selected.
      </p>
      <template v-for="p in [companionStats(a, c)]">
        <label v-if="c.details.Source === 'Leadership' && p.maximum">
          Cohort HD
          <select
            :value="c.nums['Cohort HD'] || p.maximum"
            @change="c.nums['Cohort HD'] = Number(($event.target as HTMLSelectElement).value)"
          >
            <option v-for="n in p.maximum">{{ n }}</option>
          </select>
        </label>
        <p v-if="template(c)">
          {{ c.details.Source === 'Leadership' ? 'Diplomacy ranks' : 'Caster level' }} {{ p.scale }} ·
          {{ p.summary }}
        </p>
        <div class="line wrap">
          <b>HP {{ c.hp }} / {{ p.hp }} · AC {{ p.ac }}</b>
          <Track v-model="c.hp" :label="'Companion HP ' + (i + 1)" />
          <button @click="c.hp = p.hp">Restore</button>
        </div>
        <p>{{ p.speed }} {{ p.attack }}</p>
      </template>
      <p v-for="item in c.attacks">{{ item.name }} {{ item.bonus }} {{ item.damage }}</p>
      <label v-if="template(c)">
        Companion talent
        <select aria-label="Companion talent" value="" @change="learn(c, $event)">
          <option value="" disabled>Choose a talent…</option>
          <option
            v-for="n in Object.keys(template(c)!.talents).filter((n) =>
              c.details.Source === 'Leadership' ? n.includes('(cohort') : /\((form|type)\)/.test(n),
            )"
          >
            {{ n }}
          </option>
        </select>
      </label>
      <p v-for="f in c.features.filter((f) => !f.archived)">
        {{ f.name }} · {{ f.notes }}
        <button v-if="f.category === 'Companion talent'" @click="remove(c, 'features', f.id)">
          Remove
        </button>
      </p>
      <label>
        {{
          c.details.Source === 'Leadership'
            ? 'Recruitment, tradition & equipment'
            : 'Abilities, form talents & equipment'
        }}
        <textarea v-model="c.details.Reference" />
      </label>
      <div class="line wrap">
        <button @click="sheet.companions.push({ ...copy(c), id: uid(), name: nameOf(c) + ' (copy)' })">
          Duplicate companion
        </button>
        <button class="danger" @click="removed = sheet.companions.splice(i, 1)[0]">
          Remove companion
        </button>
      </div>
    </section>
  </div>
</template>
