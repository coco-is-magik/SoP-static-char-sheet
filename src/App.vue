<script setup lang="ts">
import { useSheetViewport } from './viewport.ts'
import { syncRoster } from './roster.ts'
import PlayTools from './PlayTools.vue'
async function navigate(tabName: string, id: string) {
  switchTab(tabName)
  await nextTick()
  const el = document.getElementById(id)
  if (!el) return
  el.closest('.panel')?.dispatchEvent(new Event('reveal'))
  await nextTick()
  const toggle = el.querySelector<HTMLButtonElement>('button.summary')
  if (toggle?.getAttribute('aria-expanded') === 'false') toggle.click()
  await nextTick()
  el.scrollIntoView({ block: 'center' })
}
provide('navigate', navigate)

import OathStatus from './OathStatus.vue'
import { alignment } from './oaths.ts'
import { computed, provide, ref, watch, watchEffect, nextTick, onMounted, onBeforeUnmount } from 'vue'
import {
  PanelLeftOpen,
  PanelLeftClose,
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
  MonitorDown,
  WifiOff,
} from 'lucide-vue-next'
import {
  type Sheet,
  type Actor,
  level,
  nameOf,
  stat,
  signed,
  importSheet,
  characterInput,
} from './model.ts'
import { useLibrary } from './useLibrary.ts'
import { useOffline } from './useOffline.ts'
import UpdateNotice from './UpdateNotice.vue'
import Modal from './Modal.vue'
import Panel from './Panel.vue'
import Overview from './Overview.vue'
import Portrait from './Portrait.vue'
import Skills from './Skills.vue'
import Magic from './Magic.vue'
import Abilities from './Abilities.vue'
import Companions from './Companions.vue'
import { hitPoints, abilityMod } from './model.ts'
import { casting } from './progression.ts'
import { rankBudget } from './rules.ts'
import Advancement from './Advancement.vue'
import Inventory from './Inventory.vue'
import Rows from './Rows.vue'
import PdfExport from './PdfExport.vue'
import PrintSheet from './PrintSheet.vue'
import Effects from './Effects.vue'
import { running } from './effects.ts'
import { speed } from './model.ts'
import { Activity, SlidersHorizontal } from 'lucide-vue-next'
import OptionalRules from './OptionalRules.vue'
import { withRules } from './model.ts'
import { provideLayout } from './layout.ts'
// The library's last-open character is shared across tabs. A requested
// update should return this tab to its own character and sheet section.
const resumeKey = 'spheres-update'
let resume: { id: string; tab: string } | undefined
try {
  const saved = sessionStorage.getItem(resumeKey)
  if (saved) {
    sessionStorage.removeItem(resumeKey)
    resume = JSON.parse(saved)
  }
} catch {}
const { entries, current, status, error, change, download, persist } = useLibrary(resume?.id)
const {
  state: offlineState,
  ready,
  label: offlineLabel,
  offline,
  installed,
  prompt,
  install,
  retry,
  applyUpdate,
} = useOffline()
const sheet = computed(() => current.value?.data)
const a = computed(() => sheet.value && withRules(sheet.value.hero, sheet.value))
watchEffect(() => {
  if (a.value && sheet.value) syncRoster(a.value, sheet.value.companions)
})
const excess = computed(() =>
  a.value ? Math.max(0, -rankBudget(a.value, abilityMod(a.value, 'INT')).left) : 0,
)
const modal = ref('')
const tab = ref('Overview')
useSheetViewport()
provideLayout(a, tab)
provide('openStrain', () => jump('strain'))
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
  'Optional Rules': SlidersHorizontal,
}
if (resume && Object.hasOwn(tabs, resume.tab)) tab.value = resume.tab
const updating = ref(false)
const updateFailed = ref(false)
async function saveAndRefresh() {
  if (updating.value) return
  updating.value = true
  updateFailed.value = false
  try {
    if (await persist()) {
      await applyUpdate()
      // A player can keep editing while the new worker takes control.
      if (await persist()) {
        try {
          sessionStorage.setItem(resumeKey, JSON.stringify({ id: a.value?.id, tab: tab.value }))
        } catch {}
        window.location.reload()
        return
      }
    }
    // Reveal the library's save error, retry and backup controls.
    modal.value = ''
  } catch {
    updateFailed.value = true
  }
  updating.value = false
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
const maximum = (a: Actor, key: 'hp' | 'sp') =>
  key === 'hp' ? hitPoints(a).max : stat(a, 'Spell points')
const compact = window.matchMedia('(max-width: 1300px)')
const narrow = ref(compact.matches),
  hidden = ref(false),
  drawer = ref(false)
const sidebarOpen = computed(() => (narrow.value ? drawer.value : !hidden.value))
const launcher = ref<HTMLButtonElement>(),
  sidebar = ref<HTMLElement>()
function resizeNav() {
  narrow.value = compact.matches
  drawer.value = false
}
function setSidebar(open: boolean) {
  if (narrow.value) drawer.value = open
  else hidden.value = !open
  nextTick(() => {
    const current = open ? sidebar.value?.querySelector<HTMLElement>('[aria-current]') : launcher.value
    current?.focus({ preventScroll: true })
    if (open && drawer.value && sidebar.value && current) {
      const menu = sidebar.value
      const header = menu.querySelector<HTMLElement>('.hideSections')!
      const top = current.offsetTop - menu.scrollTop
      if (top < header.offsetHeight || top + current.offsetHeight > menu.clientHeight)
        menu.scrollTop = current.offsetTop - header.offsetHeight
    }
  })
}
function escapeNav(e: KeyboardEvent) {
  if (e.key === 'Escape' && drawer.value) setSidebar(false)
}
compact.addEventListener('change', resizeNav)
window.addEventListener('keydown', escapeNav)
onBeforeUnmount(() => {
  compact.removeEventListener('change', resizeNav)
  window.removeEventListener('keydown', escapeNav)
})
function switchTab(name: string) {
  modal.value = ''
  if (drawer.value) setSidebar(false)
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
  const destinations: Record<string, string> = { sp: 'Spheres', Speed: 'Overview', strain: 'Effects' }
  switchTab(destinations[id] ?? 'Combat')
  await nextTick()
  const target = document.getElementById(id.replaceAll(' ', '-'))
  if (!target) return
  target.closest('.panel')?.dispatchEvent(new Event('reveal'))
  await nextTick()
  target.tabIndex = -1
  target.focus({ preventScroll: true })
  const pinnedHeight =
    bar.value && getComputedStyle(bar.value).position === 'sticky' ? bar.value.offsetHeight : 0
  window.scrollBy(0, target.getBoundingClientRect().top - pinnedHeight - 12)
}
function view() {
  tab.value = 'Overview'
  drawer.value = false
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
  importError.value = ''
  try {
    const raw = JSON.parse(await file.text())
    if (raw?.version !== 1) {
      importError.value =
        'Invalid or unsupported character version. Choose a version 1 .char or JSON file.'
      return
    }
    const data = /\.char$/i.test(file.name) ? characterInput.parse(raw) : importSheet(raw)
    try {
      await manage('import', data)
    } catch {
      importError.value = 'Could not save the imported character. Check browser storage and try again.'
    }
  } catch {
    importError.value =
      'Invalid or incompatible character file. Choose a .char or JSON backup from this sheet.'
  }
}
// The printable character includes every skill, grant, item and companion.
// Build it for native print, PDF export and print media previews only.
const printMedia = window.matchMedia('print')
const printing = ref(printMedia.matches)
function beforePrint() {
  printing.value = true
}
function syncPrint() {
  printing.value = printMedia.matches
}
window.addEventListener('beforeprint', beforePrint)
window.addEventListener('afterprint', syncPrint)
printMedia.addEventListener('change', syncPrint)
onBeforeUnmount(() => {
  window.removeEventListener('beforeprint', beforePrint)
  window.removeEventListener('afterprint', syncPrint)
  printMedia.removeEventListener('change', syncPrint)
})
async function print() {
  modal.value = ''
  beforePrint()
  await nextTick()
  window.print()
}
watch(modal, () => {
  importError.value = ''
})
</script>
<template>
  <div class="screen" v-if="a && sheet" :class="{ docked: sidebarOpen && !narrow }">
    <button
      v-if="!sidebarOpen"
      ref="launcher"
      class="showSections"
      aria-label="Show sections"
      aria-controls="sheetNav"
      aria-expanded="false"
      @click="setSidebar(true)"
    >
      <PanelLeftOpen />
      <span>{{ tab }}</span>
    </button>
    <div v-if="drawer" class="navShade" @click="setSidebar(false)"></div>
    <aside
      v-show="sidebarOpen"
      id="sheetNav"
      ref="sidebar"
      :role="drawer ? 'dialog' : undefined"
      :aria-modal="drawer || undefined"
      aria-label="Sheet sections"
    >
      <button
        class="plain hideSections"
        aria-label="Hide sections"
        aria-expanded="true"
        @click="setSidebar(false)"
      >
        Sections
        <PanelLeftClose />
      </button>
      <nav aria-label="Sheet sections">
        <template v-for="(icon, key) in tabs" :key="key">
          <button
            :aria-label="key"
            :title="key === 'Skills' && excess ? `${excess} skill ranks over budget` : undefined"
            class="plain"
            :aria-current="tab === key ? 'page' : undefined"
            @click="switchTab(key)"
          >
            <component :is="icon" />
            {{ key }}
            <b v-if="key === 'Skills' && excess" class="overBudget">! {{ excess }} over</b>
          </button>
        </template>
      </nav>
    </aside>
    <div :inert="drawer">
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
      <div v-if="offline || offlineState === 'update'" class="offlineNotice" role="status">
        <template v-if="offline">
          <WifiOff />
          Offline ·
          {{ ready ? 'Wiki links need a connection.' : 'Keep this tab open until you reconnect.' }}
        </template>
        <UpdateNotice
          v-if="offlineState === 'update'"
          :busy="updating"
          :failed="updateFailed"
          @refresh="saveAndRefresh"
        />
      </div>
      <div v-if="error" class="alert" role="alert">
        {{ error }}
        <button @click="persist">Retry</button>
        <button @click="download('json')">Export JSON</button>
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
                  alignment(a),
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
            <div
              v-for="r in resources.slice(0, casting(a).enabled ? 2 : 1)"
              :class="['resource', r.key]"
            >
              <div class="meter">
                <button class="plain" @click="jump(r.key)">
                  <component :is="r.icon" />
                  {{ r.label }}
                </button>
                <div class="track">
                  <span
                    :style="{
                      width:
                        Math.min(100, Math.max(0, (a[r.key] / (maximum(a, r.key) || 1)) * 100)) + '%',
                    }"
                  ></span>
                </div>
              </div>
              <div class="step">
                <button :aria-label="'Decrease ' + r.label" @click="a[r.key]--">−</button>
                <button class="plain count" @click="jump(r.key)">
                  <b>{{ a[r.key] }}</b>
                  <span>/ {{ maximum(a, r.key) }}</span>
                  <sup v-if="r.key === 'hp' ? hitPoints(a).temporary : a.tempSp">
                    +{{ r.key === 'hp' ? hitPoints(a).temporary : a.tempSp }}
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
        </div>
      </div>
      <main class="wrapWidth" :key="a.id">
        <OathStatus
          v-if="['Overview', 'Combat', 'Skills', 'Effects'].includes(tab)"
          :a="a"
          :expanded="tab === 'Effects'"
        />
        <OptionalRules v-if="tab === 'Optional Rules'" :sheet="sheet" />
        <PlayTools v-if="tab === 'Combat'" :a="a" :cards="sheet.companions" />
        <Overview
          v-if="tab === 'Overview' || tab === 'Combat'"
          :combat="tab === 'Combat'"
          :a="a"
          @jump="jump"
        />
        <Effects :companions="sheet.companions" v-if="tab === 'Effects'" :a="a" />
        <Skills v-if="tab === 'Skills'" :a="a" />
        <Magic @roster="switchTab('Companions')" v-if="tab === 'Spheres'" :a="a" />
        <Abilities v-if="tab === 'Abilities'" :a="a" :cards="sheet.companions" />
        <Inventory v-if="tab === 'Inventory'" :a="a" />
        <Companions v-if="tab === 'Companions'" :a="a" :sheet="sheet" />
        <Advancement :cards="sheet.companions" v-if="tab === 'Advancement'" :a="a" />
        <Panel v-if="tab === 'Notes'" title="Notes" :icon="ScrollText">
          <p v-if="!a.notes.length">
            Keep session notes, goals and character background with this sheet.
          </p>
          <Rows :a="a" k="notes" label="note">
            <template #summary="{ i }">
              <small class="multiline">{{ a.notes[i].notes }}</small>
            </template>
          </Rows>
        </Panel>
      </main>
      <footer class="wrapWidth">
        Stored in this browser only.
        <button class="plain" @click="download()">Back up character</button>
        <div>
          <button class="plain offlineLink" @click="modal = 'Offline access'">
            <MonitorDown />
            {{ offlineLabel }}
          </button>
        </div>
      </footer>
      <Modal v-if="modal" :key="modal" :title="modal" @close="modal = ''">
        <template v-if="modal === 'Characters'">
          <p>
            Characters are saved in this browser. Import a .char or JSON file to open a separate copy
            without replacing existing characters.
          </p>
          <button class="plain offlineLink" @click="modal = 'Offline access'">
            <MonitorDown />
            {{ offlineLabel }} · {{ ready && !installed ? 'How to install' : 'Details' }}
          </button>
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
            <button
              aria-label="Duplicate character"
              title="Duplicate"
              @click="manage('duplicate', data)"
            >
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
              Import character
              <input hidden type="file" accept=".char,.json,application/json" @change="upload" />
            </label>
          </div>
          <p v-if="importError" role="alert" class="danger">{{ importError }}</p>
        </template>
        <template v-if="modal === 'Offline access'">
          <strong role="status">{{ offlineLabel }}</strong>
          <p v-if="ready">
            Reopen this sheet in the same browser or installed app to play, edit and export without a
            connection. Wiki links need internet access.
          </p>
          <p v-else-if="offlineState === 'preparing'">
            Stay online and keep this tab open while the sheet downloads.
          </p>
          <template v-else-if="offlineState === 'failed'">
            <p>Check your connection and available storage, then try downloading the sheet again.</p>
            <button @click="retry">Retry offline setup</button>
          </template>
          <p v-else>
            Offline reopening requires a supported browser with site storage enabled. Open the secure
            HTTPS site in a regular browsing window.
          </p>
          <UpdateNotice
            v-if="offlineState === 'update'"
            :busy="updating"
            :failed="updateFailed"
            @refresh="saveAndRefresh"
          />
          <template v-if="ready && !installed">
            <h3>Install on this device</h3>
            <p>
              Installation is optional. Back up your character first. Some devices keep a separate
              library for the app. Open it once online and import your character file if needed.
            </p>
            <button v-if="prompt" class="primary" @click="install">
              <MonitorDown />
              Install app
            </button>
            <p v-else>
              Look for
              <b>Install app</b>
              or
              <b>Add to Home Screen</b>
              in your browser menu. On iPhone or iPad, choose
              <b>Add to Home Screen</b>
              in Safari’s Share menu.
            </p>
          </template>
          <p>Clearing site data can remove your characters and offline files.</p>
          <button @click="download()">
            <FileJson />
            Back up character
          </button>
        </template>
        <template v-if="modal === 'Export Character'">
          <PdfExport :sheet="sheet" />
          <h3>Backups and browser printing</h3>
          <p>
            Use .char or JSON to reopen {{ nameOf(sheet.hero) }} with Characters → Import character.
            Backups include all companions, portraits and notes. Browser printing uses the full detail
            view.
          </p>
          <div class="line wrap">
            <button @click="download()">
              <Download />
              Download .char
            </button>
            <button @click="download('json')">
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
  </div>
  <p v-else>Opening character sheet…</p>
  <PrintSheet v-if="sheet && printing" :sheet="sheet" />
</template>
