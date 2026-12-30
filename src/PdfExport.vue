<script setup lang="ts">
import { computed, ref, toRaw, onBeforeUnmount } from 'vue'
import { FileDown } from 'lucide-vue-next'
import { copy, type Sheet } from './model.ts'
import { downloadFile } from './useLibrary.ts'

const props = defineProps<{ sheet: Sheet }>()
const hasCompanions = computed(() => props.sheet.companions.some((c) => !c.details.Parked))
const companions = ref(true)
const notes = ref(true)
const busy = ref(false)
const message = ref('')
const failed = ref(false)
let closed = false
onBeforeUnmount(() => {
  closed = true
})

async function downloadPdf() {
  if (busy.value) return
  busy.value = true
  message.value = ''
  failed.value = false
  try {
    const snapshot = copy(toRaw(props.sheet))
    const options = { notes: notes.value, companions: companions.value }
    const { characterPdf } = await import('./pdf/index.ts')
    if (closed) return
    const { blob, warnings } = await characterPdf(snapshot, options)
    if (closed) return
    downloadFile(snapshot.hero, blob, '.pdf')
    message.value = ['PDF download started.', ...warnings].join(' ')
  } catch {
    failed.value = true
    message.value = 'Could not create the PDF. Try again or use Print / Save PDF below.'
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <section class="pdfExport">
    <h3>Character sheet</h3>
    <p>
      A print-ready PDF with current stats, equipment, abilities and clickable rules links. Check names
      and portraits before sharing.
    </p>
    <div class="line wrap">
      <label class="check">
        <input type="checkbox" v-model="notes" :disabled="busy" />
        Include notes
      </label>
      <label v-if="hasCompanions" class="check">
        <input type="checkbox" v-model="companions" :disabled="busy" />
        Include companions
      </label>
    </div>
    <button class="primary" :disabled="busy" @click="downloadPdf">
      <FileDown />
      {{ busy ? 'Preparing PDF…' : 'Download PDF' }}
    </button>
    <small v-if="message" :role="failed ? 'alert' : 'status'" :class="{ danger: failed }">
      {{ message }}
    </small>
  </section>
</template>
<style scoped>
.pdfExport {
  display: grid;
  gap: 10px;
  justify-items: start;
  padding: 16px;
  margin-bottom: 18px;
  background: #eff4ef;
  border: 1px solid #c5d8cc;
  border-radius: 8px;
}
.pdfExport h3 {
  margin: 0;
}
</style>
