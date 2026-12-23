<script setup lang="ts">
import { computed, ref, watch, nextTick, onMounted } from 'vue'
import {
  Menu,
  Users,
  ChevronDown,
  Download,
  Check,
  Heart,
  Sparkles,
  Shield,
  Zap,
  Footprints,
  UserRound,
  Swords,
  GraduationCap,
  Orbit,
  BookOpen,
  Backpack,
  PawPrint,
  Milestone,
  ScrollText,
  Plus,
  FileUp,
  Printer,
  FileJson,
  Copy,
  Trash2,
  ArrowLeft,
} from 'lucide-vue-next'
import {
  type Sheet,
  type Actor,
  actor,
  uid,
  level,
  nameOf,
  stat,
  signed,
  importSheet,
  copy,
} from './model.ts'
import { useLibrary } from './useLibrary.ts'
import Modal from './Modal.vue'
import Panel from './Panel.vue'
import Overview from './Overview.vue'
import Portrait from './Portrait.vue'
import Skills from './Skills.vue'
import Magic from './Magic.vue'
import Features from './Features.vue'
import Advancement from './Advancement.vue'
import Inventory from './Inventory.vue'
import Rows from './Rows.vue'
import PrintSheet from './PrintSheet.vue'
import Effects from './Effects.vue'
import { running } from './effects.ts'
import { speed } from './model.ts'
import { Activity } from 'lucide-vue-next'
const { entries, current, status, error, change, download, persist } = useLibrary()
const sheet = computed(() => current.value?.data)
const companion = ref('')
const a = computed(
  () => sheet.value?.companions.find((c) => c.id === companion.value) ?? sheet.value?.hero,
)
const modal = ref('')
const tab = ref('Overview')
const tabs = {
  Overview: UserRound,
  Combat: Swords,
  Effects: Activity,
  Skills: GraduationCap,
  Spheres: Orbit,
  Abilities: BookOpen,
  Inventory: Backpack,
  Companions: PawPrint,
  Advancement: Milestone,
  Notes: ScrollText,
}
const bar = ref<HTMLElement>()
const pinned = ref(false)
onMounted(() =>
  window.addEventListener(
    'scroll',
    () => {
      pinned.value = !!bar.value && bar.value.getBoundingClientRect().top <= 0
    },
    { passive: true },
  ),
)
const importError = ref('')
const resources = [
  { label: 'Hit Points', key: 'hp', icon: Heart },
  { label: 'Spell Points', key: 'sp', icon: Sparkles },
] as const
const quick = [
  { label: 'Armor Class', icon: Shield },
  { label: 'Initiative', icon: Zap },
  { label: 'Speed', icon: Footprints },
] as const
const maximum = (a: Actor, key: 'hp' | 'sp') => (key === 'hp' ? a.maxHp : stat(a, 'Spell points'))
function revealTab() {
  nextTick(() => {
    const nav = document.querySelector('nav')
    const current = nav?.querySelector<HTMLElement>('[aria-current]')
    if (nav && current) {
      const offset = current.getBoundingClientRect().left - nav.getBoundingClientRect().left
      if (offset < 0 || offset + current.offsetWidth > nav.clientWidth)
        nav.scrollLeft += offset - (nav.clientWidth - current.offsetWidth) / 2
    }
  })
}
function switchTab(name: string) {
  modal.value = ''
  revealTab()
  tab.value = name
  if (bar.value && bar.value.getBoundingClientRect().top <= 1)
    window.scrollTo(
      0,
      document.querySelector('.landscape')!.getBoundingClientRect().bottom +
        window.scrollY +
        parseFloat(getComputedStyle(bar.value).marginTop),
    )
}
async function jump(id: string) {
  switchTab(id === 'sp' ? 'Spheres' : id === 'Speed' ? 'Overview' : 'Combat')
  await nextTick()
  const target = document.getElementById(id.replaceAll(' ', '-'))
  if (!target) return
  target.tabIndex = -1
  target.focus({ preventScroll: true })
  window.scrollBy(0, target.getBoundingClientRect().top - (bar.value?.offsetHeight ?? 0) - 12)
}
function view(id = '', page = 'Overview') {
  companion.value = id
  tab.value = page
  revealTab()
  modal.value = ''
  window.scrollTo(0, 0)
}
async function manage(action: string, s?: Sheet) {
  if (await change(action, s)) {
    view()
  }
}
async function upload(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  input.value = ''
  try {
    const data = importSheet(JSON.parse(await file.text()))
    await manage('import', data)
  } catch {
    importError.value =
      'Invalid or incompatible character file. Use a version 1 JSON backup from this sheet.'
  }
}
function addCompanion(c?: Actor) {
  const item = c ? { ...copy(c), id: uid(), name: nameOf(c) + ' (copy)' } : actor.parse({})
  sheet.value!.companions.push(item)
  view(item.id)
}
function removeCompanion(i: number) {
  if (confirm('Remove this companion and all its records?')) sheet.value!.companions.splice(i, 1)
}
async function print() {
  modal.value = ''
  await nextTick()
  window.print()
}
watch(modal, () => {
  importError.value = ''
})
</script>
<template>
  <div class="screen" v-if="a && sheet">
    <header class="mast">
      <div class="wrapWidth line">
        <div class="brand">
          <img src="/star.svg" alt="" />
          Spheres
          <em>of</em>
          Power
        </div>
        <div class="tools">
          <span class="status" :class="{ danger: error }">
            <Check v-if="status === 'Saved locally'" />
            {{ status }}
          </span>
          <button @click="modal = 'Characters'">
            <Users />
            Characters
            <ChevronDown />
          </button>
          <button class="export" @click="modal = 'Export Character'">
            <Download />
            Export
            <ChevronDown />
          </button>
        </div>
      </div>
    </header>
    <div v-if="error" class="alert" role="alert">
      {{ error }}
      <button @click="persist">Retry</button>
      <button @click="download">Export JSON</button>
    </div>
    <div v-if="companion" class="return">
      <button @click="view('', 'Companions')">
        <ArrowLeft />
        Back to {{ nameOf(sheet.hero) }}
      </button>
      Editing companion
    </div>
    <div class="landscape">
      <div class="wrapWidth hero">
        <Portrait :a="a" :key="a.id" />
        <div class="identity">
          <h1 class="name">{{ nameOf(a) }}</h1>
          <div class="traits">
            <span>Level {{ level(a) }}</span>
            <span
              v-for="trait in [
                a.classes
                  .map((c) => c.name)
                  .filter(Boolean)
                  .join(' / '),
                a.details.Race,
                a.details.Alignment,
              ].filter(Boolean)"
            >
              {{ trait }}
            </span>
          </div>
        </div>
      </div>
    </div>
    <div class="sticky" ref="bar" :class="{ pinned }">
      <div class="wrapWidth">
        <div class="bar">
          <div v-for="r in resources" :class="['resource', r.key]">
            <div class="meter">
              <button class="plain" @click="jump(r.key)">
                <component :is="r.icon" />
                {{ r.label }}
              </button>
              <div class="track">
                <span
                  :style="{
                    width: Math.min(100, Math.max(0, (a[r.key] / (maximum(a, r.key) || 1)) * 100)) + '%',
                  }"
                ></span>
              </div>
            </div>
            <div class="step">
              <button :aria-label="'Decrease ' + r.label" @click="a[r.key]--">−</button>
              <button class="plain count" @click="jump(r.key)">
                <b>{{ a[r.key] }}</b>
                <span>/ {{ maximum(a, r.key) }}</span>
                <sup v-if="r.key === 'hp' ? a.tempHp : a.tempSp">
                  +{{ r.key === 'hp' ? a.tempHp : a.tempSp }}
                </sup>
              </button>
              <button :aria-label="'Increase ' + r.label" @click="a[r.key]++">+</button>
            </div>
          </div>
          <button
            v-for="q in quick"
            class="plain quick"
            @click="jump(q.label === 'Armor Class' ? 'Armor class' : q.label)"
          >
            <component :is="q.icon" />
            <span>
              {{ q.label }}
              <b>
                {{
                  q.label === 'Armor Class'
                    ? stat(a, 'Armor class')
                    : q.label === 'Initiative'
                      ? signed(stat(a, 'Initiative'))
                      : speed(a) + ' ft'
                }}
              </b>
            </span>
          </button>
        </div>
        <button v-if="a.conditions.some(running)" class="effectStrip" @click="switchTab('Effects')">
          Active: {{ a.conditions.filter(running).length }}
          <span v-if="a.conditions.some((e) => running(e) && e.concentrating)">
            Concentrating:
            {{
              a.conditions
                .filter((e) => running(e) && e.concentrating)
                .map((e) => e.name || 'Unnamed effect')
                .join(', ')
            }}
          </span>
          · Manage
        </button>
        <div class="navBox">
          <nav>
            <template v-for="(icon, key) in tabs">
              <button
                v-if="!companion || key !== 'Companions'"
                class="plain"
                :aria-current="tab === key ? 'page' : undefined"
                @click="switchTab(key)"
              >
                <component :is="icon" />
                {{ key }}
              </button>
            </template>
          </nav>
          <button class="plain sections" aria-label="All sections" @click="modal = 'Sheet Sections'">
            <Menu />
          </button>
        </div>
      </div>
    </div>
    <main class="wrapWidth" :key="a.id">
      <Overview
        v-if="tab === 'Overview' || tab === 'Combat'"
        :combat="tab === 'Combat'"
        :a="a"
        @jump="jump"
      />
      <Effects v-if="tab === 'Effects'" :a="a" />
      <Skills v-if="tab === 'Skills'" :a="a" />
      <Magic v-if="tab === 'Spheres'" :a="a" />
      <Panel v-if="tab === 'Abilities'" title="Abilities" :icon="BookOpen">
        <p v-if="!a.features.length">
          Record talents, feats, class features, boons and drawbacks. Add a wiki link for quick reference
          or a level and source for your ledger.
        </p>
        <Features :a="a" />
      </Panel>
      <Inventory v-if="tab === 'Inventory'" :a="a" />
      <Panel v-if="tab === 'Companions'" title="Companions" :icon="PawPrint">
        <p v-if="!sheet.companions.length">
          Add a familiar, summon or other companion. Each gets its own stats, resources, abilities and
          equipment.
        </p>
        <div class="line wrap companion" v-for="(c, i) in sheet.companions" :key="c.id">
          <img :src="c.portrait || '/ranger.webp'" alt="" />
          <button class="plain summary" @click="view(c.id)">
            {{ nameOf(c) }} · Level {{ level(c) }}
          </button>
          <span>HP {{ c.hp }} / {{ c.maxHp }} · AC {{ stat(c, 'Armor class') }}</span>
          <button @click="view(c.id)">Open</button>
          <button aria-label="Duplicate companion" @click="addCompanion(c)"><Copy /></button>
          <button aria-label="Remove companion" @click="removeCompanion(i)"><Trash2 /></button>
        </div>
        <button class="add" @click="addCompanion()">
          <Plus />
          Add companion
        </button>
      </Panel>
      <Advancement v-if="tab === 'Advancement'" :a="a" />
      <Panel v-if="tab === 'Notes'" title="Notes" :icon="ScrollText">
        <p v-if="!a.notes.length">Keep session notes, goals and character background with this sheet.</p>
        <Rows :a="a" k="notes" label="note">
          <template #summary="{ i }">
            <small class="multiline">{{ a.notes[i].notes }}</small>
          </template>
        </Rows>
      </Panel>
    </main>
    <footer class="wrapWidth">
      Stored in this browser only.
      <button class="plain" @click="download">Back up character</button>
    </footer>
    <Modal v-if="modal" :key="modal" :title="modal" @close="modal = ''">
      <div v-if="modal === 'Sheet Sections'" class="sectionMenu">
        <template v-for="(icon, key) in tabs">
          <button
            v-if="!companion || key !== 'Companions'"
            :class="{ primary: tab === key }"
            @click="switchTab(key)"
          >
            <component :is="icon" />
            {{ key }}
          </button>
        </template>
      </div>
      <template v-if="modal === 'Characters'">
        <p>
          Characters are stored in this browser on this site. Export JSON before clearing site data or
          moving devices.
        </p>
        <div class="line library" v-for="{ data } in entries" :key="data.hero.id">
          <button class="plain summary" @click="manage('open', data)">
            <span>
              {{ nameOf(data.hero) }}
              <small>
                Level {{ level(data.hero) }} · {{ data.hero.details.Campaign || 'No campaign' }}
              </small>
            </span>
            <Check v-if="data.hero.id === sheet.hero.id" />
          </button>
          <button aria-label="Duplicate character" title="Duplicate" @click="manage('duplicate', data)">
            <Copy />
          </button>
          <button aria-label="Delete character" title="Delete" @click="manage('delete', data)">
            <Trash2 />
          </button>
        </div>
        <div class="line wrap">
          <button class="primary" @click="manage('new')">
            <Plus />
            New character
          </button>
          <label class="button">
            <FileUp />
            Import JSON
            <input hidden type="file" accept=".json" @change="upload" />
          </label>
        </div>
        <p v-if="importError" role="alert" class="danger">{{ importError }}</p>
      </template>
      <template v-if="modal === 'Export Character'">
        <p>
          Export {{ nameOf(sheet.hero) }} and all companions. JSON includes the full editable sheet.
          Import it from Characters to restore a separate copy.
        </p>
        <div class="line wrap">
          <button class="primary" @click="download">
            <FileJson />
            Download JSON
          </button>
          <button @click="print">
            <Printer />
            Print / Save PDF
          </button>
        </div>
      </template>
    </Modal>
  </div>
  <p v-else>Opening character sheet…</p>
  <PrintSheet v-if="sheet" :sheet="sheet" />
</template>
