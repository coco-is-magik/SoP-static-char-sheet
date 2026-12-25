import { computed, isReactive, type ComputedRef } from 'vue'
import type { Actor } from './model.ts'

// Share a calculation across panels and skill rows. Vue tracks the fields read
// by the calculation, so editing one character cannot invalidate another.
// Plain sheet objects (including the automation API) have no change tracking.
export function derived<T>(calculate: (actor: Actor) => T) {
  const values = new WeakMap<Actor, ComputedRef<T>>()
  return (actor: Actor) => {
    if (!isReactive(actor)) return calculate(actor)
    let value = values.get(actor)
    if (!value) {
      value = computed(() => calculate(actor))
      values.set(actor, value)
    }
    return value.value
  }
}
