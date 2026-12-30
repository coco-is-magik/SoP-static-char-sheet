<script setup lang="ts">
import { innateCurse } from './innateCurse.ts'
import { computed, ref } from 'vue'
import {
  Dices,
  Star,
  Shield,
  ShieldCheck,
  PersonStanding,
  Swords,
  Activity,
  Footprints,
  BookOpen,
  SlidersHorizontal,
  Heart,
  ShieldHalf,
  Brain,
  Wind,
  BicepsFlexed,
  Eye,
  Speech,
  Rabbit,
  HeartPulse,
} from 'lucide-vue-next'
import {
  type Actor,
  abilities,
  fullNames,
  abilityScore,
  abilityMod,
  racialScore,
  customRace,
  movement,
  signed,
  stat,
  saves,
  combatStats,
  combatText,
  sizeSummary,
} from './model.ts'
import CombatActions from './CombatActions.vue'
import Traits from './Traits.vue'
import DefenseTalents from './DefenseTalents.vue'
import { racialDefenses } from './traits.ts'
import Num from './Num.vue'
import Panel from './Panel.vue'
import Rows from './Rows.vue'
import Modal from './Modal.vue'
import PointBuy from './PointBuy.vue'
import StatEdit from './StatEdit.vue'
import Profile from './Profile.vue'
import ResourceAdjust from './ResourceAdjust.vue'
import Track from './Track.vue'
import { hitPoints, restrictions } from './model.ts'
import { attacks } from './play.ts'
import Hands from './Hands.vue'
import { progression } from './progression.ts'
import { contributions, describe } from './effects.ts'
const props = defineProps<{ a: Actor; combat: boolean }>()
const attackList = computed(() => attacks(props.a))
defineEmits(['jump'])
const buying = ref(false)
const labels = ['Base', 'Racial', 'Enh.', 'Misc', 'Temp']
const keys = ['base', 'racial', 'enhance', 'misc', 'temp'] as const
const icons = [BicepsFlexed, Rabbit, HeartPulse, Brain, Eye, Speech]
const savesIcons = [ShieldCheck, Wind, Brain]
import { moves } from './effects.ts'
import RaceSetup from './RaceSetup.vue'
import { combatOptions } from './rules.ts'
</script>
<template>
  <div class="columns">
    <div class="stack">
      <Panel v-if="!combat" title="Ability Scores" :icon="Dices">
        <template #action>
          <button @click="buying = true">
            <SlidersHorizontal />
            Point Buy
          </button>
        </template>
        <div class="scroller">
          <table class="scores">
            <thead>
              <tr>
                <th>Ability</th>
                <th>Mod</th>
                <th>Score</th>
                <th v-for="l in labels">{{ l }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(s, i) in a.scores" :key="i">
                <th :title="fullNames[i]">
                  <component :is="icons[i]" />
                  {{ abilities[i] }}
                </th>
                <td>
                  <input
                    class="modifier"
                    type="number"
                    :class="{ manual: s.mod !== '' }"
                    :placeholder="signed(abilityMod(a, abilities[i]))"
                    v-model.number="s.mod"
                    :title="fullNames[i] + ' modifier override'"
                    :aria-label="abilities[i] + ' modifier override'"
                  />
                </td>
                <td>
                  <Num
                    class="score"
                    :class="{ manual: s.total !== '' }"
                    :label="abilities[i] + ' score override'"
                    v-model="s.total"
                    blank
                    :placeholder="abilityScore(a, i)"
                  />
                </td>
                <td v-for="(key, j) in keys">
                  <output
                    v-if="key === 'racial' && !customRace(a)"
                    :aria-label="abilities[i] + ' Racial'"
                  >
                    {{ racialScore(a, i) }}
                  </output>
                  <Num v-else :label="abilities[i] + ' ' + labels[j]" v-model="s[key]" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <small class="hint">Edit Mod or Score to override. Clear to restore calculation.</small>
        <p
          v-for="m in contributions(a).filter((m) => !m.ancestryAbility && abilities.includes(m.target))"
        >
          {{ m.source }} · {{ describe(m) }} {{ m.suppressed ? '(suppressed)' : '' }}
        </p>
      </Panel>
      <Panel v-else id="hp" title="Hit Points" :icon="Heart">
        <div class="fields">
          <div>
            Current
            <Track v-model="a.hp" label="Current HP" />
          </div>
          <label>
            Maximum
            <output aria-label="Max HP">{{ hitPoints(a).max }}</output>
          </label>
          <label>
            Temporary
            <output aria-label="Temp HP">{{ hitPoints(a).temporary }}</output>
          </label>
          <div>
            Nonlethal
            <Track label="Nonlethal" :min="0" v-model="a.nonlethal" />
          </div>
        </div>
        <ResourceAdjust v-model="a.hp" :maximum="hitPoints(a).max" />
        <small>
          Class dice and Constitution · record rolls in Advancement. Temporary HP comes from active
          effects.
        </small>
      </Panel>
      <Panel class="statsPanel" v-if="combat" title="Combat Statistics" :icon="ShieldHalf">
        <DefenseTalents :a="a" />
        <details v-if="a.optionalRules?.elephantInTheRoom">
          <summary>Elephant in the Room</summary>
          <p v-for="note in combatOptions(a)">{{ note }}</p>
          <p>Apply situational modifiers to your attacks as appropriate.</p>
        </details>
        <StatEdit
          v-for="k in combatStats.slice(0, 3)"
          :id="k.replaceAll(' ', '-')"
          :a="a"
          :k="k"
          :key="k"
        />
      </Panel>
      <Panel v-if="combat" title="Initiative & Maneuvers" :icon="Activity">
        <StatEdit v-for="k in combatStats.slice(3)" :id="k" :key="k" :a="a" :k="k" />
      </Panel>
      <Panel v-if="!combat" id="Speed" class="movePanel" title="Movement" :icon="Footprints">
        <p v-if="a.ancestry?.name === 'Fenghuang'">
          Racial flight requires light or no armor and a light load.
        </p>
        <div class="fields">
          <label v-for="key in moves.filter((m) => m !== 'Armored')">
            {{ key }} (ft)
            <output :aria-label="key">{{ movement(a, key) }}</output>
          </label>
        </div>
        <label>
          Notes
          <input v-model="a.details['Movement notes']" />
        </label>
      </Panel>
      <Panel v-if="!combat" title="Defenses" :icon="Shield">
        <div class="defense">
          <button class="plain guard" v-for="k in combatStats.slice(0, 3)" @click="$emit('jump', k)">
            <span class="emblem">
              <Shield :stroke-width="1.2" />
              <b>{{ stat(a, k) }}</b>
            </span>
            {{ k }}
          </button>
        </div>
        <h3 class="ruled">Saving Throws</h3>
        <div class="saves">
          <button v-for="(k, i) in saves" @click="$emit('jump', k)">
            <component :is="savesIcons[i]" />
            <span>{{ k }}</span>
            <b>{{ signed(stat(a, k)) }}</b>
          </button>
        </div>
        <div class="maneuvers">
          <button v-for="k in combatStats.slice(4)" class="plain" @click="$emit('jump', k)">
            {{ k }}
            <b>{{ k === 'CMB' ? signed(stat(a, k)) : stat(a, k) }}</b>
          </button>
        </div>
        <DefenseTalents :a="a" />
        <small v-for="row in racialDefenses(a)" :key="row.name">
          <b>{{ row.name }}</b>
          · {{ row.description }}
        </small>
      </Panel>
    </div>
    <div class="stack">
      <Panel v-if="!combat" class="characterPanel" title="Character Details" :icon="BookOpen">
        <template #action>
          <RaceSetup
            v-if="a.ancestry && ['Created', 'Alraun'].includes(a.ancestry.name)"
            :key="a.ancestry.name"
            :a="a"
          />
        </template>
        <Profile :a="a" />
      </Panel>
      <Panel v-if="!combat" id="traits" title="Traits" :icon="Star">
        <Traits :key="a.id" :a="a" />
      </Panel>
      <Panel v-if="!combat" title="Modifier sources" :icon="Activity">
        <p v-if="sizeSummary(a)">{{ sizeSummary(a) }}</p>
        <p v-for="c in a.classes">
          {{ c.name }} · BAB {{ progression(c).bab }} · saves {{ progression(c).saves.join(' / ') }}
        </p>
        <p v-for="(s, i) in a.scores">
          {{ abilities[i] }} · base {{ s.base }} · racial {{ racialScore(a, i) }} · enhancement
          {{ s.enhance }} · misc {{ s.misc }} · temporary {{ s.temp }}
        </p>
        <template v-for="curse in [innateCurse(a)]">
          <p v-if="curse?.active">
            <b>Innate Curse · {{ curse.name }} · {{ curse.mode }}</b>
            · {{ curse.hindrance }}
          </p>
        </template>
        <p v-for="m in contributions(a).filter((m) => !m.ancestryAbility)">
          <b>{{ m.source }}</b>
          · {{ describe(m) }} {{ m.suppressed ? '(suppressed)' : '' }}
        </p>
        <p>
          Armor / load · check penalty {{ -restrictions(a).penalty }} · DEX cap
          {{ Number.isFinite(restrictions(a).dex) ? restrictions(a).dex : 'none' }}
        </p>
        <p v-for="(value, key) in a.overrides">{{ key }} override · {{ value }}</p>
        <p v-for="key in combatText.slice(0, -1).filter((k) => a.details[k])">
          {{ key }} · {{ a.details[key] }}
        </p>
      </Panel>
      <Panel v-if="!combat && (a.attacks.length || attackList.length)" title="Attacks" :icon="Swords">
        <p v-for="attack in attackList">
          <b>{{ attack.name }}</b>
          · {{ attack.detail }}
        </p>
        <button
          class="plain"
          v-for="attack in a.attacks"
          :key="attack.id"
          @click="$emit('jump', 'attacks')"
        >
          {{
            [attack.name || 'Unnamed attack', attack.bonus, attack.damage].filter(Boolean).join(' · ')
          }}
        </button>
      </Panel>
      <CombatActions v-if="combat" :a="a" :key="a.id" />
      <Panel v-if="combat" id="attacks" class="attackPanel" title="Attacks" :icon="Swords">
        <Hands :a="a" />
        <small v-if="a.attacks.length && innateCurse(a)?.weaponPenalty">
          Blackened · Include {{ innateCurse(a)?.weaponPenalty }} on manual weapon rolls. Equipped
          weapons already include it.
        </small>
        <template v-for="attack in attackList.filter((x) => !x.special)" :key="attack.itemId">
          <details v-if="attack.toHit">
            <summary>
              <b>{{ attack.name }}</b>
              · {{ attack.detail }}
            </summary>
            <div class="line" v-for="part in attack.toHit.parts">
              <span>
                {{ part.source }}
                <template v-if="part.type && part.type !== 'Untyped'">· {{ part.type }}</template>
              </span>
              <small v-if="part.suppressed">{{ signed(part.value) }} (suppressed)</small>
              <b v-else>{{ signed(part.value) }}</b>
            </div>
            <div class="line">
              <b>To hit</b>
              <b>{{ signed(attack.toHit.total) }}</b>
            </div>
          </details>
          <p v-else>
            <b>{{ attack.name }}</b>
            · {{ attack.detail }}
          </p>
        </template>
        <Rows :a="a" k="attacks" label="attack">
          <template #summary="{ i }">
            <small>
              {{
                [a.attacks[i].bonus, a.attacks[i].damage, a.attacks[i].range, a.attacks[i].critical]
                  .filter(Boolean)
                  .join(' · ')
              }}
            </small>
          </template>
          <template #default="{ i }">
            <div class="fields">
              <label>
                Attack / DC
                <input v-model="a.attacks[i].bonus" />
              </label>
              <label>
                Damage
                <input v-model="a.attacks[i].damage" />
              </label>
              <label>
                Range
                <input v-model="a.attacks[i].range" />
              </label>
              <label>
                Critical
                <input v-model="a.attacks[i].critical" />
              </label>
              <label>
                Type
                <input v-model="a.attacks[i].type" />
              </label>
              <label>
                Ammo
                <input v-model="a.attacks[i].ammo" />
              </label>
            </div>
          </template>
        </Rows>
      </Panel>
      <Panel v-if="combat" title="Special attack actions" :icon="Activity">
        <p v-for="action in attackList.filter((x) => x.special)">
          <b>{{ action.name }}</b>
          · {{ action.detail }}
        </p>
        <small v-if="!attackList.some((x) => x.special)">
          Granted by feats and talents such as Spell Attack.
        </small>
      </Panel>
      <Panel v-if="combat" title="Saving Throws" :icon="ShieldCheck">
        <StatEdit v-for="k in saves" :key="k" :id="k" :a="a" :k="k" />
      </Panel>
    </div>
  </div>
  <Modal v-if="buying" title="Point Buy" @close="buying = false">
    <PointBuy :a="a" @close="buying = false" />
  </Modal>
</template>
