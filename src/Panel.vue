<script setup lang="ts">
import type { Component } from 'vue'
defineProps<{ title: string; icon?: Component }>()
</script>
<template>
  <section class="panel">
    <header>
      <component v-if="icon" :is="icon" />
      <h2>{{ title }}</h2>
      <span class="ornament"></span>
      <slot name="action" />
    </header>
    <div class="inside"><slot /></div>
  </section>
</template>
