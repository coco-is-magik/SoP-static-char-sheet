<script setup lang="ts">
import { type Actor, sphereText, magicStats } from './model.ts'
import { Sparkles, Orbit, BookOpen, Flame } from 'lucide-vue-next'
import Rows from './Rows.vue'
import Panel from './Panel.vue'
import Track from './Track.vue'
import { stat } from './model.ts'
import ResourceAdjust from './ResourceAdjust.vue'
import Num from './Num.vue'
import StatEdit from './StatEdit.vue'
import Features from './Features.vue'
defineProps<{ a: Actor }>()
</script>
<template>
  <div class="columns">
    <div class="stack">
      <Panel id="sp" title="Spell Points & Focus" :icon="Sparkles">
        <div class="fields">
          <label>
            Current
            <Num label="Current spell points" v-model="a.sp" />
          </label>
          <label>
            Temporary
            <Num label="Temporary spell points" v-model="a.tempSp" />
          </label>
        </div>
        <ResourceAdjust v-model="a.sp" :maximum="stat(a, 'Spell points')" />
        <StatEdit :a="a" k="Spell points" />
        <div class="line wrap">
          <label class="check">
            <input type="checkbox" v-model="a.focus" />
            Martial focus
          </label>
          <label class="check">
            <input type="checkbox" v-model="a.greater" />
            Greater focus
          </label>
        </div>
      </Panel>
      <Panel title="Resource Pools" :icon="Flame">
        <Rows :a="a" k="pools" label="pool">
          <template #after="{ i }">
            <Track :label="a.pools[i].name + ' current'" v-model="a.pools[i].current" />
            / {{ a.pools[i].max }}
          </template>
          <template #default="{ i }">
            <label>
              Maximum
              <Num label="Pool maximum" v-model="a.pools[i].max" />
            </label>
          </template>
        </Rows>
      </Panel>
      <Panel title="Casting & Traditions" :icon="BookOpen">
        <div class="fields">
          <label v-for="key in sphereText.slice(0, 3)">
            {{ key }}
            <input v-model="a.details[key]" />
          </label>
        </div>
        <details>
          <summary>Magic statistics & save DCs</summary>
          <p>
            Enter base MSB and half-level terms manually. CAM is shared with spell points. Clear
            overrides to resume calculations.
          </p>
          <StatEdit v-for="k in magicStats" :key="k" :a="a" :k="k" />
        </details>
        <label v-for="key in sphereText.slice(3)">
          {{ key }}
          <textarea rows="3" v-model="a.details[key]" />
        </label>
      </Panel>
    </div>
    <Panel title="Spheres & Talents" :icon="Orbit">
      <Rows :a="a" k="spheres" label="sphere">
        <template #summary="{ i }">
          <small>
            CL {{ a.spheres[i].cl || '—' }} · DC {{ a.spheres[i].dc || '—' }} ·
            {{ a.features.filter((f) => f.sphere === a.spheres[i].id && !f.archived).length }} linked
          </small>
        </template>
        <template #default="{ i }">
          <div class="fields">
            <label>
              Caster level
              <input v-model="a.spheres[i].cl" />
            </label>
            <label>
              Save DC
              <input v-model="a.spheres[i].dc" />
            </label>
          </div>
          <h3>Talents & abilities</h3>
          <Features :a="a" :sphere="a.spheres[i].id" />
        </template>
      </Rows>
      <p>Open a sphere to add talents. Linked entries also appear in Abilities and Advancement.</p>
    </Panel>
  </div>
</template>
