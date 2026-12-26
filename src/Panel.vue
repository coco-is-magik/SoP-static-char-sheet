<script setup lang="ts">
import type { Component } from 'vue'
import { ChevronRight, ChevronDown } from 'lucide-vue-next'
import { usePanel } from './layout.ts'
const props = defineProps<{ title: string; icon?: Component; inline?: boolean }>()
const { panel, closed, arranged, toggle, key, start, move, touchMove, end, cancel, click } =
  usePanel(props)
</script>
<template>
  <section v-if="inline" class="stack">
    <h3>{{ title }}</h3>
    <slot />
  </section>
  <section
    v-else
    class="panel"
    ref="panel"
    :data-panel="title"
    :class="{ arranged }"
    @reveal="closed && toggle()"
  >
    <header
      @pointerdown="start"
      @pointermove="move"
      @touchmove="touchMove"
      @pointerup="end"
      @pointercancel="cancel"
      @lostpointercapture="cancel"
      @click="click"
    >
      <component v-if="icon" :is="icon" />
      <h2>
        <button
          type="button"
          class="panelToggle"
          :aria-expanded="!closed"
          :aria-label="'Toggle ' + title"
          title="Click to collapse or expand. Drag to insert, or use Alt + arrow keys."
          @keydown="key"
        >
          <component :is="closed ? ChevronRight : ChevronDown" />
          {{ title }}
        </button>
      </h2>
      <span class="ornament"></span>
      <span v-if="$slots.action" class="panelActions" @click.stop @pointerdown.stop>
        <slot name="action" />
      </span>
    </header>
    <div v-show="!closed" class="inside"><slot /></div>
  </section>
</template>
