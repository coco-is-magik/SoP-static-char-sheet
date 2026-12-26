<script setup lang="ts">
import { ref } from 'vue'
import { Camera, PawPrint } from 'lucide-vue-next'
import type { Actor } from './model.ts'
defineProps<{ a: Actor; companion?: boolean }>()
const picker = ref<HTMLInputElement>()
const error = ref('')
async function portrait(e: Event, a: Actor) {
  const target = e.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return
  target.value = ''
  try {
    const bitmap = await createImageBitmap(file)
    const size = Math.min(bitmap.height, bitmap.width)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = Math.min(640, size)
    canvas
      .getContext('2d')!
      .drawImage(
        bitmap,
        (bitmap.width - size) / 2,
        (bitmap.height - size) / 2,
        size,
        size,
        0,
        0,
        canvas.width,
        canvas.height,
      )
    bitmap.close()
    a.portrait = canvas.toDataURL('image/jpeg', 0.9)
    error.value = ''
  } catch {
    error.value = 'Could not load this portrait. Choose a JPEG, PNG or WebP.'
  }
}
</script>
<template>
  <div>
    <button
      class="portrait"
      :aria-label="companion ? 'Change companion portrait' : 'Change portrait'"
      @click="picker?.click()"
    >
      <PawPrint v-if="companion && !a.portrait" class="emptyPortrait" aria-hidden="true" />
      <img v-else :src="a.portrait || '/ranger.webp'" alt="" />
      <span><Camera /></span>
    </button>
    <input
      hidden
      type="file"
      ref="picker"
      accept="image/jpeg,image/png,image/webp"
      @change="portrait($event, a)"
    />
    <div v-if="a.portrait"><button class="plain" @click="a.portrait = ''">Reset portrait</button></div>
    <p v-if="error" role="alert">{{ error }}</p>
  </div>
</template>
