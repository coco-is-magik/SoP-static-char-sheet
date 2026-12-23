<script setup lang="ts">
import { computed, ref } from 'vue'
const props = defineProps<{
  label: string
  options: readonly string[]
  modelValue?: string
  empty?: string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const editing = ref(false)
const custom = computed(
  () => editing.value || (!!props.modelValue && !props.options.includes(props.modelValue)),
)
function select(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  editing.value = value === ':custom'
  if (!editing.value) emit('update:modelValue', value)
}
function editCustom(event: Event) {
  editing.value = true
  emit('update:modelValue', (event.target as HTMLInputElement).value)
}
</script>
<template>
  <div>
    <label>
      {{ label }}
      <select :aria-label="label" :value="custom ? ':custom' : modelValue || ''" @change="select">
        <option value="">{{ empty || 'Not set' }}</option>
        <option value=":custom">Custom</option>
        <option v-for="name in options" :key="name" :value="name">{{ name }}</option>
      </select>
    </label>
    <label v-if="custom">
      Custom {{ label.toLowerCase() }}
      <input
        :aria-label="'Custom ' + label.toLowerCase()"
        :value="modelValue"
        @input="editCustom"
      />
    </label>
  </div>
</template>
