<script setup lang="ts">
import { computed, inject } from 'vue'
import { Infinity as Constant } from 'lucide-vue-next'
import Panel from './Panel.vue'
import type { Actor } from './model.ts'
import { persistentEffects } from './persistentEffects.ts'
const props = defineProps<{ a: Actor }>()
const effects = computed(() => persistentEffects(props.a))
const navigate = inject<(tab: string, id: string) => void>('navigate')
function toggle(id?: string) {
  const b = props.a.oathBoons.find((b) => b.id === id)
  if (b) b.suppressed = !b.suppressed
}
</script>
<template>
  <Panel v-if="effects.length" id="persistent" title="Persistent effects" :icon="Constant">
    <article v-for="e in effects" :key="e.boonId ?? e.source + e.name">
      <div class="line wrap">
        <strong>{{ e.name }}</strong>
        <small>{{ e.status }}</small>
        <button v-if="e.toggle" :aria-label="e.toggle + ' ' + e.name" @click="toggle(e.boonId)">
          {{ e.toggle }}
        </button>
      </div>
      <p>{{ e.detail }}</p>
      <div class="line wrap">
        <a :href="e.url" target="_blank" rel="noopener">{{ e.source }} ↗</a>
        <a v-for="link in e.links" :key="link.url" :href="link.url" target="_blank" rel="noopener">
          {{ link.label }} ↗
        </a>
        <button class="plain" @click="navigate?.(e.edit === 'oaths' ? 'Abilities' : 'Spheres', e.edit)">
          Edit source →
        </button>
      </div>
    </article>
  </Panel>
</template>
<style scoped>
article {
  overflow-wrap: anywhere;
}
article + article {
  border-top: 1px solid var(--line);
  margin-top: 10px;
  padding-top: 10px;
}
article p {
  margin: 0.25rem 0;
}
article a {
  font-size: 0.89rem;
}
</style>
