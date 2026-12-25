<script setup lang="ts">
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
import Traits from './Traits.vue'
import { racialMap, senses, fey, feySkills } from './traits.ts'
import Powers from './Powers.vue'
import { computed, ref } from 'vue'
import { type Actor, abilities, add, level, categories } from './model.ts'
import { alternates, grants, replaced, table } from './progression.ts'
import traditions from './traditions.json'
import { displayedGrants, passiveFeats, racialFeats } from './acquisitions.ts'
import Panel from './Panel.vue'
import Features from './Features.vue'
import { BookOpen, Star, UserRound } from 'lucide-vue-next'
const props = defineProps<{ a: Actor }>()
const feat = ref('')
const skillId = ref('')
const source = ref('')
const racial = computed(() => racialFeats(props.a))
const fixed = computed(() =>
  displayedGrants(props.a).filter(
    (g) => g.category === 'Feat' && !racial.value.some((r) => r.source === g.source),
  ),
)
const feats: Record<string, string> = { ...traditions.Feat }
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
  feats[n] = n === 'Spell Attack' ? traditions.Feat['Spell Attack (Champion, Combat)'] : ''
const path = computed(() => adventurePath(props.a))
const pathFeat = computed(() => path.value?.feats.find((f) => f.name === feat.value))
function learn() {
  const a = props.a
  const entry = pathFeat.value
  if (!entry && !Object.hasOwn(feats, feat.value)) return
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
    choices: entry
      ? {
          AdventurePath: crimsonThrone,
          ...(entry.name === 'Harrowed' ? { Resource: 'Pool Harrowed', Cost: '1' } : {}),
        }
      : undefined,
    level: entry?.name === 'Harrowed' ? 1 : level(a),
    budget: a.budgets.find((b) => b.name === 'Feats')?.id,
  })
  feat.value = ''
  skillId.value = ''
  source.value = ''
}
const current = computed(() => props.a.ancestry?.alternate ?? [])
function toggle(n: string) {
  const ancestry = props.a.ancestry!
  ancestry.alternate = current.value.includes(n)
    ? current.value.filter((x) => x !== n)
    : [...current.value, n]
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
        <p>{{ a.ancestry?.name || 'Select a race in Overview.' }} · {{ senses(a) }}</p>
        <template v-if="a.ancestry">
          <details v-if="racialMap(a).rows.length">
            <summary>Standard abilities and replacements</summary>
            <p v-for="row in racialMap(a).rows">
              <s v-if="row.replacedBy">{{ row.name }}</s>
              <b v-else>{{ row.name }}</b>
              · {{ row.replacedBy || 'Active' }}
            </p>
            <a :href="racialMap(a).url" target="_blank" rel="noopener">Racial rules</a>
          </details>
          <small v-for="n in racialMap(a).inactive" role="alert">
            {{ n }} · inactive or conflicting replacement
          </small>
          <small v-if="current.includes('Heart of the Sea')">
            Swim and Profession (sailor) are class skills with +2. Twice normal breath. +4 concentration
            underwater.
          </small>
          <label v-if="Object.keys(alternates(a)).length">
            Alternate racial trait
            <select
              aria-label="Alternate racial trait"
              value=""
              @change="
                toggle(($event.target as HTMLSelectElement).value)
                ;($event.target as HTMLSelectElement).value = ''
              "
            >
              <option disabled value="">Choose a replacement…</option>
              <option
                v-for="(list, n) in alternates(a)"
                :value="n"
                :disabled="list.some((x) => replaced(a, x))"
              >
                {{ n }} · replaces {{ list.join(', ') }}
              </option>
            </select>
          </label>
          <p v-for="n in current">
            {{ n }} · replaces {{ alternates(a)[n]?.join(', ') }}
            <button @click="toggle(n)">Remove</button>
          </p>
          <label v-if="current.includes('Dual Talent')">
            Second ability
            <select v-model="a.details['Dual Talent']">
              <option
                v-for="key in abilities"
                :disabled="a.ancestry?.modifiers.some((m) => m.target === key)"
              >
                {{ key }}
              </option>
            </select>
          </label>
        </template>
        <template v-if="fey(a)">
          <label v-for="i in [1, 2]">
            Fey Thoughts class skill {{ i }}
            <select v-model="a.details['Fey skill ' + i]">
              <option value="">Choose…</option>
              <option v-for="s in feySkills" :disabled="s === a.details['Fey skill ' + (3 - i)]">
                {{ s }}
              </option>
            </select>
          </label>
          <label v-if="a.ancestry?.name === 'Human' || current.includes('Fey Magic')">
            Fey Magic terrain and druid spells
            <textarea v-model="a.details['Fey magic']" />
          </label>
        </template>
        <Features :a="a" :group="['Racial ability']" heading="racial ability" />
      </Panel>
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
          Choose feat
          <select aria-label="Choose feat" v-model="feat">
            <option value="">Select a feat…</option>
            <optgroup v-if="path" :label="path.name">
              <option v-for="f in path.feats">{{ f.name }}</option>
            </optgroup>
            <option v-for="n in Object.keys(feats).sort()">{{ n }}</option>
          </select>
        </label>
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
        <button :disabled="!feat || (feat === 'Skill Focus' && !skillId)" @click="learn">
          Learn feat
        </button>
        <Features :a="a" :group="['Feat']" heading="custom feat" />
      </Panel>
      <Panel title="Traits" :icon="Star">
        <Traits :a="a" />
        <Features :a="a" :group="['Trait', 'Character drawback']" heading="trait" />
      </Panel>
      <Panel title="Other abilities" :icon="BookOpen"><Features :a="a" :group="special" /></Panel>
    </div>
  </div>
</template>
