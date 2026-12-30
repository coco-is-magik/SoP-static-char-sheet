<script setup lang="ts">
import OathTracker from './OathTracker.vue'
import { associatedFeats } from './qualifications.ts'
const associated = computed(() => associatedFeats(props.a))
import { allocations } from './slots.ts'
const allocation = computed(() => allocations(props.a))
function pickCasting(classId: string, at: number, e: Event) {
  const c = props.a.classes.find((x) => x.id === classId)!
  c.choices = { ...c.choices, ['Bonus feat ' + at]: (e.target as HTMLSelectElement).value }
}
function take(slot: ReturnType<typeof allocations>['slots'][number], name: string) {
  if (slot.assigned || !slot.automatic.includes(name)) return
  const a = props.a
  add(a, 'features', {
    name,
    category: 'Feat',
    source: slot.source,
    level: slot.level,
    budget: a.budgets.find((b) => b.name === 'Feats')?.id,
    choices: { Slot: slot.id },
  })
}

import { adventurePath, crimsonThrone, guide } from './adventurePath.ts'
import RacialTraits from './RacialTraits.vue'
import Powers from './Powers.vue'
import { computed, ref } from 'vue'
import { type Actor, add, level, categories } from './model.ts'
import { grants, table } from './progression.ts'
import { featUrls, searchFeat, requiresFeat, companionTitle } from './featCatalog.ts'
import { companionStats } from './companions.ts'
import { cardTitle } from './roster.ts'
import { displayedGrants, passiveFeats, racialFeats } from './acquisitions.ts'
import Panel from './Panel.vue'
import Features from './Features.vue'
import { BookOpen, Star, UserRound } from 'lucide-vue-next'
const props = defineProps<{ a: Actor; cards: Actor[] }>()
const feat = ref('')
const skillId = ref('')
const source = ref('')
const racial = computed(() => racialFeats(props.a))
const fixed = computed(() =>
  displayedGrants(props.a).filter(
    (g) => g.category === 'Feat' && !racial.value.some((r) => r.source === g.source),
  ),
)
const feats: Record<string, string> = {
  ...featUrls,
  'Improved Oathkeeping': 'https://spheresofpower.wikidot.com/oaths#toc64',
  'Absolute Poverty': 'https://spheresofpower.wikidot.com/oaths#toc63',
}
for (const n of [
  'Basic Magic Training',
  'Additional Traits',
  'Extra Secret',
  'Dreamspace',
  'Dreamwalking Initiate',
  'Advanced Magic Training',
  'Extra Magic Talent',
  'Extra Combat Talent',
  'Improved Initiative',
  'Dodge',
  'Weapon Finesse',
  'Toughness',
  'Spell Attack',
  ...passiveFeats,
])
  feats[n] ??= ''
const filter = ref(''),
  recipient = ref('')
const all = Object.keys(feats).sort()
const matching = computed(() =>
  filter.value.trim() ? all.filter((n) => searchFeat(n, filter.value)) : all,
)
const companion = computed(() => companionTitle(feat.value))
const targets = computed(() =>
  companion.value
    ? props.cards.flatMap((c, i) => {
        if (c.details.Source !== 'Conjuration' || c.details.Parked) return []
        const p = companionStats(props.a, c, props.cards)
        return p.companionOptions.includes(companion.value!)
          ? [{ id: c.id, name: cardTitle(c, i) + ' · ' + c.details.Form }]
          : []
      })
    : [],
)
const needsTarget = computed(
  () => !!companion.value && !targets.value.some((t) => t.id === recipient.value),
)
const path = computed(() => adventurePath(props.a))
const pathFeat = computed(() => path.value?.feats.find((f) => f.name === feat.value))
function learn() {
  const a = props.a
  const entry = pathFeat.value
  if (needsTarget.value || (!entry && !Object.hasOwn(feats, feat.value))) return
  if (entry?.name === 'Shingle Runner' && !a.skills.some((s) => s.name.toLowerCase() === 'jump'))
    add(a, 'skills', { name: 'Jump', ability: 'STR' })
  add(a, 'features', {
    name: feat.value,
    category: 'Feat',
    skillId: feat.value === 'Skill Focus' ? skillId.value : undefined,
    source: source.value.trim() || 'Feat selection',
    wiki: feats[feat.value],
    book: entry ? guide + ' p. ' + entry.page : '',
    notes: entry ? 'Requires ' + entry.requires + ' ' + entry.effect : '',
    choices: companion.value
      ? { Companion: recipient.value }
      : entry
        ? {
            AdventurePath: crimsonThrone,
            ...(entry.name === 'Harrowed' ? { Resource: 'Pool Harrowed', Cost: '1' } : {}),
          }
        : undefined,
    level: entry?.name === 'Harrowed' ? 1 : level(a),
    budget: a.budgets.find((b) => b.name === 'Feats')?.id,
  })
  filter.value = recipient.value = ''
  feat.value = ''
  skillId.value = ''
  source.value = ''
}
const special = categories.filter(
  (k) =>
    ![
      'Feat',
      'Trait',
      'Character drawback',
      'Racial ability',
      'Magic talent',
      'Combat talent',
      'Skill talent',
      'Drawback',
      'Boon',
    ].includes(k),
)
</script>
<template>
  <div class="columns">
    <div class="stack">
      <Panel title="Class features" :icon="BookOpen">
        <Powers :a="a" />
        <p v-if="!a.classes.length">Select a class on Overview.</p>
        <div v-for="c in a.classes" :key="c.id">
          <h3>
            <a :href="table(c)?.url" target="_blank" rel="noopener">{{ c.name }}</a>
          </h3>
          <p v-for="g in grants(c).filter((g) => g.features.length)">
            <b>Level {{ g.level }}</b>
            · {{ g.features.join(', ') }}
          </p>
        </div>
      </Panel>
      <Panel title="Racial traits" :icon="UserRound">
        <RacialTraits :a="a" />
        <Features :a="a" :group="['Racial ability']" heading="racial ability" />
      </Panel>
      <OathTracker :a="a" />
    </div>
    <div class="stack">
      <Panel title="Feats" :icon="Star">
        <details v-if="associated.length">
          <summary>Associated feats · {{ associated.length }}</summary>
          <p>
            These talents count for feat prerequisites and compatible modifications. Check sphere
            drawbacks before relying on a replaced ability.
          </p>
          <p v-for="r in associated">
            <a :href="r.url" target="_blank" rel="noopener">{{ r.talent || r.sphere }}</a>
            → {{ r.name }} {{ r.review ? '· check drawback' : '' }}
          </p>
        </details>
        <details v-if="allocation.slots.length" open>
          <summary>
            Class bonus feats · {{ allocation.slots.filter((x) => !x.assigned).length }} open
          </summary>
          <p>For another eligible feat, add or open it below and choose its class bonus source.</p>
          <div class="classCard" v-for="s in allocation.slots" :id="'bonus-' + s.id">
            <a :href="s.url" target="_blank" rel="noopener">{{ s.source }}</a>
            · {{ s.kind }}
            <label v-if="s.casting && (!s.assigned || s.pick) && (s.pick || s.options.length)">
              Casting bonus feat
              <select
                :aria-label="s.source + ' choice'"
                :value="s.pick"
                @change="pickCasting(s.classId, s.at, $event)"
              >
                <option value="">Choose a qualifying feat…</option>
                <option v-if="s.pick && !s.assigned" disabled :value="s.pick">
                  {{ s.pick }} · inactive
                </option>
                <option v-for="opt in s.options">{{ opt.name }}</option>
              </select>
            </label>
            <b v-if="s.assigned && !s.pick">· {{ a.features.find((f) => f.id === s.assigned)?.name }}</b>
            <template v-else-if="!s.pick">
              <button v-for="n in s.automatic" @click="take(s, n)">Take {{ n }}</button>
            </template>
          </div>
        </details>
        <div v-for="g in racial" :key="g.key" :id="g.key">
          <b>{{ g.name }}</b>
          · Level {{ g.level }} · {{ g.source }} · Granted
          <label v-if="g.options.length || g.name === 'Skill Focus'">
            {{ g.name === 'Skill Focus' ? 'Skill' : 'School' }}
            <select
              :aria-label="g.name + ' · ' + g.source + ' · Level ' + g.level"
              :value="g.choice ? a.details[g.key] : ''"
              @change="a.details[g.key] = ($event.target as HTMLSelectElement).value"
            >
              <option value="">Choose…</option>
              <option v-for="o in g.options" :value="o.value">{{ o.label }}</option>
            </select>
          </label>
        </div>
        <p v-for="g in fixed">
          <a v-if="'url' in g && typeof g.url === 'string'" :href="g.url" target="_blank" rel="noopener">
            {{ g.name }}
          </a>
          <b v-else>{{ g.name }}</b>
          · {{ g.source }} · Granted
        </p>
        <label>
          Search feats
          <input
            type="search"
            aria-label="Search feats"
            v-model="filter"
            placeholder="Name or sphere"
            @input="feat = ''"
          />
        </label>
        <label>
          Choose feat
          <select aria-label="Choose feat" v-model="feat" @change="recipient = ''">
            <option value="">Select a feat…</option>
            <optgroup v-if="path" :label="path.name">
              <option v-for="f in path.feats">{{ f.name }}</option>
            </optgroup>
            <option v-for="n in matching" :key="n">{{ n }}</option>
          </select>
        </label>
        <p v-if="feat && feats[feat]">
          <a :href="feats[feat]" target="_blank" rel="noopener">Feat rules</a>
          <span v-if="requiresFeat(feat)">· Requires {{ requiresFeat(feat) }}</span>
        </p>
        <template v-if="companion">
          <label>
            Companion recipient
            <select v-model="recipient" aria-label="Companion recipient">
              <option value="">Choose a summon…</option>
              <option v-for="t in targets" :value="t.id">{{ t.name }}</option>
            </select>
          </label>
          <small>
            {{
              targets.length
                ? 'Uses a caster feat slot. The feat stays with this summon while it serves you.'
                : 'No eligible summons. Check the base form, prerequisites and existing feats in Companions.'
            }}
          </small>
        </template>
        <template v-if="pathFeat">
          <small>{{ guide }} p. {{ pathFeat.page }} · Requires {{ pathFeat.requires }}</small>
          <p>{{ pathFeat.effect }}</p>
        </template>
        <label v-if="feat === 'Skill Focus'">
          Skill Focus skill
          <select v-model="skillId">
            <option value="">Choose a skill…</option>
            <option v-for="s in a.skills" :value="s.id">{{ s.name }}</option>
          </select>
        </label>
        <label v-if="feat">
          Feat source
          <input v-model="source" list="feat-sources" placeholder="Feat selection" />
          <datalist id="feat-sources">
            <option v-for="c in a.classes" :value="c.name + ' ' + c.level" />
            <option v-if="a.ancestry" :value="a.ancestry.name" />
          </datalist>
        </label>
        <button :disabled="!feat || needsTarget || (feat === 'Skill Focus' && !skillId)" @click="learn">
          Learn feat
        </button>
        <Features :a="a" :cards="cards" :group="['Feat']" heading="custom feat" />
      </Panel>
      <Panel title="Other abilities" :icon="BookOpen"><Features :a="a" :group="special" /></Panel>
    </div>
  </div>
</template>
