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
import equipment from './equipment.json'
import { payment } from './play.ts'
import Hands from './Hands.vue'
const catalog = ref(''),
  containerSearch = ref(''),
  message = ref(''),
  amount = ref(1),
  denom = ref('Gold')
type Goods = Partial<Actor['items'][number]> & { name: string; value: number; weight: number }
const worn: Goods[] = [
  {
    name: 'Chain coat',
    category: 'Armor',
    weight: 40,
    value: 75,
    stats: {
      Type: 'Medium Armor',
      AC: '4',
      'Max DEX': '5',
      'Check penalty': '-2',
      'Spell failure': '30%',
    },
  },
]
for (const value of [1, 2, 3, 4, 5]) {
  for (const [name, slot, weight, targets, type] of [
    ['Ring of protection', 'Ring 1', 0, ['Armor class'], 'Deflection'],
    ['Amulet of natural armor', 'Neck', 0, ['Armor class'], 'Natural armor'],
    ['Cloak of resistance', 'Shoulders', 1, ['Fortitude', 'Reflex', 'Will'], 'Resistance'],
  ] as const)
    worn.push({
      name: name + ' +' + value,
      value: value ** 2 * (type === 'Resistance' ? 1000 : 2000),
      weight,
      category: 'Worn item',
      stats: { Slot: slot },
      modifiers: targets.map((target) => ({ target, type, value })),
    })
}
for (const [name, target] of [
  ['Belt of giant strength', 'STR'],
  ['Belt of incredible dexterity', 'DEX'],
  ['Belt of mighty constitution', 'CON'],
  ['Headband of vast intelligence', 'INT'],
  ['Headband of inspired wisdom', 'WIS'],
  ['Headband of alluring charisma', 'CHA'],
])
  for (const value of [2, 4, 6])
    worn.push({
      name: name + ' +' + value,
      value: 1000 * value ** 2,
      weight: 1,
      category: 'Worn item',
      stats: { Slot: name.split(' ')[0] },
      modifiers: [{ target, type: 'Enhancement', value }],
    })
const goods: Goods[] = [...(equipment as Goods[]), ...worn]
const bags = goods.filter((g) =>
  /backpack|sack|saddlebags|chest|barrel|pouch|basket|case|flask/i.test(g.name),
)
const search = (items: Goods[], q: string) =>
  q.trim()
    ? items
        .filter((g) =>
          q
            .toLowerCase()
            .trim()
            .split(/\s+/)
            .every((w) => (g.name + ' ' + g.category).toLowerCase().includes(w)),
        )
        .slice(0, 12)
    : []
function obtain(g: Goods, buy: boolean, bag = false) {
  const change = buy ? payment(props.a, g.value) : {}
  if (!change) {
    message.value = 'Not enough loose coins or invalid denominations.'
    return
  }
  add(props.a, 'items', g)
  if (bag) add(props.a, 'containers', { name: g.name })
  Object.assign(props.a.nums, change)
  query.value = ''
  message.value = (buy ? 'Bought ' : 'Added ') + g.name
}
function equip(item: Actor['items'][number]) {
  if (item.slot) {
    item.stats.Slot = item.slot
    item.slot = ''
    return
  }
  item.slot =
    item.stats.Slot ||
    (['Armor', 'Weapon', 'Shield'].includes(item.category) ? item.category : 'Slotless')
  if (item.slot === 'Ring 1' && props.a.items.some((i) => i !== item && i.slot === 'Ring 1'))
    item.slot = 'Ring 2'
  item.stored = false
  if (props.a.containers.some((c) => c.id === item.container && c.stored)) item.container = ''
}
function coins(sign: number) {
  const a = props.a
  if (!Number.isSafeInteger(amount.value) || amount.value <= 0) return
  if (sign > 0) {
    a.nums[denom.value] = (a.nums[denom.value] ?? 0) + amount.value
    message.value = 'Coins added'
    return
  }
  const result = payment(a, amount.value * [10, 1, 0.1, 0.01][currency.indexOf(denom.value)])
  if (result) Object.assign(a.nums, result)
  message.value = result ? 'Coins spent' : 'Not enough loose coins.'
}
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
        <label>
          Equipment catalog
          <input
            type="search"
            aria-label="Search catalog"
            v-model="catalog"
            placeholder="Longsword, chainmail, cloak…"
          />
        </label>
        <div v-for="g in search(goods, catalog)" class="line wrap">
          <b>{{ g.name }}</b>
          <small>{{ g.weight }} lb</small>
          <button @click="obtain(g, false)">Add</button>
          <button @click="obtain(g, true)">Buy · {{ g.value }} gp</button>
        </div>
        <small v-if="catalog && !search(goods, catalog).length">
          No match. Use Add item for custom gear.
        </small>
        <p role="status">{{ message }}</p>
        <input
          type="search"
          placeholder="Search items, slots or locations"
          v-model="query"
          aria-label="Search inventory"
        />
        <Rows ref="list" k="items" label="item" :a="a" :include="visible" no-add>
          <template #after="{ i }">
            <button :disabled="!a.items[i].qty && !a.items[i].slot" @click="equip(a.items[i])">
              {{ a.items[i].slot ? 'Unequip' : 'Equip' }}
            </button>
          </template>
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
        <label>
          Find a container
          <input type="search" v-model="containerSearch" placeholder="Backpack, chest, pouch…" />
        </label>
        <div v-for="g in search(bags, containerSearch)" class="line wrap">
          <b>{{ g.name }}</b>
          <button @click="obtain(g, false, true)">Add</button>
          <button @click="obtain(g, true, true)">Buy · {{ g.value }} gp</button>
        </div>
        <p v-if="containerSearch" role="status">{{ message }}</p>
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
          Catalog containers include the empty bag in inventory. Assign contents in the item editor. Zero
          makes contents weightless.
        </p>
      </Panel>
      <Panel title="Worn Items & Weapons" :icon="Shirt">
        <Hands :a="a" />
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
          <button @click="equip(item)">Unequip</button>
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
            <output>{{ burden.thresholds[i] }}</output>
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
        <details>
          <summary>How load is calculated</summary>
          <p>
            Strength thresholds × body size × capacity, plus extra pounds. Use Effects to adjust carrying
            STR, Capacity or Extra lb.
          </p>
          <template v-for="key in [...limits, 'Strength']">
            <button v-if="a.overrides[key] != null" @click="delete a.overrides[key]">
              Clear legacy {{ key }} override
            </button>
          </template>
          <template v-for="key in ['Carrying STR', 'Capacity factor', 'Size factor', 'Extra lb']">
            <button v-if="a.nums[key] != null" @click="delete a.nums[key]">
              Clear legacy {{ key }} ({{ a.nums[key] }})
            </button>
          </template>
        </details>
        <label class="check">
          <input type="checkbox" v-model="a.coins" />
          Count coins at 50 per lb ({{ round(burden.coins) }} lb)
        </label>
      </Panel>
      <Panel title="Wealth" :icon="Coins">
        <div class="coinGrid">
          <label v-for="key in currency">
            {{ key }}
            <Num :label="key" :min="0" v-model="a.nums[key]" placeholder="0" />
          </label>
        </div>
        <div class="fields">
          <label>
            Amount
            <Num label="Coin amount" v-model="amount" :min="1" />
          </label>
          <label>
            Denomination
            <select v-model="denom">
              <option v-for="k in currency">{{ k }}</option>
            </select>
          </label>
        </div>
        <div class="line wrap">
          <button @click="coins(1)">Add coins</button>
          <button @click="coins(-1)">Spend coins</button>
        </div>
        <small role="status">{{ message }}</small>
        <p>Loose coins · {{ money.cash }} gp</p>
        <p>Inventory value (including storage) · {{ money.goods }} gp</p>
        <p v-for="key in assets.filter((k) => a.nums[k])">
          Legacy {{ key }} · {{ a.nums[key] }} gp
          <button @click="delete a.nums[key]">Clear</button>
        </p>
        <h3>Net wealth · {{ money.net }} gp</h3>
      </Panel>
    </div>
  </div>
</template>
