<script setup lang="ts">
import { computed, ref, reactive } from 'vue'
import { type Actor } from './model.ts'
import { pins, spending, applyChanges, restPreview, type Rest } from './playTools.ts'
import { resources } from './playTools.ts'
import { companionStats } from './companions.ts'
import Panel from './Panel.vue'
import { Moon } from 'lucide-vue-next'
const props = defineProps<{ a: Actor; cards: Actor[] }>()
const actions = computed(() => pins(props.a))
const rest = reactive<Required<Rest>>({
  spellPoints: true,
  newDay: true,
  dismiss: false,
  poolKeys: [],
  healing: {},
})
const preview = computed(() => restPreview(props.a, props.cards, rest))
const last = ref<ReturnType<typeof restPreview>>([])
const message = ref('')
function perform(changes: typeof last.value, undo = false) {
  const ok = applyChanges(props.a, props.cards, changes, undo)
  if (ok) last.value = undo ? [] : changes
  message.value = ok
    ? undo
      ? 'Undone'
      : changes.map((x) => x.label + ' → ' + (x.after ?? 'cleared')).join(' · ')
    : 'Balance changed. Check current values.'
}
</script>
<template>
  <Panel title="Quick actions and rest" :icon="Moon">
    <small v-if="!actions.length">
      Pin class powers in Abilities or open an ability or talent to pin it here.
    </small>
    <article v-for="p in actions" class="classCard" :key="p.id">
      <div class="line wrap">
        <b>{{ p.name }}</b>
        <a v-if="p.url" :href="p.url" target="_blank" rel="noopener">Rules</a>
        <small>
          {{ [p.action, p.range, p.dc ? 'DC ' + p.dc : '', p.duration].filter(Boolean).join(' · ') }}
        </small>
        <template v-if="p.key">
          {{ p.remaining }} {{ p.resource }}
          <button :disabled="!p.canSpend" @click="perform(spending(a, p.id))">Spend {{ p.cost }}</button>
        </template>
      </div>
      <small>{{ p.notes }}</small>
    </article>
    <details>
      <summary>Rest preview</summary>
      <label class="check">
        <input type="checkbox" v-model="rest.newDay" />
        Following day · lift resummoning blocks
      </label>
      <label class="check">
        <input type="checkbox" v-model="rest.spellPoints" />
        Recover spell points and Conjuration resources
      </label>
      <label class="check" v-if="cards.some((c) => c.details.Summoned)">
        <input type="checkbox" v-model="rest.dismiss" />
        Dismiss active summons
      </label>
      <div v-if="rest.spellPoints" class="fields">
        <label v-for="c in cards.filter((c) => !c.details.Parked && c.details.Source === 'Conjuration')">
          {{ c.name || 'Companion' }} · HP recovered ({{ c.hp }} / {{ companionStats(a, c, cards).hp }})
          <input type="number" min="0" v-model.number="rest.healing[c.id]" placeholder="0" />
        </label>
      </div>
      <label v-for="p in resources(a)" class="check">
        <input type="checkbox" v-model="rest.poolKeys" :value="p.key" />
        Refill {{ p.name }} · {{ p.current }} / {{ p.max }}
      </label>
      <p v-for="x in preview">{{ x.label }} · {{ x.before ?? '—' }} → {{ x.after ?? 'cleared' }}</p>
      <button :disabled="!preview.length" @click="perform(preview)">Apply rest</button>
    </details>
    <div class="line wrap" v-if="message">
      <span role="status">{{ message }}</span>
      <button v-if="last.length" @click="perform(last, true)">Undo last action</button>
    </div>
  </Panel>
</template>
