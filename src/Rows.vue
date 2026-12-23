<script setup lang="ts">
import { ref, nextTick } from 'vue'
import { ChevronDown, Plus, Trash2, Copy, ExternalLink } from 'lucide-vue-next'
import { add, remove, uid, copy, wikiLink, type Actor, type ListKey } from './model.ts'
const props = defineProps<{
  a: Actor
  k: ListKey
  label: string
  include?: string[]
  seed?: Record<string, unknown>
  noAdd?: boolean
  inline?: boolean
}>()
const open = ref('')
const root = ref<HTMLElement>()
async function edit(id: string) {
  open.value = id
  await nextTick()
  const editor = Array.from(root.value?.querySelectorAll<HTMLElement>('.editor') ?? []).find(
    (el) => el.dataset.record === id,
  )
  editor?.querySelector<HTMLElement>('input, select')?.focus()
}
function duplicate(id: string) {
  const obj = props.a[props.k].find((o) => o.id === id)!
  const record = { ...copy(obj), id: uid(), name: obj.name + ' (copy)' }
  ;(props.a[props.k] as { id: string }[]).push(record)
  edit(record.id)
}
function del(id: string) {
  const warning = {
    containers: ' Items will move out of this container.',
    budgets: ' Assigned abilities will become free.',
    spheres: ' Linked abilities will be ungrouped.',
  }
  if (confirm('Remove this ' + props.label + '?' + (warning[props.k as keyof typeof warning] || '')))
    remove(props.a, props.k, id)
}
defineExpose({ edit })
</script>
<template>
  <div ref="root" class="records">
    <template v-for="(obj, i) in a[k]" :key="obj.id">
      <article v-if="!include || include.includes(obj.id)" :class="{ expanded: open === obj.id }">
        <div v-if="!inline" class="line rowtop">
          <slot name="before" :i="i" />
          <button
            class="plain summary"
            :aria-expanded="open === obj.id"
            @click="open = open === obj.id ? '' : obj.id"
          >
            <span>
              <strong>{{ obj.name || 'Unnamed ' + label }}</strong>
              <slot name="summary" :i="i" />
            </span>
            <ChevronDown />
          </button>
          <a
            v-if="'wiki' in obj && wikiLink(obj.wiki)"
            :href="wikiLink(obj.wiki)"
            title="Open reference"
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink />
          </a>
          <slot name="after" :i="i" />
        </div>
        <div v-if="inline || open === obj.id" class="editor" :data-record="obj.id">
          <slot name="name" :i="i">
            <label>
              Name
              <input v-model="obj.name" :aria-label="label + ' name'" />
            </label>
          </slot>
          <slot :i="i" />
          <template v-if="'wiki' in obj">
            <label>
              Wiki link
              <input type="url" v-model="obj.wiki" placeholder="https://…" />
            </label>
            <small v-if="obj.wiki && !wikiLink(obj.wiki)">Use a full http or https address.</small>
          </template>
          <label v-if="'notes' in obj">
            Notes
            <textarea rows="3" v-model="obj.notes" />
          </label>
          <div class="line">
            <button class="danger" @click="del(obj.id)">
              <Trash2 />
              Remove
            </button>
            <button @click="duplicate(obj.id)">
              <Copy />
              Copy
            </button>
            <button v-if="!inline" class="primary" @click="open = ''">Done</button>
          </div>
        </div>
      </article>
    </template>
    <button v-if="!noAdd" class="add" @click="edit(add(a, k, seed))">
      <Plus />
      Add {{ label }}
    </button>
  </div>
</template>
