<script setup lang="ts">
import { computed } from 'vue'
import { abilities, type Actor } from './model.ts'
import { limits, cohortJobs, cohortKind, archetypes, archetypeTrades } from './roster.ts'
import { type companionStats, enhancementSlots } from './companions.ts'
import { armors, weapons, shields, primaryWeapon } from './companionCombat.ts'
import { alignments, planar, implementSpheres } from './companionForms.ts'
import spheres from './spheresData.json'
import { npcJob, role } from './retainers.ts'
import { races, racialChoices } from './presets.ts'
import Num from './Num.vue'
const props = defineProps<{ a: Actor; c: Actor; p: ReturnType<typeof companionStats> }>()
const b = computed(() => limits(props.a))
const kind = computed(() => cohortKind(props.a, props.c))
const selected = computed(() => role(props.c, b.value.jobs))
const npc = computed(
  () =>
    kind.value === 'Advanced' ||
    (props.c.details.Source === 'Faction' && !!npcJob(props.c.details.Form)),
)
const prof = computed(() => props.c.details.Form)
const enhancements = computed(() => enhancementSlots(props.p.hd))
const trades = computed(() => archetypeTrades(props.c))
const arch = computed(() => archetypes(props.c))
const choices = computed(() => racialChoices(props.c.details.Race))
const gear = computed(() => props.c.details.Source !== 'Conjuration' || props.p.battle)
</script>
<template>
  <template v-if="c.details.Source === 'Leadership'">
    <label v-if="b.construct || b.undead || b.advanced || b.exotic || b.planar">
      Cohort kind
      <select :value="kind" @change="c.details.Kind = ($event.target as HTMLSelectElement).value">
        <option v-if="!b.constructOnly">Standard</option>
        <option v-if="b.construct">Construct</option>
        <option v-if="b.undead && !b.constructOnly">Undead</option>
        <option v-if="b.planar && !b.constructOnly" value="Planar">Friends In High Places</option>
        <option v-if="b.exotic && !b.constructOnly" value="Exotic">Strange Bedfellows</option>
        <option v-if="b.advanced && !b.constructOnly">Advanced</option>
      </select>
    </label>
    <label v-if="kind === 'Advanced'">
      Creature CR · max {{ Math.floor(b.dip / 2) }}
      <Num label="Creature CR" v-model="c.nums.CR" :min="0" />
    </label>
    <template v-else>
      <label
        v-if="(kind === 'Construct' && b.construct > 1) || (kind === 'Undead' && b.undead > 1)"
        class="check"
      >
        <input type="checkbox" true-value="yes" false-value="" v-model="c.details.Mindless" />
        Mindless cohort
      </label>
      <template v-if="kind === 'Planar'">
        <label>
          Planar alignment
          <select v-model="c.details.Plane">
            <option v-for="n in alignments">{{ n }}</option>
          </select>
        </label>
        <label v-for="k in ['Benefit', 'Second']">
          Planar {{ k }}
          <select v-model="c.details[k]">
            <option
              v-for="n in planar.filter((n) => n !== c.details[k === 'Benefit' ? 'Second' : 'Benefit'])"
            >
              {{ n }}
            </option>
          </select>
        </label>
      </template>
      <template v-if="kind === 'Exotic'">
        <label>
          Creature form
          <select v-model="c.details.Body">
            <option value="">Choose…</option>
            <option v-for="n in Object.keys(spheres.Conjuration.bases)">{{ n }}</option>
          </select>
        </label>
        <label>
          Type and subtype
          <input v-model="c.details.Subtype" />
        </label>
        <label class="check">
          <input type="checkbox" v-model="c.details.TradeFeat" true-value="yes" false-value="" />
          Trade one feat for another form (GM)
        </label>
      </template>
      <label v-if="['Construct', 'Planar', 'Exotic'].includes(kind)">
        Size
        <select
          :value="c.details.Size || 'Medium'"
          @change="c.details.Size = ($event.target as HTMLSelectElement).value"
        >
          <option>Medium</option>
          <option>Small</option>
        </select>
      </label>
      <label v-if="kind === 'Undead'">
        DR 5 /
        <select
          :value="c.details.DR || 'bludgeoning'"
          @change="c.details.DR = ($event.target as HTMLSelectElement).value"
        >
          <option>bludgeoning</option>
          <option>slashing</option>
        </select>
      </label>
      <label>
        Cohort type
        <select v-model="c.details.Form" aria-label="Cohort type">
          <option value="">Choose profession…</option>
          <option v-for="n in cohortJobs(a, c)">{{ n }}</option>
        </select>
      </label>
      <label>
        Cohort HD
        <select
          aria-label="Cohort HD"
          :value="c.nums['Cohort HD'] || 0"
          @change="c.nums['Cohort HD'] = Number(($event.target as HTMLSelectElement).value)"
        >
          <option :value="0">Follow maximum ({{ b.individual }})</option>
          <option v-if="c.nums['Cohort HD'] > b.individual" :value="c.nums['Cohort HD']" disabled>
            {{ c.nums['Cohort HD'] }} · over limit
          </option>
          <option v-for="n in b.individual">{{ n }}</option>
        </select>
      </label>
      <label v-if="b.squad" class="check">
        <input type="checkbox" v-model="c.details.Squad" true-value="yes" false-value="" />
        Squad · recruit a troop
      </label>
      <template v-if="!['Construct', 'Exotic'].includes(kind)">
        <label>
          Race
          <select v-model="c.details.Race" aria-label="Cohort race">
            <option value="">No racial adjustments</option>
            <option v-for="n in races">{{ n }}</option>
          </select>
        </label>
        <label v-if="choices.length">
          Racial ability
          <select aria-label="Cohort racial ability" v-model="c.details.Racial">
            <option value="">Choose +2…</option>
            <option v-for="n in choices">{{ n }}</option>
          </select>
        </label>
      </template>
      <label v-for="(n, i) in enhancements">
        Enhancement +{{ n }}
        <select :aria-label="'Enhancement +' + n" v-model="c.details['Enhancement ' + i]">
          <option value="">Choose…</option>
          <option
            v-for="v in abilities.filter(
              (k) =>
                !p.absent.includes(k) &&
                !(k === 'CON' && kind === 'Construct') &&
                !enhancements.some((_, j) => j !== i && c.details['Enhancement ' + j] === k),
            )"
          >
            {{ v }}
          </option>
        </select>
      </label>
    </template>
  </template>
  <template v-if="c.details.Source === 'Faction'">
    <label>
      Retainer profession
      <select aria-label="Retainer profession" v-model="c.details.Form" @change="delete c.details.Role">
        <option value="">Choose profession…</option>
        <option v-for="j in b.jobs">{{ j.name }}</option>
      </select>
    </label>
    <label v-if="selected.roles.length">
      Role · authorizations
      <select
        aria-label="Retainer role"
        :value="selected.selected[0]"
        @change="c.details.Role = ($event.target as HTMLSelectElement).value[0]"
      >
        <option v-for="r in selected.roles" :value="r[0]">{{ r }}</option>
      </select>
    </label>
    <label v-if="['Expert', 'Driver'].includes(prof)">
      Ability at 15
      <select aria-label="Ability at 15" v-model="c.details.Specialty">
        <option value="">Choose…</option>
        <option v-for="n in abilities">{{ n }}</option>
      </select>
    </label>
    <label v-if="['Academician', 'Magician', 'Priest'].includes(prof)">
      Dabbler magic
      <select v-model="c.details.Magic">
        <option>Spell slots</option>
        <option>Spheres</option>
      </select>
    </label>
    <label v-if="b.greaterDabbler && ['Academician', 'Magician', 'Priest'].includes(prof)" class="check">
      <input type="checkbox" true-value="yes" false-value="" v-model="c.details.Greater" />
      Greater dabbler
    </label>
    <template v-if="!npc">
      <label>
        Retainer race
        <select
          aria-label="Retainer race"
          :value="c.details.Race || 'Human'"
          @change="c.details.Race = ($event.target as HTMLSelectElement).value"
        >
          <option v-if="c.details.Race && !races.some((n) => n === c.details.Race)">
            {{ c.details.Race }}
          </option>
          <option v-for="n in races">{{ n }}</option>
          <option v-if="c.details.Race !== 'Custom'">Custom</option>
        </select>
      </label>
      <label v-if="c.details.Race && c.details.Race !== 'Human' && choices.length">
        Racial ability
        <select aria-label="Retainer racial ability" v-model="c.details.Racial">
          <option value="">Choose +2…</option>
          <option v-for="n in choices">{{ n }}</option>
        </select>
      </label>
      <label v-if="c.details.Race === 'Custom'">
        Custom race
        <input v-model="c.details.CustomRace" />
      </label>
    </template>
    <label v-else>
      NPC race
      <input v-model="c.details.Race" />
    </label>
    <details v-if="c.details.Race && c.details.Race !== 'Human' && !npc">
      <summary>Additional GM adjustments</summary>
      <label v-for="(n, i) in abilities">
        {{ n }}
        <Num v-model="c.scores[i].misc" :label="'Retainer adjustment ' + n" />
      </label>
    </details>
  </template>
  <template v-if="npc">
    <small>Use the creature’s stat block. Enter base saves before ability modifiers.</small>
    <label>
      Hit Dice
      <Num v-model="c.nums.HD" label="NPC HD" :min="1" />
    </label>
    <label>
      Maximum HP
      <Num v-model="c.maxHp" label="NPC max HP" />
    </label>
    <label>
      AC
      <Num v-model="c.overrides['Armor class']" override label="NPC AC" />
    </label>
    <label v-for="n in ['BAB', 'Fortitude', 'Reflex', 'Will']">
      {{ n }}
      <Num v-model="c.nums[n]" :label="'NPC ' + n" />
    </label>
    <label v-for="(n, i) in abilities">
      {{ n }}
      <Num v-model="c.scores[i].base" :label="'NPC ' + n" />
    </label>
    <label>
      Attack
      <input v-model="c.details.Attack" />
    </label>
    <label>
      Speed
      <input v-model="c.details.Speed" />
    </label>
  </template>
  <template v-if="c.details.Source === 'Conjuration' || kind === 'Exotic'">
    <label v-if="(kind === 'Exotic' ? c.details.Body : prof) === 'Orb'">
      Orb attack
      <select v-model="c.details.Orb">
        <option>Bite</option>
        <option>Slam</option>
      </select>
    </label>
    <label v-if="(kind === 'Exotic' ? c.details.Body : prof) === 'Vermin'">
      Legs
      <select v-model="c.details.Legs">
        <option>6</option>
        <option>8</option>
      </select>
    </label>
    <label v-if="arch.includes('Mage')" class="check">
      <input
        type="checkbox"
        v-model="c.details.Implement"
        :disabled="!trades.canImplement && c.details.Implement !== 'yes'"
        true-value="yes"
        false-value=""
      />
      Trade attacks for Implement Bearer
    </label>
    <small v-if="arch.includes('Mage') && trades.implementReason">{{ trades.implementReason }}</small>
    <label v-if="arch.includes('Mage') && trades.implement">
      Implement sphere
      <select v-model="c.details.ImplementSphere">
        <option v-for="n in implementSpheres">{{ n }}</option>
      </select>
    </label>
    <template v-if="arch.includes('Martial Companion')">
      <label>
        Practitioner ability
        <select aria-label="Practitioner ability" v-model="c.details.Practitioner">
          <option disabled :value="undefined">Choose ability…</option>
          <option v-for="n in ['INT', 'WIS', 'CHA']">{{ n }}</option>
        </select>
      </label>
      <label class="check">
        <input
          type="checkbox"
          v-model="c.details.Battle"
          :disabled="(!trades.canBattle || p.battleForms >= 2) && c.details.Battle !== 'yes'"
          true-value="yes"
          false-value=""
        />
        Trade base natural attacks for a bonus Battle Creature pick
      </label>
      <small v-if="!trades.canBattle">{{ trades.battleReason }}</small>
      <small v-else-if="!trades.battle && p.battleForms >= 2">
        Both Battle Creature picks are filled. Remove one to trade base attacks.
      </small>
      <small v-else-if="trades.battle && !p.battle">
        Choose a base form and check your Conjuration caster level to activate Battle Creature.
      </small>
      <small v-else-if="trades.battle" role="status">
        Base attacks replaced · Battle Creature {{ p.battleForms }}/2 · no form slot spent.
      </small>
    </template>
    <template v-if="arch.includes('Guileful Companion [LotS]')">
      <label>
        Exchange for Trade Expertise
        <select
          aria-label="Exchange for Trade Expertise"
          :value="c.details.Exchange || 'Special abilities'"
          @change="c.details.Exchange = ($event.target as HTMLSelectElement).value"
        >
          <option :disabled="!trades.canTradeSpecial">Special abilities</option>
          <option :disabled="!trades.canTradeAttacks">Attacks</option>
          <option :disabled="!trades.canTradeAttacks || !trades.canTradeSpecial">Both</option>
        </select>
      </label>
      <small v-if="trades.specialReason || trades.guileReason">
        {{ trades.specialReason }} {{ trades.guileReason }}
      </small>
      <label v-if="c.details.Exchange === 'Both' && trades.guile">
        Bonus talent
        <select v-model="c.details.GuileBonus">
          <option>Sage Companion</option>
          <option>Skillful Companion</option>
        </select>
      </label>
    </template>
    <label v-if="arch.includes('Distinct Kin [DbH]')">
      Subtype
      <input v-model="c.details.Subtype" />
    </label>
    <label v-if="p.notes.some((n) => n.startsWith('Multiattack ·')) && p.natural.length > 1">
      Second attack
      <select v-model="c.details.Repeat">
        <option v-for="n in p.natural">{{ n }}</option>
      </select>
    </label>
  </template>
  <small v-if="p.racialSummary">{{ p.racialSummary }}</small>
  <template v-if="p.featSlots !== null">
    <label v-if="c.details.Source !== 'Conjuration'">
      Armor
      <select
        aria-label="Companion armor"
        :value="p.armor"
        @change="c.details.Armor = ($event.target as HTMLSelectElement).value"
      >
        <option value="">None</option>
        <option v-for="item in armors">{{ item.name }}</option>
      </select>
    </label>
    <label v-if="c.details.Source !== 'Conjuration' || p.shieldBearer">
      Shield
      <select
        aria-label="Companion shield"
        :value="p.shield"
        @change="c.details.Shield = ($event.target as HTMLSelectElement).value"
      >
        <option value="">None</option>
        <option
          v-for="item in shields.filter(
            (w) => !w.name.includes('tower') || p.feats.includes('Tower Shield Proficiency'),
          )"
        >
          {{ item.name }}
        </option>
      </select>
    </label>
    <template v-if="gear && !p.squad">
      <small v-if="p.battle">
        <b v-if="!p.weapons.length">No weapon selected.</b>
        Choose up to two proficient weapons. Masterwork and enhancement bonuses apply automatically.
        <template v-if="trades.battle && c.details.Weapon === undefined">
          Dagger is the default. Choose None to leave this slot empty.
        </template>
      </small>
      <label v-for="n in ['Weapon', 'Secondary', ...p.extraWeapons]">
        {{ n === 'Weapon' ? 'Weapon' : n === 'Secondary' ? 'Alternate weapon' : n }}
        <select
          :aria-label="'Companion ' + n"
          :value="n === 'Weapon' ? primaryWeapon(c) : c.details[n] || ''"
          @change="c.details[n] = ($event.target as HTMLSelectElement).value"
        >
          <option value="">None</option>
          <option v-for="item in weapons">{{ item.name }}</option>
        </select>
      </label>
    </template>
  </template>
</template>
