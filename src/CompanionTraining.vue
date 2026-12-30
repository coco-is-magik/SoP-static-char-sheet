<script setup lang="ts">
import { computed, ref, shallowReactive } from 'vue'
import { type Actor, component, signed, stat } from './model.ts'
import { trainingActor, type CardTraining } from './cardTraining.ts'
import Magic from './Magic.vue'
import Skills from './Skills.vue'
const skillsOpen = ref(false)
const props = defineProps<{ c: Actor; profile: CardTraining }>()
const actor = computed(() => shallowReactive(trainingActor(props.c, props.profile)))
const practitioner = computed(() => props.profile.cohort?.practitioner ?? props.profile.practitioner)
const open = ref(false)
const picked = computed(() =>
  ['Casting tradition', 'Martial tradition', 'Trade tradition']
    .filter((_, i) => [props.profile.casting, props.profile.martial, props.profile.trade][i])
    .map((k) => props.c.details[k])
    .filter(Boolean),
)
</script>
<template>
  <small v-if="practitioner">
    Practitioner {{ practitioner }} {{ signed(component(actor, 'Talent save DC', 'PAM')) }} · Talent save
    DC
    {{ stat(actor, 'Talent save DC') }}
  </small>
  <template
    v-if="
      profile.practitioner !== undefined ||
      (c.details.Source === 'Conjuration' && profile.martial && c.details['Martial tradition'])
    "
  >
    <label class="check">
      <input type="checkbox" v-model="c.focus" />
      Martial focus
    </label>
  </template>
  <details class="cardTraining" @toggle="open = ($event.target as HTMLDetailsElement).open">
    <summary>Traditions, spheres and drawbacks</summary>
    <template v-if="open">
      <small>
        Selections belong to {{ c.name || c.details.Form }}. Check prerequisites and tradition
        restrictions before spending.
      </small>
      <small v-if="c.details.Source === 'Conjuration' && !profile.casting && profile.cl">
        Magical Companion uses Charisma and natural casting. Choose the Mage archetype to use a casting
        tradition.
      </small>
      <Magic :a="actor" :separate-martial="c.details.Source === 'Conjuration'" />
    </template>
  </details>
  <small v-if="picked.length || c.spheres.length">
    {{ [...picked, ...c.spheres.map((s) => s.name)].join(' · ') }}
  </small>
  <details
    v-if="profile.skills"
    class="cardTraining"
    @toggle="skillsOpen = ($event.target as HTMLDetailsElement).open"
  >
    <summary>Companion skills</summary>
    <Skills v-if="skillsOpen" :a="actor" />
  </details>
</template>
<style scoped>
.cardTraining {
  margin-block: 10px;
  border-block: 1px solid var(--line);
  padding-block: 10px;
  min-width: 0;
}
.cardTraining[open] > summary {
  margin-bottom: 0.6rem;
}
.cardTraining :deep(.stack) {
  min-width: 0;
}
</style>
