<script setup lang="ts">
import { ref, computed } from 'vue'
import { GraduationCap, Trash2, Plus } from 'lucide-vue-next'
import { abilities, skillTotal, signed, type Actor, add, remove, abilityMod } from './model.ts'
import Num from './Num.vue'
import Panel from './Panel.vue'
const props = defineProps<{ a: Actor }>()
const filter = ref('All')
const query = ref('')
const ranks = computed(() => props.a.skills.reduce((n, s) => n + s.ranks, 0))
const budget = computed(() => props.a.classes.reduce((n, c) => n + c.ranks, 0))
const visible = computed(() =>
  props.a.skills.filter(
    (s) =>
      s.name.toLowerCase().includes(query.value.toLowerCase()) &&
      (filter.value === 'All' || (filter.value === 'Trained' ? s.ranks > 0 : s.classSkill)),
  ),
)
function create() {
  filter.value = 'All'
  query.value = ''
  add(props.a, 'skills')
}
function del(id: string) {
  if (confirm('Remove skill?')) remove(props.a, 'skills', id)
}
</script>
<template>
  <Panel title="Skills" :icon="GraduationCap">
    <div class="line wrap">
      <input type="search" aria-label="Search skills" v-model="query" placeholder="Find a skill" />
      <select v-model="filter" aria-label="Skill filter">
        <option>All</option>
        <option>Trained</option>
        <option>Class skills</option>
      </select>
      <strong>{{ ranks }} ranks spent · {{ (a.overrides.Ranks ?? budget) - ranks }} left</strong>
      <label>
        Rank budget
        <Num v-model="a.overrides.Ranks" override label="Rank budget" :placeholder="budget" />
      </label>
    </div>
    <p>
      Trained class skills gain +3. Enter armor penalties as positive numbers. Clear a total to calculate
      it again.
    </p>
    <div class="scroller">
      <table class="skills">
        <thead>
          <tr>
            <th>Class</th>
            <th>Skill</th>
            <th>Total</th>
            <th>Ability</th>
            <th>Mod</th>
            <th>Ranks</th>
            <th>Misc</th>
            <th>Penalty</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in visible" :key="s.id">
            <td>
              <input type="checkbox" :aria-label="s.name + ' class skill'" v-model="s.classSkill" />
            </td>
            <td><input v-model="s.name" aria-label="Skill name" /></td>
            <td>
              <Num
                class="score"
                :class="{ manual: s.override !== '' }"
                v-model="s.override"
                blank
                :placeholder="signed(skillTotal(a, s))"
                :label="s.name + ' override'"
              />
            </td>
            <td>
              <select v-model="s.ability" aria-label="Ability">
                <option value="">—</option>
                <option v-for="ab in abilities">{{ ab }}</option>
              </select>
            </td>
            <td>{{ signed(abilityMod(a, s.ability)) }}</td>
            <td><Num v-model="s.ranks" :min="0" :label="s.name + ' ranks'" /></td>
            <td><Num v-model="s.misc" :label="s.name + ' misc'" /></td>
            <td><Num v-model="s.armor" :label="s.name + ' penalty'" /></td>
            <td>
              <button class="plain" :aria-label="'Remove ' + s.name" @click="del(s.id)">
                <Trash2 />
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <button class="add" @click="create">
      <Plus />
      Add skill
    </button>
  </Panel>
</template>
