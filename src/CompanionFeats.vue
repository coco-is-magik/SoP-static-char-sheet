<script setup lang="ts">
import { computed, ref } from 'vue'
import { add, remove, wikiLink, type Actor } from './model.ts'
import { companionFeats, featName, featChoice, featTargets } from './companionCombat.ts'
import type { companionStats } from './companions.ts'
import Modifiers from './Modifiers.vue'
import { searchFeat, companionTitle } from './featCatalog.ts'
import {
  cardFeatCount,
  cardFeatGroups,
  browseCardFeats,
  cardFeatUrl,
  cardPrerequisite as requiresFeat,
} from './companionCatalog.ts'
const filter = ref(''),
  group = ref('')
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
const browsing = computed(() =>
  browseCardFeats(group.value, filter.value, props.c.details.Source === 'Leadership'),
)
const combined = computed(() => {
  const available = props.p.companionOptions
  if (filter.value.trim()) return available.filter((n) => searchFeat(n, filter.value))
  return group.value ? (group.value === 'Sphere feats' ? available : []) : [...names.value, ...available]
})
const others = computed(() =>
  browsing.value
    .map(({ key, names: options }) => ({
      key,
      names: options.filter((n) => {
        if (companionFeats.includes(n)) return names.value.includes(n) && !combined.value.includes(n)
        if (n === 'Basic Magic Training' && props.p.casting) return false
        if (n === 'Advanced Magic Training' && (!props.p.casting || props.p.feats.includes(n)))
          return false
        if (n === 'Extra Spell Points' && !props.p.casting) return false
        return true
      }),
    }))
    .filter((g) => g.names.length),
)
const selected = computed(() => (pick.value === 'Other' ? other.value.trim() : pick.value))
const used = computed(() => feats.value.length - props.p.drawbackFeats.length)
const full = computed(() => props.p.featSlots !== null && used.value >= props.p.featSlots)
function learn() {
  const name = selected.value
  if (name === 'Extra Magic Talent' && !props.p.casting) return
  if (
    pick.value !== 'Other' &&
    !combined.value.includes(name) &&
    !others.value.some((g) => g.names.includes(name))
  )
    return
  if (!name || full.value || (featTargets.includes(name) && !targets.value.includes(target.value)))
    return
  add(props.c, 'features', {
    name,
    category: 'Feat',
    budget: props.c.budgets.find((b) => b.name === 'Feats')?.id || '',
    source: props.c.details.Source,
    choices: featTargets.includes(name) ? { Target: target.value } : {},
    wiki: cardFeatUrl(name),
  })
  filter.value = pick.value = other.value = target.value = ''
}
</script>
<template>
  <div class="cardFeats">
    <h3>Feats · {{ used }}{{ p.featSlots === null ? '' : ' / ' + p.featSlots }}</h3>
    <small v-if="full && p.featSlots === 0">
      No selectable feats at this HD.
      {{
        c.details.Source === 'Faction'
          ? 'The profession uses the first two slots. Choose a feat from 5 HD.'
          : ''
      }}
    </small>
    <p v-if="p.casterFeats.length">From caster · {{ p.casterFeats.join(', ') }}</p>
    <small v-if="p.featSlots !== null && used > p.featSlots" role="alert">
      Extra feats are saved and inactive until slots return.
    </small>
    <div class="line wrap">
      <details v-for="f in feats" :key="f.id">
        <summary>
          {{ f.name }}{{ featChoice(f) ? ' · ' + featChoice(f) : ''
          }}{{ p.inactiveFeats.includes(f.id) ? ' · inactive · ' + p.inactiveFeatReasons[f.id] : '' }}
          {{ p.drawbackFeats.includes(f.id) ? ' · drawback bonus' : '' }}
        </summary>
        <small v-if="requiresFeat(f.name)">Requires {{ requiresFeat(f.name) }}</small>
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
    <template v-for="name in [...p.feats, ...p.casterFeats]">
      <label v-if="companionTitle(name) === 'Variable Size (Companion)'" class="check">
        <input type="checkbox" true-value="yes" false-value="" v-model="c.details.SuppressSize" />
        Suppress Altered Size
      </label>
      <label v-if="companionTitle(name) === 'Manifestation (Companion)'" class="check">
        <input type="checkbox" true-value="yes" false-value="" v-model="c.details.Manifest" />
        Manifest
      </label>
      <template v-if="companionTitle(name) === 'Variable Armaments (Companion)'">
        <label
          v-for="slot in [p.battle ? 'Weapon' : '', p.shieldBearer ? 'Shield' : ''].filter(Boolean)"
        >
          {{ slot }} enhancement exchanged
          <select
            :value="c.nums[slot + ' exchange'] || 0"
            @change="c.nums[slot + ' exchange'] = Number(($event.target as HTMLSelectElement).value)"
          >
            <option v-for="n in Math.min(5, Math.floor(p.hd / 3))">{{ n - 1 }}</option>
          </select>
        </label>
      </template>
    </template>
    <small v-if="!full">
      Search {{ cardFeatCount.toLocaleString('en-US') }} feats across all groups or browse one list.
      Check prerequisites before adding.
    </small>
    <div class="line wrap" v-if="!full">
      <label>
        Browse feats
        <select v-model="group" aria-label="Browse companion feats" @change="filter = pick = ''">
          <option value="">Common picks</option>
          <option v-for="kind in cardFeatGroups" :key="kind">{{ kind }}</option>
        </select>
      </label>
      <label>
        Search feats
        <input
          type="search"
          aria-label="Search companion feats"
          v-model="filter"
          @input="group = pick = ''"
          placeholder="Name or sphere"
        />
      </label>
      <label>
        Companion feat
        <select aria-label="Companion feat" v-model="pick" @change="target = ''">
          <option value="">
            {{ combined.length || others.length ? 'Choose a feat…' : 'No matching feats' }}
          </option>
          <option v-for="n in combined" :key="n">{{ n }}</option>
          <optgroup v-for="g in others" :key="g.key" :label="g.key">
            <option
              v-for="n in g.names"
              :key="n"
              :value="n"
              :disabled="n === 'Extra Magic Talent' && !p.casting"
            >
              {{ n
              }}{{
                n === 'Extra Magic Talent' && !p.casting
                  ? ' · requires casting or Basic Magic Training'
                  : ''
              }}
            </option>
          </optgroup>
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
          <input v-model="other" />
        </label>
      </template>
      <button
        :disabled="!selected || (featTargets.includes(pick) && !targets.includes(target))"
        @click="learn"
      >
        Add feat
      </button>
    </div>
    <small v-if="pick && cardFeatUrl(pick)">
      <a :href="cardFeatUrl(pick)" target="_blank" rel="noopener">Feat rules</a>
      {{ requiresFeat(pick) ? ' · Requires ' + requiresFeat(pick) : '' }}
    </small>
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
