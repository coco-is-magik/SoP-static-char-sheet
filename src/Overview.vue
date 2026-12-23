<script setup lang="ts">
import { ref } from 'vue'
import {
  Dices,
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
  speed,
  signed,
  stat,
  saves,
  combatStats,
  combatText,
} from './model.ts'
import Num from './Num.vue'
import Panel from './Panel.vue'
import Rows from './Rows.vue'
import Modal from './Modal.vue'
import PointBuy from './PointBuy.vue'
import StatEdit from './StatEdit.vue'
import Profile from './Profile.vue'
import ResourceAdjust from './ResourceAdjust.vue'
import { contributions, describe } from './effects.ts'
defineProps<{ a: Actor; combat: boolean }>()
defineEmits(['jump'])
const buying = ref(false)
const labels = ['Base', 'Racial', 'Enh.', 'Misc', 'Temp']
const keys = ['base', 'racial', 'enhance', 'misc', 'temp'] as const
const icons = [BicepsFlexed, Rabbit, HeartPulse, Brain, Eye, Speech]
const savesIcons = [ShieldCheck, Wind, Brain]
const moves = ['Speed', 'Armored', 'Swim', 'Fly', 'Climb', 'Burrow']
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
          <label>
            Current
            <Num v-model="a.hp" label="Current HP" />
          </label>
          <label>
            Maximum
            <Num label="Max HP" v-model="a.maxHp" />
          </label>
          <label>
            Temporary
            <Num label="Temp HP" v-model="a.tempHp" />
          </label>
          <label>
            Nonlethal
            <Num label="Nonlethal" v-model="a.nonlethal" />
          </label>
        </div>
        <ResourceAdjust v-model="a.hp" :maximum="a.maxHp" />
      </Panel>
      <Panel class="statsPanel" v-if="combat" title="Combat Statistics" :icon="ShieldHalf">
        <StatEdit
          v-for="k in [...combatStats, ...saves]"
          :id="k.replaceAll(' ', '-')"
          :a="a"
          :k="k"
          :key="k"
        />
      </Panel>
      <Panel v-if="!combat" id="Speed" class="movePanel" title="Movement" :icon="Footprints">
        <div class="fields">
          <label v-for="key in moves">
            {{ key }} (ft)
            <Num
              v-model="a.nums[key]"
              :override="key === 'Speed'"
              :label="key"
              :placeholder="key === 'Speed' ? (a.ancestry?.speed ?? 0) : 0"
            />
          </label>
        </div>
        <label>
          Notes
          <input v-model="a.details['Movement notes']" />
        </label>
        <p>Current speed · {{ speed(a) }} ft</p>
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
      </Panel>
    </div>
    <div class="stack">
      <Panel v-if="!combat" class="characterPanel" title="Character Details" :icon="BookOpen">
        <Profile :a="a" />
      </Panel>
      <Panel v-if="!combat && a.attacks.length" title="Attacks" :icon="Swords">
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
      <Panel v-if="combat" id="attacks" class="attackPanel" title="Attacks" :icon="Swords">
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
      <Panel v-if="combat" title="Resistances & Bonuses" :icon="Activity">
        <label v-for="key in combatText.slice(0, -1)">
          {{ key }}
          <input v-model="a.details[key]" />
        </label>
      </Panel>
    </div>
  </div>
  <Modal v-if="buying" title="Point Buy" @close="buying = false">
    <PointBuy :a="a" @close="buying = false" />
  </Modal>
</template>
