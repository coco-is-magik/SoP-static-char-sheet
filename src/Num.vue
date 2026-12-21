<script setup lang="ts">
const props = defineProps<{
  modelValue?: number | ''
  label: string
  blank?: boolean
  override?: boolean
  min?: number
  placeholder?: string | number
}>()
const emit = defineEmits(['update:modelValue'])
function change(e: Event) {
  const el = e.target as HTMLInputElement
  if (el.validity.badInput) return
  if (el.value === '') {
    emit('update:modelValue', props.override ? undefined : props.blank ? '' : 0)
  } else if (Number.isFinite(el.valueAsNumber))
    emit('update:modelValue', Math.max(props.min ?? -Infinity, el.valueAsNumber))
}
function sync(e: Event) {
  ;(e.target as HTMLInputElement).value = String(props.modelValue ?? '')
}
</script>
<template>
  <input
    type="number"
    step="any"
    :min="min"
    :placeholder="String(placeholder ?? '')"
    :aria-label="label"
    :title="label"
    :value="modelValue"
    @input="change"
    @blur="sync"
    @focus="($event.target as HTMLInputElement).select()"
  />
</template>
