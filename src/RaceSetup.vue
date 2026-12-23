<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Actor } from './model.ts'
import { creation, traits } from './movement.ts'
import Modal from './Modal.vue'
const props = defineProps<{ a: Actor }>()
const open = ref(false)
const race = computed(() => props.a.ancestry!)
const values = computed(() => race.value.creation ?? creation.parse({}))
const used = computed(() => Object.values(values.value).reduce((n, v) => n + v, 0))
function set(key: (typeof traits)[number], event: Event) {
  const next = creation.parse({
    ...values.value,
    [key]: Number((event.target as HTMLSelectElement).value),
  })
  race.value.creation = next
  race.value.speed = 20 + 10 * next.Legs
}
</script>
<template>
  <button @click="open = true">Race setup</button>
  <Teleport to="body">
    <Modal v-if="open" :title="race.name + ' setup'" @close="open = false">
      <label>
        Base size
        <select v-model="race.size" aria-label="Base size">
          <option>Small</option>
          <option>Medium</option>
        </select>
      </label>
      <template v-if="race.name === 'Created'">
        <p>Movement traits · {{ used }} / 4 creation points. Reserve unused points for other traits.</p>
        <div class="fields">
          <label v-for="key in traits" :key="key">
            {{ key }}
            <select :aria-label="key" :value="values[key]" @change="set(key, $event)">
              <option v-for="n in 5 - used + values[key]" :value="n - 1">{{ n - 1 }}</option>
            </select>
          </label>
        </div>
        <p v-if="!values.Legs">
          Arm movement assumes two free hands. Use a −15 ft speed effect when occupied.
        </p>
        <p v-if="values.Wings === 1">Glide only. A second pair grants flight.</p>
        <p v-if="values.Wings >= 2">
          Flight · 30 ft ({{ ['clumsy', 'average', 'perfect'][values.Wings - 2] }})
        </p>
        <p v-if="values.Legs > 1">
          Quadruped carrying capacity · +{{ 4 * (values.Legs - 1) }} CMD against trips.
        </p>
      </template>
    </Modal>
  </Teleport>
</template>
