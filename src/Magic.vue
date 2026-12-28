<script setup lang="ts">
import { racialGift, racialGifts } from './ancestry.ts'
import { hedge, hedgeClass } from './hedge.ts'
import { type Actor, magicStats } from './model.ts'
import { Sparkles, Orbit, BookOpen, Flame } from 'lucide-vue-next'
import Rows from './Rows.vue'
import RowSummary from './RowSummary.vue'
import SpherePicker from './SpherePicker.vue'
import Panel from './Panel.vue'
import Track from './Track.vue'
import { stat } from './model.ts'
import ResourceAdjust from './ResourceAdjust.vue'
import Num from './Num.vue'
import StatEdit from './StatEdit.vue'
import Features from './Features.vue'
import { computed, ref, watch, nextTick } from 'vue'
import { casting, progression, sphereLevel, grantedSpheres, boundCreatureGrant } from './progression.ts'
import { blended, earned } from './model.ts'
import { add, spent, level, abilities } from './model.ts'
import { pools, knownSpheres } from './play.ts'
import SphereDrawbacks from './SphereDrawbacks.vue'
import { startingMagic, martialChoices } from './progression.ts'
import { running, maintain } from './effects.ts'
import Tradition from './Tradition.vue'
import TradeTradition from './TradeTradition.vue'
import TradeTalents from './TradeTalents.vue'
import TrainingFields from './TrainingFields.vue'
import { separateTraining, tradeReport } from './rules.ts'
import { definition } from './packages.ts'
const training = computed(() => separateTraining(props.a))
import type { TradeGrant } from './trade.ts'
import spheres from './spheresData.json'
import { automaticGrants } from './acquisitions.ts'
import {
  sphereActive,
  hasSeparateSphereCost,
  tradition,
  martialTraining,
  sharesCasting,
  castingAbility,
  eligible,
} from './progression.ts'
import { talentSearch } from './talents.ts'
const talentTypes = ['Magic talent', 'Combat talent', 'Skill talent']
const query = ref('')
const candidates = computed(() => talentSearch(props.a))
const choices = computed(() => candidates.value.filter((t) => !t.review))
const review = computed(() =>
  candidates.value.filter(
    (t) =>
      t.review && (t.sphere + ' ' + t.name).toLowerCase().includes(query.value.trim().toLowerCase()),
  ),
)
const matches = computed(() =>
  choices.value.filter((t) =>
    query.value
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .every((word) => (t.sphere + ' ' + t.name).toLowerCase().includes(word)),
  ),
)
const notice = ref('')
function grantLabel(a: Actor, name: string) {
  if (name === 'Conjuration' && boundCreatureGrant(a) === name) return 'Bound Creature'
  const racial = racialGift(a, name)
  if (racial) return racial.source
  if (a.cardTraining?.student && name === 'Alchemy') return 'Student'
  if (hedgeClass(a) && hedge(a).sphereGrants.includes(name)) return 'Hedgewitch'
  if (trade.value?.spheres.includes(name)) return trade.value.name
  if (tradition(a, 'Combat')?.spheres.some((n) => n === name)) return a.details['Martial tradition']
  return (
    (a.classes.find((c) => Object.values(c.choices ?? {}).includes(name))?.name ?? 'Class') +
    ' specialization'
  )
}
function retain(s: Actor['spheres'][number]) {
  const entry = catalog(s.name)
  if (!entry) return
  s.origin = entry.kind as 'Magic' | 'Combat' | 'Skill'
  delete s.grantSource
  delete s.grantTradition
}
defineEmits<{ roster: [] }>()
const props = defineProps<{ a: Actor }>()
const trade = computed(() => tradeReport(props.a))
// Trade picks are derived from the current tradition. A sphere may already
// have a saved row, or exist only through a grant until the first purchase.
const tradeTalents = computed(() => {
  const report = trade.value
  const groups = new Map<string, TradeGrant[]>()
  if (!report) return groups
  for (const g of [...report.grants, ...report.training.flatMap((row) => row.bonuses)]) {
    if (g.category !== 'Skill talent') continue
    const group = groups.get(g.skillSphere) ?? []
    group.push(g)
    groups.set(g.skillSphere, group)
  }
  return groups
})
function savedGrants(i: number) {
  const row = props.a.spheres[i]
  const group = tradeTalents.value.get(row.name)
  // Imported sheets can have more than one record for the same sphere.
  if (!group || props.a.spheres.findIndex((s) => s.name === row.name && sphereActive(props.a, s)) !== i)
    return
  return group
}
function savedSource(s: Actor['spheres'][number]) {
  if (s.grantSource && trade.value?.spheres.includes(s.name)) return grantLabel(props.a, s.name)
  return s.grantSource || s.origin
}
const records = ref<InstanceType<typeof Rows>>()
const openGrants = ref(new Set<string>())
const grants = computed(() =>
  grantedSpheres(props.a).filter((name) => !props.a.spheres.some((s) => s.name === name)),
)
const inlineFields = computed(() => {
  const open = props.a.spheres.find((s) => s.id === records.value?.open)
  const names = new Set(grants.value.filter((name) => openGrants.value.has(name)))
  if (open && sphereActive(props.a, open)) names.add(open.name)
  return new Map(
    [...training.value.training, ...(trade.value?.training ?? [])]
      .filter((row) => names.has(row.sphere) && catalog(row.sphere))
      .map((row) => [row.sphere, row.choices] as const),
  )
})
// Keep each choice in exactly one place, including when an editor is closed.
const inlineKeys = computed(() => new Set([...inlineFields.value.values()].flat().map((c) => c.key)))
function overview<T extends { choices: { key: string }[] }>(report: T): T {
  return { ...report, choices: report.choices.filter((c) => !inlineKeys.value.has(c.key)) }
}
const availableSpheres = computed(() => {
  const known = new Set(knownSpheres(props.a))
  return Object.entries(spheres).filter(
    ([name]) =>
      !known.has(name) &&
      (!props.a.cardTraining ||
        (!['Leadership', 'Faction'].includes(name) &&
          !(name === 'Conjuration' && props.a.details.Source === 'Conjuration'))),
  )
})
function learnSphere(event: Event) {
  const input = event.target as HTMLSelectElement
  const name = input.value
  input.value = ''
  const entry = availableSpheres.value.find(([n]) => n === name)?.[1]
  if (!entry) return
  const saved = props.a.spheres.find((s) => s.name === name)
  if (saved) {
    retain(saved)
    records.value?.edit(saved.id)
  } else
    add(props.a, 'spheres', {
      name,
      origin: entry.kind as 'Magic' | 'Combat' | 'Skill',
      wiki: entry.url,
    })
}
watch(
  () => props.a.spheres.length,
  async (n, old) => {
    if (n <= old) return
    const added = props.a.spheres[n - 1]
    await records.value?.edit(added.id)
    // On mobile the new editor can be a full screen below the package menu.
    const pending = training.value.training
      .find((t) => t.sphere === added.name)
      ?.choices.find((c) => !c.selected)
    if (pending && !props.a.cardTraining) {
      await nextTick()
      document.querySelector<HTMLSelectElement>('select[aria-label="' + pending.label + '"]')?.focus()
    }
  },
)
const cast = computed(() => casting(props.a))
const martial = computed(
  () =>
    props.a.classes.some((c) => progression(c).combat || progression(c).blended) ||
    eligible(props.a, 'Combat') ||
    racialGifts(props.a).some((g) => catalog(g.sphere)?.kind === 'Combat') ||
    props.a.spheres.some((s) => sphereActive(props.a, s) && catalog(s.name)?.kind === 'Combat'),
)
function catalog(name: string) {
  return Object.hasOwn(spheres, name) ? spheres[name as keyof typeof spheres] : undefined
}
function talent(name: string, event: Event | string) {
  const el = typeof event === 'string' ? null : (event.target as HTMLSelectElement)
  const selected = typeof event === 'string' ? event : el!.value
  if (!choices.value.some((t) => t.sphere === name && t.name === selected)) return
  const a = props.a,
    entry = catalog(name)!
  const id =
    a.spheres.find((s) => s.name === name && sphereActive(a, s))?.id ??
    add(a, 'spheres', { name, origin: 'Granted', grantSource: grantLabel(a, name), wiki: entry.url })
  const anchor = (entry.talents as Record<string, string>)[selected]
  const featureId = add(a, 'features', {
    name: selected,
    category: entry.kind + ' talent',
    level: level(a),
    source: name + ' sphere',
    sphere: id,
    budget: a.budgets.find((b) => b.name === entry.kind + ' talents')?.id,
    wiki: entry.url + '#' + anchor,
  })
  if (el) el.value = ''
  notice.value = 'Learned ' + selected + ' · ' + name
  // Expansions can unlock the last package automatically. Surface the
  // resulting free pick even when the purchase was below the package panel.
  const expanded = definition(name)?.expansion === selected.split(' [')[0]
  const row =
    training.value.training.find((r) => r.sphere === name) ??
    trade.value?.training.find((r) => r.sphere === name)
  const unfilled = row?.choices.find(
    (c) => !c.selected && (expanded || c.key.startsWith('Grant: ' + featureId + ' · ')),
  )
  if (unfilled)
    nextTick(() =>
      document.querySelector<HTMLSelectElement>('select[aria-label="' + unfilled.label + '"]')?.focus(),
    )
}
function poolValue(key: string, max: number) {
  return props.a.nums[key] ?? max
}
</script>
<template>
  <div :class="a.cardTraining ? 'stack' : 'columns'">
    <div class="stack">
      <template v-if="!a.cardTraining">
        <Panel v-if="cast.enabled" id="sp" title="Spell Points" :icon="Sparkles">
          <div class="line wrap">
            <strong>{{ a.sp }} / {{ stat(a, 'Spell points') }} SP</strong>
            <small>CL {{ cast.cl }} · MSB {{ stat(a, 'MSB') }} · MSD {{ stat(a, 'MSD') }}</small>
          </div>
          <div class="fields small">
            <label>
              Current
              <Num label="Current spell points" v-model="a.sp" />
            </label>
            <label>
              Temporary
              <Num label="Temporary spell points" v-model="a.tempSp" />
            </label>
          </div>
          <ResourceAdjust v-model="a.sp" :maximum="stat(a, 'Spell points')" />
          <small>
            Concentration {{ stat(a, 'Concentration') }} · Spell save DC {{ stat(a, 'Spell save DC') }}
          </small>
          <details>
            <summary>Calculations &amp; overrides</summary>
            <StatEdit :a="a" k="Spell points" />
            <StatEdit v-for="k in magicStats.slice(0, 4)" :key="k" :a="a" :k="k" />
          </details>
          <p v-for="e in a.conditions.filter((e) => running(e) && e.concentrating)">
            {{ e.name }}
            <button v-if="e.extend" :disabled="a.sp < 1" @click="Object.assign(a, maintain(a, e.id))">
              Spend 1 SP · {{ e.extend }} rounds
            </button>
          </p>
        </Panel>
        <Panel v-if="martial" title="Martial focus" :icon="Flame">
          <label>
            Practitioner ability
            <output v-if="a.classes.some(sharesCasting)">
              {{ castingAbility(a) || 'Choose casting ability' }} · from casting
            </output>
            <select v-else v-model="a.details['Practitioner ability']">
              <option
                v-for="ab in a.classes.some((c) => martialTraining(c) === 'Expert')
                  ? abilities.slice(3)
                  : abilities"
              >
                {{ ab }}
              </option>
            </select>
          </label>
          <StatEdit :a="a" k="Talent save DC" />
          <div class="line wrap">
            <label class="check">
              <input type="checkbox" v-model="a.focus" />
              Martial focus
            </label>
            <label class="check">
              <input type="checkbox" v-model="a.greater" />
              Greater focus
            </label>
          </div>
        </Panel>
        <button
          v-if="
            knownSpheres(a).some((n) =>
              ['Leadership', 'Faction', 'Conjuration', 'Beastmastery'].includes(n),
            )
          "
          @click="$emit('roster')"
        >
          Manage companions and followers
        </button>
        <Panel title="Resource Pools" :icon="Flame">
          <div class="line wrap" v-for="pool in pools(a)" :key="pool.key">
            <b>{{ pool.name }}</b>
            <Track
              :model-value="poolValue(pool.key, pool.max)"
              @update:model-value="a.nums[pool.key] = $event"
              :label="pool.name"
            />
            / {{ pool.max }}
            <button @click="delete a.nums[pool.key]">Restore</button>
          </div>
          <Rows :a="a" k="pools" label="pool">
            <template #after="{ i }">
              <Track :label="a.pools[i].name + ' current'" v-model="a.pools[i].current" />
              / {{ a.pools[i].max }}
            </template>
            <template #default="{ i }">
              <label>
                Maximum
                <Num label="Pool maximum" v-model="a.pools[i].max" />
              </label>
            </template>
          </Rows>
        </Panel>
      </template>
      <Tradition
        v-for="kind in (['Magic', 'Combat'] as const).filter((k) => eligible(a, k))"
        :key="kind"
        :a="a"
        :kind="kind"
      />
      <TradeTradition v-if="eligible(a, 'Skill')" :a="a" :report="trade && overview(trade)" />
    </div>
    <div class="stack">
      <Panel :inline="!!a.cardTraining" title="Spheres & Talents" :icon="Orbit">
        <div class="fields">
          <label v-for="kind in ['Magic', 'Combat', 'Skill']" :key="kind">
            {{ kind }} sphere
            <select :aria-label="kind + ' sphere'" value="" @change="learnSphere">
              <option disabled value="">
                {{ kind === 'Combat' ? 'Choose a sphere…' : 'Learn · 1 talent' }}
              </option>
              <option
                v-for="[name] in availableSpheres.filter(([, entry]) => entry.kind === kind)"
                :key="name"
                :value="name"
              >
                {{ name }}{{ hasSeparateSphereCost(name) ? '' : ' · included with first talent' }}
              </option>
            </select>
          </label>
        </div>
        <section
          v-if="
            training.training.length ||
            training.choices.length ||
            training.adjustments.length ||
            training.swaps.length
          "
          :id="a.cardTraining ? undefined : 'sphere-choices'"
        >
          <h3>Packages & skill choices</h3>
          <TrainingFields :a="a" :report="overview(training)" />
          <div class="fields">
            <label v-for="swap in training.swaps" :key="swap.key">
              Replace duplicate {{ swap.label }}
              <select
                :value="swap.selected"
                :disabled="!swap.options.length"
                @change="a.details[swap.key] = ($event.target as HTMLSelectElement).value"
              >
                <option value="">Keep +4</option>
                <option v-for="n in swap.options" :key="n">{{ n }}</option>
              </select>
            </label>
          </div>
        </section>
        <small v-if="!a.cardTraining && startingMagic(a)">
          Magic talents include {{ startingMagic(a) }} from
          {{ cast.basic || (!cast.levels && cast.advanced) ? 'magic training' : 'first casting' }}.
        </small>
        <small v-if="martialChoices(a)">
          Combat talents include {{ martialChoices(a) }} choices from
          {{ a.details['Martial tradition'] }}. Follow the tradition’s restrictions.
        </small>
        <label>
          Search talents
          <input
            type="search"
            aria-label="Search talents"
            v-model="query"
            placeholder="Talent or active sphere"
          />
        </label>
        <small>
          Active spheres · {{ matches.length }} matches. Review listed prerequisites before learning.
        </small>
        <div v-if="query.trim()">
          <details v-if="review.length">
            <summary>Manual review · {{ review.length }} matches</summary>
            <p>Check these prerequisites before adding a custom talent.</p>
            <p v-for="t in review.slice(0, 20)">
              <a :href="t.url" target="_blank" rel="noopener">{{ t.name }}</a>
              · {{ t.requires }}
            </p>
          </details>
          <p v-if="!matches.length && !review.length">
            No matching talents. Check your spheres and prerequisites.
          </p>
          <div v-for="t in matches.slice(0, 20)" :key="t.url" class="line wrap">
            <button @click="talent(t.sphere, t.name)">Learn {{ t.name }}</button>
            <a :href="t.url" target="_blank" rel="noopener">{{ t.sphere }}</a>
            <small v-if="t.requires">Requires: {{ t.requires }}</small>
          </div>
          <small v-if="matches.length > 20">Showing 20. Type more to narrow the list.</small>
        </div>
        <p role="status" v-if="notice">{{ notice }}</p>
        <p v-if="!a.cardTraining && !cast.enabled">
          Casting resources require spherecasting or Basic Magic Training.
        </p>
        <p
          v-for="b in a.budgets.filter((b) => b.name.endsWith('talents'))"
          :class="{ danger: spent(a, b.id) > earned(a, b) }"
        >
          {{ b.name }} · {{ spent(a, b.id) }} spent of {{ earned(a, b) }}
        </p>
        <p v-if="blended(a).total">
          Blended talents · {{ blended(a).left }} of {{ blended(a).total }} left
        </p>
        <p
          v-for="g in automaticGrants(a).filter(
            (g) =>
              g.category.endsWith('talent') &&
              (!('skillSphere' in g) ||
                g.source === 'Bound Creature' ||
                racialGifts(a).some((r) => r.source === g.source)),
          )"
        >
          <a
            v-if="'url' in g && typeof g.url === 'string' && g.url"
            :href="g.url"
            target="_blank"
            rel="noopener"
          >
            {{ g.name }}
          </a>
          <b v-else>{{ g.name }}</b>
          · {{ g.source }} · Granted
        </p>
        <div v-if="grants.length" class="records">
          <article
            v-for="name in grants"
            :key="name"
            class="grantedSphere"
            :class="{ expanded: openGrants.has(name) }"
          >
            <div class="line rowtop">
              <RowSummary
                :name="name"
                :expanded="openGrants.has(name)"
                :wiki="catalog(name)?.url"
                @toggle="openGrants.has(name) ? openGrants.delete(name) : openGrants.add(name)"
              >
                <small>
                  Granted by {{ grantLabel(a, name) }}
                  <template v-if="catalog(name)?.kind === 'Magic'">
                    · CL {{ sphereLevel(a, name) }}
                  </template>
                  · {{ tradeTalents.get(name)?.length ?? 0 }} linked
                </small>
              </RowSummary>
            </div>
            <div v-if="openGrants.has(name)" class="editor">
              <SphereDrawbacks :a="a" :name="name" :grant="grantLabel(a, name)" />
              <h3>Talents &amp; abilities</h3>
              <SpherePicker
                v-if="catalog(name)"
                :a="a"
                :name="name"
                :fields="inlineFields.get(name) ?? []"
                :talents="choices"
                @learn="talent"
              />
              <TradeTalents
                v-if="trade && tradeTalents.has(name)"
                :report="trade"
                :grants="tradeTalents.get(name)!"
              />
            </div>
          </article>
        </div>
        <Rows ref="records" :a="a" k="spheres" label="sphere">
          <template #summary="{ i }">
            <small>
              {{ savedSource(a.spheres[i]) }}
              <strong v-if="!sphereActive(a, a.spheres[i])">· Grant inactive</strong>
              <template v-if="catalog(a.spheres[i].name)?.kind === 'Magic'">
                · CL {{ sphereLevel(a, a.spheres[i].name) }}
              </template>
              ·
              {{
                a.features.filter((f) => f.sphere === a.spheres[i].id && !f.archived).length +
                (savedGrants(i)?.length ?? 0)
              }}
              linked
            </small>
          </template>
          <template #default="{ i }">
            <div v-if="!catalog(a.spheres[i].name)" class="fields">
              <label>
                Caster level
                <input v-model="a.spheres[i].cl" />
              </label>
              <label>
                Save DC
                <input v-model="a.spheres[i].dc" />
              </label>
            </div>
            <SphereDrawbacks
              v-if="sphereActive(a, a.spheres[i])"
              :a="a"
              :name="a.spheres[i].name"
              :sphere="a.spheres[i].id"
            />
            <h3>Talents & abilities</h3>
            <small v-if="!hasSeparateSphereCost(a.spheres[i].name)">
              Your first Equipment talent includes the sphere. Only purchased talents count against your
              budget.
            </small>
            <p v-if="!sphereActive(a, a.spheres[i])" role="alert">
              Grant inactive. Restore the source or
              <button @click="retain(a.spheres[i])">
                {{ hasSeparateSphereCost(a.spheres[i].name) ? 'Spend 1 talent to keep' : 'Keep' }}
                {{ a.spheres[i].name }}
              </button>
            </p>
            <SpherePicker
              v-else-if="catalog(a.spheres[i].name)"
              :a="a"
              :name="a.spheres[i].name"
              :fields="inlineFields.get(a.spheres[i].name) ?? []"
              :talents="choices"
              @learn="talent"
            />
            <Features :a="a" :sphere="a.spheres[i].id" :kind="catalog(a.spheres[i].name)?.kind">
              <template #granted>
                <TradeTalents v-if="trade && savedGrants(i)" :report="trade" :grants="savedGrants(i)!" />
              </template>
            </Features>
          </template>
        </Rows>
        <p v-if="!a.cardTraining">
          Open a sphere to manage its talents. Selection costs appear in Advancement.
        </p>
      </Panel>
      <Panel
        v-if="a.features.some((f) => !f.sphere && talentTypes.includes(f.category))"
        :inline="!!a.cardTraining"
        title="Talents without a sphere"
        :icon="BookOpen"
      >
        <p>Open a talent and choose its sphere. Clear Archived to use a recovered talent.</p>
        <Features :a="a" sphere="" :group="talentTypes" ledger />
      </Panel>
    </div>
  </div>
</template>
