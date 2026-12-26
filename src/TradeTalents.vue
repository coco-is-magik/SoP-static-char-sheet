<script setup lang="ts">
import { computed } from 'vue'
import { ExternalLink } from 'lucide-vue-next'
import type { tradeReport } from './rules.ts'
import type { TradeGrant } from './trade.ts'

const props = defineProps<{
  report: NonNullable<ReturnType<typeof tradeReport>>
  grants: TradeGrant[]
}>()

// Use the choices from the same report as the editor. Repeated grants (e.g.
// two Dilettante picks) can have different selections, levels and sources.
const rows = computed(() => {
  const { report, grants } = props
  const copies = new Map<string, number>()
  return grants.map((g) => {
    const talent = g.name.split(/ \[| \(/)[0]
    const copy = (copies.get(talent) ?? 0) + 1
    copies.set(talent, copy)
    const adjustment =
      g.skillSphere === 'Vocation' && report.adjustments.find((r) => r.talent === talent)
    const link = report.links.filter((r) => r.sphere === g.skillSphere && r.talent === talent)[copy - 1]
    let detail = ''
    if (adjustment && adjustment.skills.length) {
      detail = adjustment.skills.join(', ') + ' · ' + adjustment.abilities.join(' or ') + ' if better'
      if (adjustment.condition) detail += ' · ' + adjustment.condition
    } else if (link?.selected) {
      detail = link.selected + ' · ' + link.ranks + ' sphere ranks'
    } else if (talent === 'Dilettante') {
      detail = report.choices
        .filter((c) => c.label.startsWith('Dilettante ' + copy + ' · Skill ') && c.selected)
        .map((c) => c.selected)
        .join(', ')
    }
    return { grant: g, detail }
  })
})
</script>

<template>
  <div class="records tradeTalents">
    <article v-for="({ grant, detail }, i) in rows" :key="i">
      <a
        class="line summary"
        :aria-label="grant.name"
        :href="grant.url"
        target="_blank"
        rel="noopener noreferrer"
      >
        <span>
          <strong>{{ grant.name }}</strong>
          <small>
            {{ grant.category }} · {{ grant.skillSphere }} ·
            <template v-if="grant.level !== ''">Level {{ grant.level }} ·</template>
            {{ grant.source }} · Granted
          </small>
          <small v-if="detail">{{ detail }}</small>
        </span>
        <ExternalLink />
      </a>
    </article>
  </div>
</template>
<style scoped>
.tradeTalents .summary {
  flex-wrap: nowrap;
  text-decoration: none;
}
strong {
  text-decoration: underline;
}
.tradeTalents:has(+ .records article) {
  border-bottom: 1px solid var(--line);
}
</style>
