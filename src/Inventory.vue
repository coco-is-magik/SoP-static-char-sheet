<script setup lang="ts">
import { computed, ref } from 'vue'
import { Backpack, Coins, Scale, Shirt, Package, Plus } from 'lucide-vue-next'
import {
  type Actor,
  equipmentFields,
  gearTypes,
  slots,
  currency,
  assets,
  limits,
  weight,
  wealth,
  load,
  round,
  add,
} from './model.ts'
import Panel from './Panel.vue'
import Num from './Num.vue'
import Rows from './Rows.vue'
import Modifiers from './Modifiers.vue'
const props = defineProps<{ a: Actor }>()
const money = computed(() => wealth(props.a))
const burden = computed(() => load(props.a))
const query = ref('')
const list = ref<InstanceType<typeof Rows>>()
const breakdown = computed(() => {
  const groups = new Map<string, number>()
  for (const item of props.a.items) {
    const category = item.category.trim() || 'Uncategorized'
    groups.set(category, round((groups.get(category) ?? 0) + weight(props.a, item)))
  }
  return Array.from(groups.entries())
})
const visible = computed(() =>
  props.a.items
    .filter((i) =>
      [i.name, i.category, i.location, i.slot, i.notes]
        .join(' ')
        .toLowerCase()
        .includes(query.value.toLowerCase()),
    )
    .map((i) => i.id),
)
function create() {
  query.value = ''
  list.value?.edit(add(props.a, 'items'))
}
</script>
<template>
  <datalist id="kinds"><option v-for="t in gearTypes" :value="t" /></datalist>
  <div class="columns">
    <div class="stack">
      <Panel title="Inventory" :icon="Backpack">
        <template #action>
          <button @click="create">
            <Plus />
            Add item
          </button>
        </template>
        <input
          type="search"
          placeholder="Search items, slots or locations"
          v-model="query"
          aria-label="Search inventory"
        />
        <Rows ref="list" k="items" label="item" :a="a" :include="visible" no-add>
          <template #summary="{ i }">
            <template v-for="item in [a.items[i]]">
              × {{ item.qty }}
              <small>
                {{
                  [
                    item.slot,
                    item.stored || a.containers.find((c) => c.id === item.container)?.stored
                      ? 'Stored'
                      : 'Carried',
                    a.containers.find((c) => c.id === item.container)?.name,
                    weight(a, item) + ' lb',
                    round(item.value * item.qty) + ' gp',
                    item.charges,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                }}
              </small>
            </template>
          </template>
          <template #default="{ i }">
            <template v-for="item in [a.items[i]]">
              <div class="fields">
                <label>
                  Quantity
                  <Num label="Quantity" v-model="item.qty" :min="0" />
                </label>
                <label>
                  Unit weight (lb)
                  <Num label="Unit weight" v-model="item.weight" :min="0" />
                </label>
                <label>
                  Unit value (gp)
                  <Num label="Unit value" v-model="item.value" />
                </label>
                <label>
                  Category
                  <input list="kinds" v-model="item.category" placeholder="Weapon, armor…" />
                </label>
                <label>
                  Location
                  <input v-model="item.location" />
                </label>
                <label>
                  Charges / uses
                  <input v-model="item.charges" />
                </label>
                <label>
                  Container
                  <select v-model="item.container">
                    <option value="">None</option>
                    <option v-for="c in a.containers" :value="c.id">
                      {{ c.name || 'Unnamed container' }}
                    </option>
                  </select>
                </label>
                <label>
                  Equipped slot
                  <select v-model="item.slot">
                    <option value="">Unequipped</option>
                    <option v-for="slot in slots">{{ slot }}</option>
                  </select>
                </label>
              </div>
              <label class="check">
                <input type="checkbox" v-model="item.stored" />
                In storage · exclude from load
              </label>
              <details>
                <summary>Modifiers while equipped</summary>
                <p>Only when carried and quantity is positive. One contribution per item row.</p>
                <Modifiers :a="a" :list="item.modifiers" />
              </details>
              <details>
                <summary>Armor, shield & weapon stats</summary>
                <div class="fields">
                  <label v-for="key in equipmentFields">
                    {{ key }}
                    <input v-model="item.stats[key]" />
                  </label>
                </div>
                <label>
                  Additional effects
                  <textarea v-model="item.details" />
                </label>
              </details>
            </template>
          </template>
        </Rows>
        <button class="add" @click="create">
          <Plus />
          Add item
        </button>
      </Panel>
      <Panel title="Containers" :icon="Package">
        <Rows :a="a" k="containers" label="container">
          <template #summary="{ i }">
            <small>
              {{ a.containers[i].stored ? 'Stored' : 'Weight × ' + a.containers[i].factor }} ·
              {{ a.items.filter((t) => t.container === a.containers[i].id).length }} entries
            </small>
          </template>
          <template #default="{ i }">
            <label>
              Contents weight multiplier
              <Num label="Contents weight multiplier" v-model="a.containers[i].factor" :min="0" />
            </label>
            <label class="check">
              <input type="checkbox" v-model="a.containers[i].stored" />
              Store all contents
            </label>
          </template>
        </Rows>
        <p>
          Assign items to containers in Inventory. For a weightless interior, enter 0. Record the empty
          bag as a separate item.
        </p>
      </Panel>
      <Panel title="Worn Items & Weapons" :icon="Shirt">
        <p v-if="!a.items.some((i) => i.slot)">Choose an equipped slot on an item to list it here.</p>
        <div class="line" v-for="item in a.items.filter((i) => i.slot)">
          <span>{{ item.slot }}</span>
          <b>
            {{ item.name }}
            {{
              item.stored || !item.qty || a.containers.some((c) => c.id === item.container && c.stored)
                ? '· inactive'
                : ''
            }}
          </b>
          <button @click="item.slot = ''">Unequip</button>
        </div>
      </Panel>
    </div>
    <div class="stack">
      <Panel title="Load & Lift" :icon="Scale">
        <h3>
          {{ burden.carried }} lb · {{ burden.category
          }}{{ burden.category === 'Overloaded' ? '' : ' load' }}
        </h3>
        <progress :value="burden.carried" :max="burden.thresholds[2] || 1" />
        <div class="fields">
          <label v-for="(key, i) in limits">
            {{ key }} (lb)
            <Num
              :label="key + ' threshold'"
              override
              v-model="a.overrides[key]"
              :placeholder="burden.thresholds[i]"
            />
          </label>
        </div>
        <details v-if="breakdown.length">
          <summary>Carried weight by category</summary>
          <div class="line" v-for="[label, pounds] in breakdown">
            <span>{{ label }}</span>
            <b>{{ pounds }} lb</b>
          </div>
        </details>
        <p>
          STR {{ burden.strength }} · carrying adjustment {{ burden.adjustment }} →
          {{ burden.str }} effective {{ a.overrides.Strength != null ? '(override)' : '' }} · size ×{{
            burden.sizeFactor
          }}
          · capacity ×{{ burden.capacity }}
        </p>
        <p>
          Overhead {{ burden.overhead }} lb · Lift {{ burden.lift }} lb · Push / drag
          {{ burden.drag }} lb
        </p>
        <div class="fields">
          <label>
            Carrying STR adjustment
            <Num v-model="a.nums['Carrying STR']" label="Carrying STR adjustment" placeholder="0" />
          </label>
          <label>
            Capacity multiplier
            <Num
              v-model="a.nums['Capacity factor']"
              label="Capacity multiplier"
              override
              :min="0"
              placeholder="1"
            />
          </label>
        </div>
        <details>
          <summary>Advanced overrides & extra pounds</summary>
          <div class="fields">
            <label>
              Effective STR
              <Num
                override
                :min="0"
                v-model="a.overrides.Strength"
                label="Effective STR"
                :placeholder="burden.str"
              />
            </label>
            <label v-for="key in ['Size factor', 'Extra lb']">
              {{ key }}
              <Num
                v-model="a.nums[key]"
                :min="key === 'Extra lb' ? undefined : 0"
                :label="key"
                override
                :placeholder="key === 'Extra lb' ? 0 : burden.autoSize"
              />
            </label>
          </div>
          <p>
            Standard Strength thresholds × size/body factor × capacity factor + extra pounds. Clear a
            threshold to resume automatic calculation.
          </p>
        </details>
        <label class="check">
          <input type="checkbox" v-model="a.coins" />
          Count coins at 50 per lb ({{ round(burden.coins) }} lb)
        </label>
      </Panel>
      <Panel title="Wealth" :icon="Coins">
        <div class="fields">
          <label v-for="key in currency">
            {{ key }}
            <Num :label="key" :min="0" v-model="a.nums[key]" placeholder="0" />
          </label>
        </div>
        <h3>Cash · {{ money.cash }} gp</h3>
        <h3>Inventory · {{ money.goods }} gp</h3>
        <div class="fields">
          <label v-for="key in assets">
            {{ key }} (gp)
            <Num :label="key" v-model="a.nums[key]" placeholder="0" />
          </label>
        </div>
        <h3>Net wealth · {{ money.net }} gp</h3>
        <p>
          Include stored gear. Enter debts as positive amounts and list only assets not already counted
          in inventory.
        </p>
      </Panel>
    </div>
  </div>
</template>
