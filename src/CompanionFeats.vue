<script setup lang="ts">
import { computed, ref } from 'vue'
import { add, remove, wikiLink, type Actor } from './model.ts'
import { companionFeats, featName, featChoice, featTargets } from './companionCombat.ts'
import type { companionStats } from './companions.ts'
import Modifiers from './Modifiers.vue'
import traditions from './traditions.json'
const props = defineProps<{ c: Actor; p: ReturnType<typeof companionStats> }>()
const feats = computed(() => props.c.features.filter((f) => f.category === 'Feat' && !f.archived))
const pick = ref(''),
  other = ref(''),
  target = ref('')
const names = computed(() => {
  const p = props.p,
    taken = feats.value.map(featName)
  return companionFeats.filter((name) => {
    if (
      taken.includes(name) &&
      ![...featTargets, 'Improved Natural Armor', 'Skill Focus'].includes(name)
    )
      return false
    const [str, dex, con] = p.scores
    if (name === 'Dodge') return dex >= 13
    if (name === 'Weapon Focus') return p.bab >= 1 && p.natural.length + p.weapons.length > 0
    if (name === 'Improved Natural Attack') return p.bab >= 4 && p.natural.length > 0
    if (name === 'Multiattack') return p.naturalCount >= 3 && !p.notes.includes('Multiattack')
    if (name === 'Power Attack') return str >= 13 && p.bab >= 1
    if (name === 'Improved Natural Armor')
      return con >= 13 && (props.c.details.Source === 'Conjuration' || props.c.details.Kind === 'Undead')
    if (name === 'Armor Focus') return !!p.armor && p.bab >= 1
    if (name === 'Shield Focus') return !!p.shield && p.bab >= 1
    if (name.startsWith('Improved ') && /Will|Fortitude|Reflexes/.test(name))
      return taken.includes(name.slice(9))
    return true
  })
})
const targets = computed(() =>
  (pick.value === 'Armor Focus'
    ? [props.p.armor]
    : [...props.p.natural, ...(pick.value === 'Weapon Focus' ? props.p.weapons : [])]
  ).filter((n) => !feats.value.some((f) => featName(f) === pick.value && featChoice(f) === n)),
)
const urls: Record<string, string> = traditions.Feat
const selected = computed(() => (pick.value === 'Other' ? other.value.trim() : pick.value))
const full = computed(() => props.p.featSlots !== null && feats.value.length >= props.p.featSlots)
function learn() {
  const name = selected.value
  if (!name || full.value || (featTargets.includes(name) && !targets.value.includes(target.value)))
    return
  add(props.c, 'features', {
    name,
    category: 'Feat',
    source: props.c.details.Source,
    choices: featTargets.includes(name) ? { Target: target.value } : {},
    wiki: Object.hasOwn(urls, name) ? urls[name] : '',
  })
  pick.value = other.value = target.value = ''
}
</script>
<template>
  <div class="cardFeats">
    <h3>Feats · {{ feats.length }}{{ p.featSlots === null ? '' : ' / ' + p.featSlots }}</h3>
    <small v-if="p.featSlots !== null && feats.length > p.featSlots" role="alert">
      Extra feats are saved and inactive until slots return.
    </small>
    <div class="line wrap">
      <details v-for="(f, i) in feats" :key="f.id">
        <summary>
          {{ f.name }}{{ featChoice(f) ? ' · ' + featChoice(f) : ''
          }}{{ p.featSlots !== null && i >= p.featSlots ? ' · inactive' : '' }}
        </summary>
        <a v-if="wikiLink(f.wiki)" :href="wikiLink(f.wiki)" target="_blank" rel="noopener">Rules</a>
        <label>
          Notes
          <input v-model="f.notes" />
        </label>
        <Modifiers :a="c" :list="f.modifiers" />
        <button :aria-label="'Remove ' + f.name" @click="remove(c, 'features', f.id)">
          Remove feat
        </button>
      </details>
    </div>
    <label v-if="feats.some((f) => f.name === 'Power Attack')" class="check">
      <input type="checkbox" true-value="yes" false-value="" v-model="c.details.Power" />
      Use Power Attack
    </label>
    <div class="line wrap" v-if="!full">
      <label>
        Companion feat
        <select aria-label="Companion feat" v-model="pick" @change="target = ''">
          <option value="">Choose a feat…</option>
          <option v-for="n in names" :key="n">{{ n }}</option>
          <option value="Other">Other feat or replacement…</option>
        </select>
      </label>
      <label v-if="featTargets.includes(pick)">
        Applies to
        <select v-model="target" aria-label="Feat target">
          <option value="">Choose…</option>
          <option v-for="n in targets">{{ n }}</option>
        </select>
      </label>
      <template v-if="pick === 'Other'">
        <label>
          Feat name
          <input v-model="other" :list="'feat-' + c.id" />
        </label>
        <datalist :id="'feat-' + c.id"><option v-for="(_, n) in urls" :value="n" /></datalist>
      </template>
      <button
        :disabled="!selected || (featTargets.includes(pick) && !targets.includes(target))"
        @click="learn"
      >
        Add feat
      </button>
    </div>
    <small v-if="pick === 'Other'">
      Check prerequisites with your GM. Open the feat after adding it to record its effects on this card.
    </small>
  </div>
</template>
<style scoped>
.cardFeats h3 {
  margin: 0 0 6px;
}
details {
  border: 1px solid var(--line);
  border-radius: 8px;
  background: var(--paper);
  padding: 5px 10px;
  max-width: 100%;
}
details[open] {
  width: 100%;
}
.line {
  align-items: end;
}
</style>
