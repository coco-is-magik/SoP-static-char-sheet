<script setup lang="ts">
import { onMounted, ref, onBeforeUnmount } from 'vue'
import { X } from 'lucide-vue-next'
defineProps<{ title: string }>()
defineEmits(['close'])
const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value?.showModal())
onBeforeUnmount(() => dialog.value?.close())
</script>
<template>
  <dialog ref="dialog" :aria-label="title" @cancel.prevent="$emit('close')" @click.self="$emit('close')">
    <div class="dialogInner">
      <header class="line">
        <h2>{{ title }}</h2>
        <button aria-label="Close" @click="$emit('close')"><X /></button>
      </header>
      <slot />
    </div>
  </dialog>
</template>
