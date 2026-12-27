<script setup lang="ts">
import { ChevronDown, ExternalLink } from 'lucide-vue-next'
import { wikiLink } from './model.ts'
defineProps<{ name: string; expanded: boolean; wiki?: string }>()
defineEmits<{ toggle: [] }>()
</script>
<template>
  <button type="button" class="plain summary" :aria-expanded="expanded" @click="$emit('toggle')">
    <span>
      <strong>{{ name }}</strong>
      <slot />
    </span>
    <ChevronDown />
  </button>
  <a
    v-if="wiki && wikiLink(wiki)"
    :href="wikiLink(wiki)"
    title="Open reference"
    target="_blank"
    rel="noopener noreferrer"
  >
    <ExternalLink />
  </a>
</template>
