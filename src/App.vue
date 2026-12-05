<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  Activity, BarChart3, CalendarDays, Clock3, FlaskConical, Flame, Gauge,
  History, LayoutDashboard, Pencil, Play, Plus, Square, Thermometer, Timer, Trash2, X, Zap,
} from '@lucide/vue'
import {
  chronological, demoJournal, devices, emptyJournal, heaterPower, hour, intervals, pumpLabels, stats,
  type Device, type Event, type Experiment, type Journal, type Reading,
} from './model'

const storageKey = 'boiler-stats.v1'
const makeId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),
  byte => byte.toString(16).padStart(2, '0')).join('')
const storageError = ref('')
function load(): Journal {
  try {
    const saved = localStorage.getItem(storageKey)
    return saved ? JSON.parse(saved) as Journal : emptyJournal()
  } catch {
    storageError.value = 'Не удалось прочитать локальный журнал.'
    return emptyJournal()
  }
}
const journal = ref(load())
const sample = demoJournal()
const demo = ref(false)
const data = computed(() => demo.value ? sample : journal.value)
const now = ref(Date.now())
let timer: ReturnType<typeof setInterval>
onMounted(() => { timer = setInterval(() => { now.value = Date.now() }, 1000) })
onUnmounted(() => clearInterval(timer))

watch(journal, value => {
  try {
    localStorage.setItem(storageKey, JSON.stringify(value))
    storageError.value = ''
  } catch {
    storageError.value = 'Не удалось сохранить изменения в браузере.'
  }
}, { deep: true })

const deviceList = ['gas', 'electric'] as const
const icons = { gas: Flame, electric: Zap }
const tabs = [
  { id: 'overview', name: 'Обзор', icon: LayoutDashboard },
  { id: 'history', name: 'История', icon: History },
  { id: 'experiments', name: 'Эксперименты', icon: FlaskConical },
  { id: 'meter', name: 'Газовый счётчик', icon: Gauge },
] as const
type Tab = typeof tabs[number]['id']
const tab = ref<Tab>('overview')
const selected = ref<Device>('electric')
const historyDevice = ref<Device | 'all'>('all')
const days = ref(7)
const chartMode = ref<'duration' | 'starts'>('duration')
const highlightedDay = ref<number | null>(null)
const message = ref('')
const modal = ref<HTMLDialogElement>()
const modalType = ref<'event' | 'experiment' | 'reading' | 'delete'>('event')
const error = ref('')
const eventForm = ref({ id: '', device: 'gas' as Device, on: true, at: '', experiment: '', note: '', forced: false })
const experimentForm = ref({ id: '', device: 'gas' as Device, name: '', temperature: '' as string | number, pump: 'unknown', note: '' })
const readingForm = ref({ id: '', at: '', value: '' as string | number })
const deleteItem = ref({ type: 'event' as 'event' | 'reading', id: '' })

const num = (value: number, precision = 2) =>
  new Intl.NumberFormat('ru-RU', { maximumFractionDigits: precision }).format(value)
const datetime = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const dayFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' })
const demoDate = Date.parse('2026-12-05T10:39:00+04:00')
const fmtDate = (at: number) => demo.value
  ? new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Samara' }).format(at)
  : datetime.format(at)
function duration(ms: number, seconds = false) {
  const total = Math.floor(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor(total / 60) % 60
  const s = total % 60
  return [h ? h + ' ч' : '', m || h ? m + ' мин' : '', seconds || (!h && (!m || s)) ? s + ' с' : ''].filter(Boolean).join(' ')
}
function localInput(at: number) {
  const date = new Date(at)
  return new Date(at - date.getTimezoneOffset() * 60000).toISOString().slice(0, 19)
}
const latest = (device: Device) => chronological(data.value.events.filter(event => event.device === device)).at(-1)
const experimentName = (id: string) => data.value.experiments.find(item => item.id === id)?.name ?? 'Без эксперимента'
const liveExperiment = (device: Device) => data.value.experiments.find(item => item.id === data.value.active[device])
const expFor = (device: Device) => data.value.experiments.filter(item => item.device === device)
const history = computed(() => chronological(data.value.events.filter(event =>
  historyDevice.value === 'all' || event.device === historyDevice.value)).reverse())
const readings = computed(() => chronological(data.value.readings))
const gasTotal = computed(() => readings.value.length < 2 ? null : readings.value.at(-1)!.value - readings.value[0]!.value)
const intervalByEvent = computed(() => new Map(deviceList.flatMap(device =>
  intervals(data.value.events, device).map(interval => [interval.end.id, interval] as const))))

const dates = computed(() => {
  const reference = new Date(demo.value ? demoDate + 4 * hour : now.value)
  if (demo.value) reference.setUTCHours(0, 0, 0, 0)
  else reference.setHours(0, 0, 0, 0)
  return Array.from({ length: days.value + 1 }, (_, index) => {
    const date = new Date(reference)
    if (demo.value) date.setUTCDate(date.getUTCDate() + index - days.value + 1)
    else date.setDate(date.getDate() + index - days.value + 1)
    return date.getTime() - (demo.value ? 4 * hour : 0)
  })
})
const period = computed(() => intervals(data.value.events, selected.value).filter(item =>
  item.end.at >= dates.value[0]! && item.end.at < dates.value.at(-1)!))
const summary = computed(() => stats(period.value))
const chart = computed(() => dates.value.slice(0, -1).map((date, index) => {
  const end = dates.value[index + 1]!
  const items = period.value.filter(item => item.end.at >= date && item.end.at < end)
  const heat = items.reduce((total, item) => total + (item.start.on ? item.ms : 0), 0)
  const idle = items.reduce((total, item) => total + (!item.start.on ? item.ms : 0), 0)
  const label = demo.value ? new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', timeZone: 'Europe/Samara' }).format(date)
    : dayFormat.format(date)
  const starts = data.value.events.filter(event => event.device === selected.value
    && event.on && event.at >= date && event.at < end).length
  return { date, label, heat, idle, starts }
}))
const chartMax = computed(() => {
  if (chartMode.value === 'starts') return Math.max(2, ...chart.value.map(day => day.starts))
  const maxMinutes = Math.max(...chart.value.map(day => (day.heat + day.idle) / 60000))
  if (!maxMinutes) return 60
  const step = 10 ** Math.floor(Math.log10(maxMinutes))
  return Math.ceil(maxMinutes / (step / 2)) * (step / 2)
})
const hasChartData = computed(() => chartMode.value === 'duration'
  ? period.value.length > 0
  : chart.value.some(day => day.starts > 0))
const detail = computed(() => chart.value.find(day => day.date === highlightedDay.value))
const chartLabel = (day: typeof chart.value[number]) => chartMode.value === 'duration'
  ? day.label + ' · нагрев ' + duration(day.heat) + ' · простой ' + duration(day.idle)
  : day.label + ' · включений ' + day.starts
watch([days, selected, demo, chartMode], () => { highlightedDay.value = null })
const energy = (ms: number) => num(ms / hour * heaterPower, 4)
const comparison = (experiment: Experiment) => stats(intervals(data.value.events, experiment.device)
  .filter(item => item.start.experiment === experiment.id))
const lastLabel = (device: Device) => {
  const event = latest(device)
  if (!event) return 'Нет событий'
  return event.on ? 'Включён' : 'Выключен'
}

function go(next: Tab) {
  tab.value = next
  message.value = ''
  window.scrollTo(0, 0)
}
function toggleDemo() {
  demo.value = !demo.value
  selected.value = 'electric'
  historyDevice.value = 'all'
  days.value = 7
  go('overview')
}
function quickEvent(device: Device, on: boolean) {
  if (demo.value || latest(device)?.on === on) return
  const at = Math.floor(Date.now() / 1000) * 1000
  if ((latest(device)?.at ?? 0) >= at) {
    message.value = 'Уточните время последней записи в истории.'
    return
  }
  journal.value.events.push({ id: makeId(), device, on, at,
    experiment: journal.value.active[device], forced: false, note: '' })
  now.value = at
  message.value = devices[device] + (on ? ' — включение записано' : ' — выключение записано')
}
function open(type: typeof modalType.value) {
  modalType.value = type
  error.value = ''
  modal.value?.showModal()
}
function editEvent(event?: Event) {
  const device = event?.device ?? (historyDevice.value === 'all' ? selected.value : historyDevice.value)
  eventForm.value = event ? { ...event, at: localInput(event.at) } : {
    id: '', device, on: true, at: localInput(Date.now()), experiment: journal.value.active[device], note: '', forced: false,
  }
  open('event')
}
function editExperiment(item?: Experiment) {
  experimentForm.value = item ? { ...item, temperature: item.temperature ?? '' } : {
    id: '', device: selected.value, name: '', temperature: '', pump: 'unknown', note: '',
  }
  open('experiment')
}
function editReading(reading?: Reading) {
  readingForm.value = reading ? { ...reading, at: localInput(reading.at) } :
    { id: '', at: localInput(Date.now()), value: '' }
  open('reading')
}
function parseTime(value: string) {
  const at = new Date(value).getTime()
  if (!Number.isFinite(at) || at > Date.now()) {
    error.value = 'Укажите дату и время в прошлом или сейчас.'
    return null
  }
  return at
}
function replace<T extends { id: string }>(items: T[], item: T) {
  const index = items.findIndex(existing => existing.id === item.id)
  if (index < 0) items.push(item)
  else items.splice(index, 1, item)
}
function saveEvent() {
  const form = eventForm.value
  const at = parseTime(form.at)
  if (at === null) return
  if (journal.value.events.some(item => item.id !== form.id && item.device === form.device && item.at === at)) {
    error.value = 'У этого устройства уже есть событие с таким временем.'
    return
  }
  replace(journal.value.events, { ...form, at, id: form.id || makeId() })
  modal.value?.close()
}
function saveExperiment() {
  const form = experimentForm.value
  if (!form.name.trim()) {
    error.value = 'Введите название эксперимента.'
    return
  }
  const id = form.id || makeId()
  replace(journal.value.experiments, { ...form, id, name: form.name.trim(), temperature: form.temperature === '' ? null : Number(form.temperature) })
  if (!form.id) journal.value.active[form.device] = id
  modal.value?.close()
}
function saveReading() {
  const form = readingForm.value
  const at = parseTime(form.at)
  if (at === null) return
  const value = Number(form.value)
  if (form.value === '' || !Number.isFinite(value) || value < 0) {
    error.value = 'Введите показание счётчика в м³.'
    return
  }
  const others = chronological(journal.value.readings.filter(item => item.id !== form.id))
  if (others.some(item => item.at === at || (item.at < at ? item.value > value : item.value < value))) {
    error.value = 'Время должно быть уникальным. Показания должны идти по возрастанию.'
    return
  }
  replace(journal.value.readings, { id: form.id || makeId(), at, value })
  modal.value?.close()
}
function confirmDelete(type: typeof deleteItem.value.type, id: string) {
  deleteItem.value = { type, id }
  open('delete')
}
function remove() {
  const { type, id } = deleteItem.value
  if (type === 'event') journal.value.events = journal.value.events.filter(item => item.id !== id)
  else journal.value.readings = journal.value.readings.filter(item => item.id !== id)
  modal.value?.close()
}
</script>

<template>
  <div class="shell">
    <aside class="sidebar">
      <button class="brand" @click="go('overview')">
        <span class="logo"><Flame :size="23" /></span>
        <span>Boiler Stats<small>ЖУРНАЛ КОТЕЛЬНОЙ</small></span>
      </button>
      <nav aria-label="Разделы">
        <button v-for="item in tabs" :key="item.id" :class="{ current: tab === item.id }"
          :aria-current="tab === item.id ? 'page' : undefined" @click="go(item.id)">
          <component :is="item.icon" :size="19" /> <span>{{ item.name }}</span>
        </button>
      </nav>
      <div class="sidebar-foot"><span></span> Данные в этом браузере</div>
    </aside>

    <main>
      <header class="top">
        <div class="heading">
          <h1>{{ tabs.find(item => item.id === tab)?.name }}</h1>
          <p v-if="tab === 'overview'">Ручной учёт работы котла и бойлера</p>
          <p v-else-if="tab === 'history'">Включения, выключения и записанные интервалы</p>
          <p v-else-if="tab === 'experiments'">Настройки устройств и сравнение циклов</p>
          <p v-else>Показания и разница между замерами</p>
        </div>
        <button class="btn secondary demo" :class="{ enabled: demo }" @click="toggleDemo">
          <FlaskConical :size="17" /> {{ demo ? 'Выйти из демо' : 'Демо-данные' }}
        </button>
      </header>

      <p v-if="storageError" class="notice error" role="alert">{{ storageError }}</p>
      <p v-if="demo" class="notice"><FlaskConical :size="18" /> Демо · замеры из чата за 4–5 декабря 2026 года</p>

      <template v-if="tab === 'overview'">
        <section class="device-grid" aria-label="Устройства">
          <article v-for="device in deviceList" :key="device" class="card device-card" :class="device">
            <div class="device-head">
              <span class="device-icon"><component :is="icons[device]" :size="23" /></span>
              <div><h2>{{ devices[device] }}</h2><p>{{ device === 'gas' ? 'Горелка' : 'ТЭН · 2 кВт' }}</p></div>
              <span class="status" :class="{ running: latest(device)?.on }"><i></i>{{ lastLabel(device) }}</span>
            </div>
            <div class="device-clock">
              <div v-if="latest(device) && !demo"><b>{{ duration(Math.max(0, now - latest(device)!.at), true) }}</b><p>С последней отметки</p></div>
              <div v-else><b>—</b><p>{{ demo ? 'Архив наблюдений' : 'Ожидает первой отметки' }}</p></div>
              <span v-if="liveExperiment(device)" class="tag">{{ liveExperiment(device)!.name }}</span>
            </div>
            <div class="device-actions" v-if="!demo">
              <button class="btn record" :disabled="latest(device)?.on === true" @click="quickEvent(device, true)"><Play :size="17" /> Включился</button>
              <button class="btn secondary" :disabled="latest(device)?.on === false" @click="quickEvent(device, false)"><Square :size="16" /> Выключился</button>
            </div>
          </article>
        </section>
        <p v-if="message" class="feedback" role="status">{{ message }}</p>

        <section class="analytics" aria-labelledby="analytics-title">
          <div class="section-head">
            <div><h2 id="analytics-title">Статистика циклов</h2><p>По завершённым интервалам за выбранный период</p></div>
            <div class="segmented" aria-label="Устройство">
              <button v-for="device in deviceList" :key="device" :aria-pressed="selected === device"
                :class="{ selected: selected === device }" @click="selected = device"><component :is="icons[device]" :size="15" /> {{ device === 'gas' ? 'Котёл' : 'Бойлер' }}</button>
            </div>
          </div>
          <div class="metrics">
            <div class="card metric"><span><Timer :size="17" /> Средний нагрев</span><strong>{{ summary.avgHeat === null ? '—' : duration(summary.avgHeat) }}</strong><small>Интервалов · {{ summary.heatingCount }}</small></div>
            <div class="card metric"><span><Clock3 :size="17" /> Средний простой</span><strong>{{ summary.avgIdle === null ? '—' : duration(summary.avgIdle) }}</strong><small>Интервалов · {{ summary.idleCount }}</small></div>
            <div class="card metric"><span><Activity :size="17" /> Циклов в час</span><strong>{{ summary.perHour === null ? '—' : num(summary.perHour, 1) }}</strong><small>Полных циклов · {{ summary.completed }}</small></div>
            <div class="card metric"><span><component :is="selected === 'electric' ? Zap : Gauge" :size="17" /> {{ selected === 'electric' ? 'Энергия ТЭНа' : 'Газ по счётчику' }}</span>
              <strong>{{ selected === 'electric' ? (summary.heatingCount ? energy(summary.heat) + ' кВт⋅ч' : '—') : (gasTotal === null ? '—' : num(gasTotal, 3) + ' м³') }}</strong>
              <small>{{ selected === 'electric' ? 'Расчёт · 2 кВт × время' : 'Между первым и последним замерами' }}</small>
            </div>
          </div>

          <article class="card chart-card">
            <div class="chart-head">
              <div><h3><BarChart3 :size="20" /> {{ chartMode === 'duration' ? 'Нагрев и простой' : 'Включения по дням' }}</h3>
                <p>{{ chartMode === 'duration' ? 'По дате окончания интервала' : 'По времени отметки' }}</p>
              </div>
              <div class="segmented range" aria-label="Период">
                <button v-for="day in [7, 14, 30]" :key="day" :aria-pressed="days === day" :class="{ selected: days === day }" @click="days = day">{{ day }} дн.</button>
              </div>
            </div>
            <div class="chart-options">
              <div class="segmented" aria-label="График">
                <button :aria-pressed="chartMode === 'duration'" :class="{ selected: chartMode === 'duration' }" @click="chartMode = 'duration'">Длительность</button>
                <button :aria-pressed="chartMode === 'starts'" :class="{ selected: chartMode === 'starts' }" @click="chartMode = 'starts'">Включения</button>
              </div>
              <div v-if="chartMode === 'duration'" class="legend"><span><i class="heat"></i> Нагрев</span><span><i class="idle"></i> Простой</span></div>
            </div>
            <div class="plot">
              <div class="y-axis" aria-hidden="true"><span>{{ num(chartMax, 1) }}{{ chartMode === 'duration' ? ' мин' : '' }}</span><span>{{ num(chartMax / 2, 1) }}</span><span>0</span></div>
              <div class="plot-inner">
                <div v-if="!hasChartData" class="chart-empty">{{ chartMode === 'duration' ? 'Пока нет завершённых интервалов' : 'Пока нет отметок о включении' }}</div>
                <div class="bars" :style="{ '--columns': days }">
                  <div v-for="(day, index) in chart" :key="day.date" class="column">
                    <button v-if="chartMode === 'duration' ? day.heat || day.idle : day.starts" class="stack"
                      :aria-label="chartLabel(day)" :title="chartLabel(day)" :aria-pressed="highlightedDay === day.date"
                      @click="highlightedDay = highlightedDay === day.date ? null : day.date">
                      <template v-if="chartMode === 'duration'">
                        <span v-if="day.idle" class="idle" :style="{ height: (day.idle / 60000 / chartMax * 100) + '%' }"></span>
                        <span v-if="day.heat" class="heat" :style="{ height: (day.heat / 60000 / chartMax * 100) + '%' }"></span>
                      </template>
                      <span v-else class="heat" :style="{ height: (day.starts / chartMax * 100) + '%' }"></span>
                    </button>
                    <span v-if="days === 7 || index % (days === 14 ? 3 : 7) === 0" class="x-label">{{ day.label }}</span>
                  </div>
                </div>
              </div>
            </div>
            <p v-if="detail" class="chart-detail" role="status">{{ chartLabel(detail) }}</p>
          </article>
        </section>
      </template>

      <section v-else-if="tab === 'history'" class="card panel">
        <div class="panel-head">
          <label>Устройство
            <select v-model="historyDevice">
              <option value="all">Все устройства</option>
              <option v-for="device in deviceList" :key="device" :value="device">{{ devices[device] }}</option>
            </select>
          </label>
          <button v-if="!demo" class="btn primary" @click="editEvent()"><Plus :size="18" /> Добавить событие</button>
        </div>
        <div v-if="!history.length" class="empty"><History :size="28" /><h2>История пуста</h2><p>Запишите событие сейчас или добавьте его задним числом.</p></div>
        <ul v-else class="rows">
          <li v-for="event in history" :key="event.id">
            <span class="device-icon" :class="event.device"><component :is="icons[event.device]" :size="20" /></span>
            <div class="row-main">
              <strong>{{ event.on ? 'Включение' : 'Выключение' }} <small> · {{ devices[event.device] }}</small></strong>
              <p>{{ fmtDate(event.at) }} · {{ experimentName(event.experiment) }}</p>
              <p v-if="event.forced || event.note">{{ event.forced ? 'Ручное срабатывание' : '' }}{{ event.forced && event.note ? ' · ' : '' }}{{ event.note }}</p>
            </div>
            <span v-if="intervalByEvent.has(event.id)" class="tag interval">{{ event.on ? 'Простой' : 'Нагрев' }} · {{ duration(intervalByEvent.get(event.id)!.ms) }}</span>
            <div v-if="!demo" class="row-actions">
              <button class="icon-btn" aria-label="Редактировать событие" @click="editEvent(event)"><Pencil :size="17" /></button>
              <button class="icon-btn" aria-label="Удалить событие" @click="confirmDelete('event', event.id)"><Trash2 :size="17" /></button>
            </div>
          </li>
        </ul>
      </section>

      <section v-else-if="tab === 'experiments'">
        <div v-if="!demo" class="card panel experiments-toolbar">
          <p>Новые отметки с обзора относятся к выбранному эксперименту устройства.</p>
          <button class="btn primary" @click="editExperiment()"><Plus :size="18" /> Новый эксперимент</button>
          <label v-for="device in deviceList" :key="device">{{ devices[device] }}
            <select v-model="journal.active[device]">
              <option value="">Без эксперимента</option>
              <option v-for="item in expFor(device)" :key="item.id" :value="item.id">{{ item.name }}</option>
            </select>
          </label>
        </div>
        <div v-if="!data.experiments.length" class="card empty"><FlaskConical :size="28" /><h2>Экспериментов пока нет</h2><p>Укажите температуру и скорость насоса, чтобы сравнить настройки.</p></div>
        <div v-else class="experiment-grid">
          <article v-for="item in data.experiments" :key="item.id" class="card experiment-card">
            <div class="exp-title">
              <span class="device-icon" :class="item.device"><component :is="icons[item.device]" :size="20" /></span>
              <div><h2>{{ item.name }}</h2><p>{{ devices[item.device] }}</p></div>
              <button v-if="!demo" class="icon-btn" aria-label="Редактировать эксперимент" @click="editExperiment(item)"><Pencil :size="17" /></button>
            </div>
            <div class="conditions">
              <span class="tag"><Thermometer :size="15" /> {{ item.temperature === null ? 'Температура не указана' : num(item.temperature) + ' °C' }}</span>
              <span class="tag">Насос · {{ pumpLabels[item.pump] }}</span>
            </div>
            <dl class="comparison">
              <div><dt>Средний нагрев</dt><dd>{{ comparison(item).avgHeat === null ? '—' : duration(comparison(item).avgHeat!) }}</dd></div>
              <div><dt>Средний простой</dt><dd>{{ comparison(item).avgIdle === null ? '—' : duration(comparison(item).avgIdle!) }}</dd></div>
              <div><dt>Полных циклов</dt><dd>{{ comparison(item).completed }}</dd></div>
              <div><dt>Циклов в час</dt><dd>{{ comparison(item).perHour === null ? '—' : num(comparison(item).perHour!, 1) }}</dd></div>
              <div v-if="item.device === 'electric'"><dt>Энергия ТЭНа · расчёт</dt><dd>{{ comparison(item).heatingCount ? energy(comparison(item).heat) + ' кВт⋅ч' : '—' }}</dd></div>
            </dl>
            <p v-if="item.note" class="notes">{{ item.note }}</p>
          </article>
        </div>
      </section>

      <section v-else class="card panel">
        <div class="panel-head meter-head">
          <div><p>Расход между первым и последним замерами</p><h2>{{ gasTotal === null ? '—' : num(gasTotal, 3) + ' м³' }}</h2></div>
          <button v-if="!demo" class="btn primary" @click="editReading()"><Plus :size="18" /> Добавить показание</button>
        </div>
        <div v-if="!readings.length" class="empty"><Gauge :size="28" /><h2>Показаний пока нет</h2><p>Для расчёта расхода нужны два показания счётчика.</p></div>
        <ul v-else class="rows">
          <li v-for="(reading, index) in readings" :key="reading.id">
            <span class="device-icon gas"><Gauge :size="20" /></span>
            <div class="row-main"><strong>{{ num(reading.value, 3) }} м³</strong><p>{{ fmtDate(reading.at) }}</p></div>
            <span v-if="index" class="tag interval"><Activity :size="14" /> {{ num(reading.value - readings[index - 1]!.value, 3) }} м³</span>
            <div v-if="!demo" class="row-actions">
              <button class="icon-btn" aria-label="Редактировать показание" @click="editReading(reading)"><Pencil :size="17" /></button>
              <button class="icon-btn" aria-label="Удалить показание" @click="confirmDelete('reading', reading.id)"><Trash2 :size="17" /></button>
            </div>
          </li>
        </ul>
      </section>
      <footer class="footer"><CalendarDays :size="15" /> {{ demo ? 'Демонстрационный журнал' : 'Ручные отметки времени' }}</footer>
    </main>
  </div>

  <dialog ref="modal" aria-labelledby="modal-heading">
    <div class="dialog-head">
      <h2 id="modal-heading">{{ modalType === 'event' ? (eventForm.id ? 'Редактировать событие' : 'Добавить событие')
        : modalType === 'experiment' ? (experimentForm.id ? 'Редактировать эксперимент' : 'Новый эксперимент')
        : modalType === 'reading' ? (readingForm.id ? 'Редактировать показание' : 'Добавить показание') : 'Удалить запись?' }}</h2>
      <button type="button" class="icon-btn" aria-label="Закрыть" @click="modal?.close()"><X :size="20" /></button>
    </div>

    <form v-if="modalType === 'event'" @submit.prevent="saveEvent">
      <div class="form-grid">
        <label>Устройство
          <select v-model="eventForm.device" @change="eventForm.experiment = journal.active[eventForm.device]">
            <option v-for="device in deviceList" :key="device" :value="device">{{ devices[device] }}</option>
          </select>
        </label>
        <label>Событие
          <select v-model="eventForm.on"><option :value="true">Включение</option><option :value="false">Выключение</option></select>
        </label>
      </div>
      <label>Дата и время <input v-model="eventForm.at" type="datetime-local" step="1" required></label>
      <label>Эксперимент
        <select v-model="eventForm.experiment">
          <option value="">Без эксперимента</option>
          <option v-for="item in expFor(eventForm.device)" :key="item.id" :value="item.id">{{ item.name }}</option>
        </select>
      </label>
      <label class="checkbox"><input v-model="eventForm.forced" type="checkbox"> Ручное срабатывание</label>
      <label>Заметка <textarea v-model="eventForm.note" rows="2"></textarea></label>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <div class="dialog-actions"><button type="button" class="btn secondary" @click="modal?.close()">Отмена</button><button class="btn primary">Сохранить</button></div>
    </form>

    <form v-else-if="modalType === 'experiment'" @submit.prevent="saveExperiment">
      <label>Название <input v-model="experimentForm.name" maxlength="70" required></label>
      <label>Устройство
        <select v-model="experimentForm.device" :disabled="!!experimentForm.id">
          <option v-for="device in deviceList" :key="device" :value="device">{{ devices[device] }}</option>
        </select>
      </label>
      <div class="form-grid">
        <label>Температура, °C <input v-model="experimentForm.temperature" type="number" step="0.1"></label>
        <label>Скорость насоса
          <select v-model="experimentForm.pump"><option v-for="(label, value) in pumpLabels" :key="value" :value="value">{{ label }}</option></select>
        </label>
      </div>
      <label>Заметка <textarea v-model="experimentForm.note" rows="2"></textarea></label>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <div class="dialog-actions"><button type="button" class="btn secondary" @click="modal?.close()">Отмена</button><button class="btn primary">Сохранить</button></div>
    </form>

    <form v-else-if="modalType === 'reading'" @submit.prevent="saveReading">
      <label>Показание, м³ <input v-model="readingForm.value" type="number" inputmode="decimal" min="0" step="0.001" required></label>
      <label>Дата и время <input v-model="readingForm.at" type="datetime-local" step="1" required></label>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <div class="dialog-actions"><button type="button" class="btn secondary" @click="modal?.close()">Отмена</button><button class="btn primary">Сохранить</button></div>
    </form>

    <div v-else>
      <p>После удаления статистика пересчитается.</p>
      <div class="dialog-actions"><button class="btn secondary" @click="modal?.close()">Отмена</button><button class="btn danger" @click="remove">Удалить</button></div>
    </div>
  </dialog>
</template>
