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
  Plus,
} from 'lucide-vue-next'
import {
  type Actor,
  type Stat,
  abilities,
  fullNames,
  total,
  mod,
  signed,
  stat,
  saves,
  combatStats,
  combatText,
  level,
} from './model.ts'
import Num from './Num.vue'
import Panel from './Panel.vue'
import Rows from './Rows.vue'
import Modal from './Modal.vue'
import PointBuy from './PointBuy.vue'
import StatEdit from './StatEdit.vue'
import Track from './Track.vue'
defineProps<{ a: Actor; combat: boolean }>()
defineEmits(['profile'])
const current = ref<Stat>()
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
                    :placeholder="signed(mod(s))"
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
                    :placeholder="total(s)"
                  />
                </td>
                <td v-for="(key, j) in keys">
                  <Num :label="abilities[i] + ' ' + labels[j]" v-model="s[key]" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <small class="hint">Edit Mod or Score to override. Clear to restore calculation.</small>
      </Panel>
      <Panel v-else title="Hit Points" :icon="Heart">
        <div class="fields">
          <label>
            Current
            <Track v-model="a.hp" label="Current HP" />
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
      </Panel>
      <Panel class="statsPanel" v-if="combat" title="Combat Statistics" :icon="ShieldHalf">
        <StatEdit v-for="k in [...combatStats, ...saves]" :a="a" :k="k" :key="k" />
      </Panel>
      <Panel v-if="!combat" title="Character Details" :icon="BookOpen">
        <template #action><button @click="$emit('profile')">Edit details</button></template>
        <div class="fields">
          <label
            v-for="key in [
              'Player',
              'Campaign',
              'XP',
              'Next level XP',
              'Deity',
              'Size',
              'Languages',
              'Favored class',
            ]"
          >
            {{ key }}
            <input v-model="a.details[key]" />
          </label>
        </div>
        <h3>Classes · Level {{ level(a) }}</h3>
        <div v-for="c in a.classes" class="line">
          <input v-model="c.name" placeholder="Class name" aria-label="Class name" />
          <label>
            Level
            <Num v-model="c.level" :min="0" label="Level" />
          </label>
          <label>
            BAB
            <Num v-model="c.bab" label="BAB" />
          </label>
        </div>
        <button class="add" @click="$emit('profile')">
          <Plus />
          Manage classes
        </button>
      </Panel>
      <Panel class="movePanel" title="Movement" :icon="Footprints">
        <div class="fields">
          <label v-for="key in moves">
            {{ key }} (ft)
            <Num v-model="a.nums[key]" :label="key" placeholder="0" />
          </label>
        </div>
        <label>
          Notes
          <input v-model="a.details['Movement notes']" />
        </label>
      </Panel>
    </div>
    <div class="stack">
      <Panel v-if="!combat" title="Defenses" :icon="Shield">
        <template #action>
          <button @click="current = 'Armor class'">
            <SlidersHorizontal />
            Adjust
          </button>
        </template>
        <div class="defense">
          <button class="plain guard" v-for="(k, i) in combatStats.slice(0, 3)" @click="current = k">
            <span class="emblem">
              <Shield :stroke-width="1.2" />
              <b>{{ stat(a, k) }}</b>
            </span>
            {{ k }}
          </button>
        </div>
        <h3 class="ruled">Saving Throws</h3>
        <div class="saves">
          <button v-for="(k, i) in saves" @click="current = k">
            <component :is="savesIcons[i]" />
            <span>{{ k }}</span>
            <b>{{ signed(stat(a, k)) }}</b>
          </button>
        </div>
        <div class="maneuvers">
          <button v-for="k in combatStats.slice(4)" class="plain" @click="current = k">
            {{ k }}
            <b>{{ k === 'CMB' ? signed(stat(a, k)) : stat(a, k) }}</b>
          </button>
        </div>
      </Panel>
      <Panel class="attackPanel" title="Attacks" :icon="Swords">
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
      <Panel title="Conditions & Bonuses" :icon="Activity">
        <Rows :a="a" k="conditions" label="condition">
          <template #before="{ i }">
            <input type="checkbox" v-model="a.conditions[i].active" aria-label="Active" />
          </template>
          <template #after="{ i }">
            <template v-if="a.conditions[i].rounds !== ''">
              <button
                aria-label="Next round"
                @click="a.conditions[i].rounds = Math.max(0, Number(a.conditions[i].rounds) - 1)"
              >
                −
              </button>
              {{ a.conditions[i].rounds }} rd
            </template>
          </template>
          <template #default="{ i }">
            <label>
              Rounds remaining
              <Num v-model="a.conditions[i].rounds" label="Rounds" :min="0" blank />
            </label>
          </template>
        </Rows>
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
  <Modal v-if="current" title="Adjust statistics" @close="current = undefined">
    <StatEdit :a="a" :k="current" />
    <p>
      Clear an override to restore the calculated total. Armor, shield, dodge, deflection and natural
      armor are shared where applicable.
    </p>
    <div class="line wrap">
      <button
        v-for="k in [...combatStats, ...saves]"
        :class="{ primary: k === current }"
        @click="current = k"
      >
        {{ k }}
      </button>
    </div>
  </Modal>
</template>
