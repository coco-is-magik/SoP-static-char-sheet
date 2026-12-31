<script setup lang="ts">
import { barbarianBuyoff, removesBerserking, specialization } from './progression.ts'
import { racialGift } from './ancestry.ts'
import { computed } from 'vue'
import { type Actor, add, level, remove } from './model.ts'
import { drawbackOptions, rewardCandidates, racialConflict } from './drawbacks.ts'
import spheres from './spheresData.json'
import rewards from './drawbackFeats.json'
import { featUrls } from './featCatalog.ts'
import { cardBudget } from './cardTraining.ts'
const props = defineProps<{ a: Actor; name: string; sphere?: string; grant?: string }>()
const required = computed(() => {
  const gift = racialGift(props.a, props.name)
  return [gift?.drawback, gift?.extraDrawback].filter(Boolean).join(' and ')
})
const training = computed(
  () => props.name === 'Berserker' && specialization(props.a, 'Barbarian Training'),
)
const rules = computed(() => drawbackOptions(props.name))
const available = computed(() =>
  Object.keys(rules.value)
    .filter((n) => !racialConflict(props.a, props.name, n) && !(training.value && removesBerserking(n)))
    .sort(),
)
const selected = computed(() =>
  props.a.features.filter(
    (f) =>
      !f.archived &&
      f.category === 'Drawback' &&
      f.source === 'Sphere drawback' &&
      f.sphere === props.sphere &&
      Object.hasOwn(rules.value, f.name),
  ),
)
function choose(event: Event) {
  const el = event.target as HTMLSelectElement,
    name = el.value
  el.value = ''
  if (!available.value.includes(name)) return
  const a = props.a
  const sphere =
    props.sphere ??
    add(a, 'spheres', {
      name: props.name,
      origin: 'Granted',
      grantSource: props.grant,
      wiki: spheres[props.name as keyof typeof spheres].url,
    })
  const legacy = a.features.find(
    (f) =>
      !f.sphere &&
      !f.archived &&
      f.category === 'Drawback' &&
      f.source === 'Sphere drawback' &&
      f.name === name,
  )
  if (legacy) legacy.sphere = sphere
  else
    add(a, 'features', {
      category: 'Drawback',
      source: 'Sphere drawback',
      sphere,
      name,
      level: level(a),
      wiki: rules.value[name].url,
    })
}
type Feature = Actor['features'][number]
const cardChoices = (d: Feature) =>
  props.a.cardTraining && Object.hasOwn(rewards, d.name) ? rewards[d.name as keyof typeof rewards] : []
function candidates(d: Feature) {
  const options = cardChoices(d)
  return rewardCandidates(props.a, d).filter(
    (f) => !options.length || options.includes(f.name) || f.drawbackId === d.id,
  )
}
const links = (d: Feature) => candidates(d).filter((f) => f.drawbackId === d.id)
const unlearned = (d: Feature) => cardChoices(d).filter((n) => !candidates(d).some((f) => f.name === n))
function assign(d: Feature, slot: number, event: Event) {
  const old = links(d)[slot]
  const id = (event.target as HTMLSelectElement).value
  if (old) delete old.drawbackId
  const name = unlearned(d).find((n) => 'learn:' + n === id)
  if (name) {
    add(props.a, 'features', {
      name,
      category: 'Feat',
      source: d.name,
      budget: cardBudget(props.a, 'Feats').id,
      drawbackId: d.id,
      wiki: featUrls[name],
    })
    return
  }
  const next = candidates(d).find((f) => f.id === id)
  if (next) next.drawbackId = d.id
}
</script>
<template>
  <small v-if="required">{{ required }} · required by racial trait</small>
  <template v-if="Object.keys(rules).length">
    <label>
      Sphere-specific drawback
      <select :aria-label="name + ' drawback'" value="" @change="choose">
        <option value="" disabled>Add {{ name }} drawback…</option>
        <option v-for="n in available" :key="n">{{ n }}</option>
      </select>
    </label>
    <div v-for="d in selected" :key="d.id">
      <div class="line wrap">
        <a :href="rules[d.name].url" target="_blank" rel="noopener">{{ d.name }}</a>
        <button :aria-label="'Remove ' + d.name" @click="remove(a, 'features', d.id)">Remove</button>
      </div>
      <small v-if="training && barbarianBuyoff(a)?.id === d.id">
        Bought off by Barbarian Training. Removing the specialization restores this drawback and its
        saved talent link.
      </small>
      <small v-else-if="racialConflict(a, name, d.name)" role="alert">
        Conflicts with the racial {{ required }} drawback. No additional reward.
      </small>
      <template v-else>
        <small v-if="cardChoices(d).length">
          Choose the bonus feat here. It uses no regular feat slot. Check the linked requirements.
        </small>
        <small v-else-if="rules[d.name].count">
          Learn the required {{ rules[d.name].feat ? 'feat in Abilities' : 'talent below' }}, then select
          it here to waive its cost. Check the linked restrictions.
        </small>
        <label v-for="slot in rules[d.name].count" :key="slot">
          Bonus {{ rules[d.name].feat ? 'feat' : 'talent' }}
          <select
            :aria-label="d.name + ' bonus ' + slot"
            :value="links(d)[slot - 1]?.id || ''"
            @change="assign(d, slot - 1, $event)"
          >
            <option value="">Unassigned</option>
            <option v-for="n in unlearned(d)" :key="n" :value="'learn:' + n">Learn {{ n }}</option>
            <option
              v-for="f in candidates(d)"
              :key="f.id"
              :value="f.id"
              :disabled="!!f.drawbackId && links(d)[slot - 1]?.id !== f.id"
            >
              {{ f.name }}
            </option>
          </select>
        </label>
      </template>
    </div>
  </template>
</template>
