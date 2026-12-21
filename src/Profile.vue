<script setup lang="ts">
import { ref } from 'vue'
import { type Actor, bio, level } from './model.ts'
import Rows from './Rows.vue'
import Num from './Num.vue'
defineProps<{ a: Actor }>()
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
  <div class="line profile">
    <img :src="a.portrait || '/ranger.webp'" alt="Portrait" />
    <label class="button">
      Change portrait
      <input hidden type="file" accept="image/jpeg,image/png,image/webp" @change="portrait($event, a)" />
    </label>
    <button v-if="a.portrait" @click="a.portrait = ''">Reset</button>
  </div>
  <p v-if="error">{{ error }}</p>
  <label>
    Character name
    <input v-model="a.name" placeholder="Unnamed Character" />
  </label>
  <div class="fields">
    <label v-for="key in bio" :key="key">
      {{ key }}
      <input v-model="a.details[key]" />
    </label>
  </div>
  <h3>Classes · Level {{ level(a) }}</h3>
  <Rows :a="a" k="classes" label="class">
    <template #summary="{ i }">· Level {{ a.classes[i].level }}</template>
    <template #default="{ i }">
      <div class="fields">
        <label>
          Level
          <Num label="Class level" :min="0" v-model="a.classes[i].level" />
        </label>
        <label>
          Caster level
          <Num label="Caster level" v-model="a.classes[i].cl" />
        </label>
        <label>
          BAB
          <Num label="Class BAB" v-model="a.classes[i].bab" />
        </label>
        <label>
          Skill ranks
          <Num label="Class skill ranks" v-model="a.classes[i].ranks" />
        </label>
        <label>
          Hit die
          <input v-model="a.classes[i].hd" />
        </label>
      </div>
    </template>
  </Rows>
</template>
