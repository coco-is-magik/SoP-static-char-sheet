<script setup lang="ts">
import { computed } from 'vue'
import type { Actor } from './model.ts'
import { curseKey, curseSource, innateCurse, otherCurses, presetKey } from './innateCurse.ts'
import { curseName } from './curseData.ts'
import { describe } from './effects.ts'
const props = defineProps<{ a: Actor; feature?: Actor['features'][number] }>()
const source = computed(() => curseSource(props.a))
const curse = computed(() =>
  source.value && source.value.id === props.feature?.id ? innateCurse(props.a) : undefined,
)
const raw = computed(() => source.value?.value ?? '')
const current = computed(() => curseName(raw.value) || raw.value)
function set(key: string, e: Event) {
  const value = (e.target as HTMLInputElement).value
  function write(name: string, v: string) {
    if (props.feature) props.feature.choices = { ...props.feature.choices, [name]: v }
    else props.a.details[presetKey(name)] = v
  }
  if (key === curseKey) {
    for (const field of [
      'Element',
      'Combat language',
      'Second language',
      'Class skill',
      'Animal',
      'Bonded site',
    ])
      if (source.value?.read(field)) write(field, '')
  }
  if (key === 'Combat language' && source.value?.read('Second language') === value)
    write('Second language', '')
  write(key, value)
}
</script>
<template>
  <section v-if="curse" :id="a.cardTraining ? undefined : 'innate-curse'" class="curse">
    <strong v-if="!feature">Innate Curse · {{ curse.origin }}</strong>
    <div class="fields">
      <label>
        Curse hindrance
        <select aria-label="Innate Curse Oracle curse" :value="current" @change="set(curseKey, $event)">
          <option value="">Choose a curse…</option>
          <option v-if="current && !curse.active" :value="current" disabled>{{ raw }} · saved</option>
          <option v-for="n in curse.options" :key="n">{{ n }}</option>
        </select>
      </label>
      <label v-for="field in curse.fields" :key="field.key">
        {{ field.key }}
        <select
          v-if="field.options"
          :aria-label="'Innate Curse ' + field.key"
          :value="field.value"
          @change="set(field.key, $event)"
        >
          <option value="">Choose…</option>
          <option v-for="v in field.options" :key="v">{{ v }}</option>
        </select>
        <input
          v-else
          :aria-label="'Innate Curse ' + field.key"
          :value="source?.read(field.key)"
          @input="set(field.key, $event)"
        />
      </label>
    </div>
    <small v-if="curse.issue" role="status">{{ curse.issue }}</small>
    <template v-if="curse.active">
      <div class="line wrap">
        <a :href="curse.url" target="_blank" rel="noopener">{{ curse.name }} reference</a>
        <b>MSB {{ curse.msb }}</b>
        <span>{{ curse.mode }}</span>
      </div>
      <p>{{ curse.hindrance }}</p>
      <small v-if="curse.modifiers.length">
        Applied · {{ curse.modifiers.map(describe).join(' · ') }}
      </small>
      <template v-if="curse.mastery">
        <small v-if="curse.spellPoints">
          Curse Mastery · +{{ curse.spellPoints }} spell points in place of spells known at
          {{ curse.spellLevels.join(', ') }} MSB.
        </small>
        <ul v-if="curse.benefits.length">
          <li v-for="b in curse.benefits" :key="b.level">
            <b>MSB {{ b.level }}</b>
            · {{ b.text }}
          </li>
        </ul>
      </template>
      <small v-else>
        Only
        <a href="https://spheresofpower.wikidot.com/drawback-feats#toc19" target="_blank" rel="noopener">
          Curse Mastery
        </a>
        unlocks benefits here. It replaces spells known with bonus spell points.
      </small>
    </template>
    <small>
      <a :href="curse.drawbackUrl" target="_blank" rel="noopener">Innate Curse</a>
      is a permanent casting drawback. Choose the hindrance with your GM.
      <template v-if="otherCurses(a).size">Your other curse must differ in type and benefits.</template>
    </small>
  </section>
</template>
<style scoped>
.curse {
  border-left: 3px solid var(--line);
  padding-left: 12px;
  display: grid;
  gap: 6px;
  margin: 8px 0;
}
.curse p,
.curse ul {
  margin: 0;
}
.curse ul {
  padding-left: 1.25rem;
}
.curse b {
  font-size: 0.9em;
}
</style>
