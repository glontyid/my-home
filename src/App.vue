<template>
    <div class="shell">
        <aside class="sidebar">
            <button class="brand" @click="navigate('overview')">
                <span class="logo"><Flame :size="23" /></span>
                <span>Мой дом<small>ЖУРНАЛ ДОМА</small></span>
            </button>
            <nav aria-label="Разделы" :style="{ '--tab-count': tabs.length }">
                <button
                    v-for="item in tabs"
                    :key="item.id"
                    :class="{ current: state.tab === item.id }"
                    :aria-current="state.tab === item.id ? 'page' : undefined"
                    @click="navigate(item.id)"
                >
                    <component :is="item.icon" :size="19" /> <span>{{ item.name }}</span>
                </button>
            </nav>
            <div class="sidebar-foot"><span></span> {{ cloud.enabled ? 'Общий журнал' : 'Данные в этом браузере' }}</div>
        </aside>

        <main>
            <header class="top">
                <div class="heading">
                    <h1>{{ currentTab?.name }}</h1>
                    <p v-if="state.tab === 'overview'">Работа устройств и расход по счётчикам</p>
                    <p v-else-if="state.tab === 'cycles'">Нагрев и простои котла и бойлера</p>
                    <p v-else-if="state.tab === 'history'">Включения, выключения и записанные интервалы</p>
                    <p v-else-if="state.tab === 'experiments'">Настройки устройств и сравнение циклов</p>
                    <p v-else-if="state.tab === 'meter'">Расход по месяцам и журнал показаний</p>
                    <p v-else>Начисления за газ, электричество и квартплату</p>
                </div>
                <div class="top-actions">
                    <button class="btn secondary demo" :class="{ enabled: demo }" @click="toggleDemo">
                        <FlaskConical :size="17" /> {{ demo ? 'Выйти из демо' : 'Демо-данные' }}
                    </button>
                    <form v-if="cloud.enabled" method="post" action="/logout">
                        <button class="btn secondary" type="submit">Выйти</button>
                    </form>
                </div>
            </header>

            <p v-if="storageError" class="notice error" role="alert">{{ storageError }}</p>
            <p v-if="demo" class="notice"><FlaskConical :size="18" /> Демо · замеры из чата за 4–5 декабря 2026 года</p>

            <JournalStorage
                v-if="!demo"
                :message="importError || cloud.message.value"
                :hasData="hasData && (!cloud.enabled || cloud.journal.value !== null)"
                :canImport="!hasData && (!cloud.enabled || cloud.status.value === 'ready')"
                :canRetry="cloud.enabled && cloud.status.value === 'write-error'"
                :canReload="cloud.enabled && (cloud.status.value === 'read-error' || cloud.status.value === 'conflict')"
                @download="downloadJournal"
                @import="readJournalFile"
                @retry="cloud.save"
                @reload="reloadCloudJournal"
            />

            <p v-if="cloud.enabled && cloud.status.value === 'expired'" class="notice">
                <a href="/login">Войти снова</a>
            </p>

            <template v-if="demo || !cloud.enabled || cloud.journal.value !== null">
                <Overview
                    v-if="state.tab === 'overview'"
                    :data="data"
                    :demo="demo"
                    :now="now"
                    :currentMonth="currentMonth"
                    :message="state.message"
                    :imports="billImports.items.value"
                    :billsLoading="billImports.loading.value"
                    :billsError="billImports.error.value"
                    @openBills="openBills"
                    @record="record"
                    @finishMeasurement="finish"
                    @startMeasurement="openMeasurement"
                />
                <CycleSection
                    v-else-if="state.tab === 'cycles'"
                    :data="data"
                    :demo="demo"
                    :now="now"
                    :device="state.selectedDevice"
                    :days="state.days"
                    :gasMonth="currentMonth.gas.usage"
                    @selectDevice="state.selectedDevice = $event"
                    @selectDays="state.days = $event"
                />
                <EventHistory
                    v-else-if="state.tab === 'history'"
                    v-model="state.historyDevice"
                    :data="data"
                    :demo="demo"
                    @edit="(event) => (state.dialog = { type: 'event', event })"
                    @remove="(id) => (state.dialog = { type: 'deleteEvent', id })"
                />
                <ExperimentList
                    v-else-if="state.tab === 'experiments'"
                    :data="data"
                    :demo="demo"
                    @edit="(experiment) => (state.dialog = { type: 'experiment', experiment })"
                    @activate="setActiveExperiment"
                />
                <MeterSection
                    v-else-if="state.tab === 'meter'"
                    v-model="state.selectedMeter"
                    :readings="readingsByMeter"
                    :monthlyUsage="monthlyUsage"
                    :demo="demo"
                    @edit="(meter, reading) => (state.dialog = { type: 'reading', meter, reading })"
                    @remove="(meter, id) => (state.dialog = { type: 'deleteReading', meter, id })"
                />
                <BillsPage
                    v-else-if="state.tab === 'bills'"
                    v-model="state.billService"
                    :mail="billImports"
                    :bills="data.bills"
                    :demo="demo"
                    :cloud="cloud.enabled"
                    @edit="(bill, service) => (state.dialog = { type: 'bill', bill, service })"
                    @import="(input) => (state.dialog = { type: 'bill', input })"
                    @review="(draft, bill) => (state.dialog = { type: 'bill', draft, bill })"
                    @remove="(id) => (state.dialog = { type: 'deleteBill', id })"
                    @setPaid="setBillPaid"
                />
            </template>
            <footer class="footer"><CalendarDays :size="15" /> {{ demo ? 'Демонстрационный журнал' : 'Ручные отметки времени' }}</footer>
        </main>
    </div>

    <EventDialog
        v-if="state.dialog?.type === 'event'"
        :event="state.dialog.event"
        :device="state.historyDevice === 'all' ? state.selectedDevice : state.historyDevice"
        :active="data.active"
        :experiments="data.experiments"
        :save="saveEvent"
        @close="state.dialog = null"
    />
    <ExperimentDialog
        v-else-if="state.dialog?.type === 'experiment'"
        :experiment="state.dialog.experiment"
        :device="state.selectedDevice"
        @save="saveExperiment"
        @close="state.dialog = null"
    />
    <ReadingDialog
        v-else-if="state.dialog?.type === 'reading'"
        :meter="state.dialog.meter"
        :reading="state.dialog.reading"
        :save="saveReading"
        @close="state.dialog = null"
    />
    <BillDialog
        v-else-if="state.dialog?.type === 'bill'"
        :bill="state.dialog.bill"
        :input="state.dialog.input"
        :service="state.dialog.service"
        :draft="state.dialog.draft"
        :save="saveBill"
        @close="state.dialog = null"
    />
    <JournalDialog v-else-if="state.dialog?.type === 'measurement'" title="Начать замер" @close="state.dialog = null">
        <p>{{ state.dialog.device === 'gas' ? 'Горелка котла сейчас работает?' : 'ТЭН бойлера сейчас работает?' }}</p>
        <p v-if="measurementError" class="form-error" role="alert">{{ measurementError }}</p>
        <div class="dialog-actions">
            <button type="button" class="btn secondary" @click="record(state.dialog.device, false, true)">Выключен</button>
            <button type="button" class="btn primary" @click="record(state.dialog.device, true, true)">Включён</button>
        </div>
    </JournalDialog>
    <JournalDialog v-else-if="state.dialog" title="Удалить запись?" @close="state.dialog = null">
        <p>После удаления статистика пересчитается.</p>
        <div class="dialog-actions">
            <button type="button" class="btn secondary" @click="state.dialog = null">Отмена</button>
            <button type="button" class="btn danger" @click="remove">Удалить</button>
        </div>
    </JournalDialog>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import { Activity, CalendarDays, Flame, FlaskConical, Gauge, History, LayoutDashboard, ReceiptText } from '@lucide/vue';
import JournalStorage from './components/JournalStorage.vue';
import Overview from './components/Overview/Overview.vue';
import CycleSection from './components/Overview/CycleSection.vue';
import EventHistory from './components/History/EventHistory.vue';
import ExperimentList from './components/Experiments/ExperimentList.vue';
import MeterSection from './components/Meters/MeterSection.vue';
import BillsPage from './components/Bills/BillsPage.vue';
import BillDialog from './components/Bills/BillDialog.vue';
import EventDialog from './components/JournalDialog/EventDialog.vue';
import ExperimentDialog from './components/JournalDialog/ExperimentDialog.vue';
import JournalDialog from './components/JournalDialog/JournalDialog.vue';
import ReadingDialog from './components/JournalDialog/ReadingDialog.vue';
import { useBillImports } from './composables/useBillImports';
import { useClock } from './composables/useClock';
import { useJournal } from './composables/useJournal';
import { getMonthlyMeterUsage, meterMonthStart } from './helpers/monthlyMeterUsage';
import { devices } from './data/devices';
import type { ImportedBill } from './types/ImportedBill';
import type { Bill, BillInput, BillService } from './types/Bill';
import type { Device, Experiment, JournalEvent, Meter, Reading } from './types/JournalType';

const tabs = [
    { id: 'overview', name: 'Обзор', icon: LayoutDashboard },
    { id: 'cycles', name: 'Циклы', icon: Activity },
    { id: 'history', name: 'История', icon: History },
    { id: 'experiments', name: 'Эксперименты', icon: FlaskConical },
    { id: 'meter', name: 'Счётчики', icon: Gauge },
    { id: 'bills', name: 'Счета', icon: ReceiptText },
] as const;
type Tab = (typeof tabs)[number]['id'];
type Dialog =
    | { type: 'event'; event?: JournalEvent }
    | { type: 'experiment'; experiment?: Experiment }
    | { type: 'reading'; meter: Meter; reading?: Reading }
    | { type: 'bill'; bill?: Bill; input?: BillInput; draft?: ImportedBill; service?: BillService }
    | { type: 'measurement'; device: Device }
    | { type: 'deleteBill'; id: string }
    | { type: 'deleteEvent'; id: string }
    | { type: 'deleteReading'; meter: Meter; id: string };

const state = reactive<{
    tab: Tab;
    selectedDevice: Device;
    selectedMeter: Meter;
    billService: BillService;
    historyDevice: Device | 'all';
    days: number;
    message: string;
    dialog: Dialog | null;
}>({
    tab: 'overview',
    selectedDevice: 'electric',
    selectedMeter: 'gas',
    billService: 'housing',
    historyDevice: 'all',
    days: 7,
    message: '',
    dialog: null,
});
const currentTab = computed(() => tabs.find((item) => item.id === state.tab));
const { now, refresh } = useClock();
const {
    cloud,
    hasData,
    downloadJournal,
    importJournal,
    data,
    demo,
    storageError,
    readingsByMeter,
    recordEvent,
    finishMeasurement,
    saveEvent,
    saveExperiment,
    setActiveExperiment,
    saveReading,
    removeEvent,
    removeReading,
    saveBill,
    removeBill,
    setBillPaid,
} = useJournal();

const billImports = useBillImports();
const refreshBillImports = (): void => {
    if (cloud.enabled && cloud.journal.value && !demo.value && (state.tab === 'overview' || state.tab === 'bills')) {
        void billImports.load();
    }
};
const refreshVisibleBills = (): void => {
    if (!document.hidden) refreshBillImports();
};
watch([() => state.tab, () => cloud.journal.value !== null, demo], refreshBillImports, { immediate: true });
onMounted(() => document.addEventListener('visibilitychange', refreshVisibleBills));
onUnmounted(() => document.removeEventListener('visibilitychange', refreshVisibleBills));

const currentMeterMonth = computed(() => meterMonthStart(now.value));
const monthlyUsage = computed(() => {
    const asOf = Math.max(currentMeterMonth.value, Date.now());
    return {
        gas: getMonthlyMeterUsage({ readings: readingsByMeter.value.gas, now: asOf }),
        electricity: getMonthlyMeterUsage({ readings: readingsByMeter.value.electricity, now: asOf }),
    };
});

const currentMonth = computed(() => ({
    gas: monthlyUsage.value.gas.at(-1)!,
    electricity: monthlyUsage.value.electricity.at(-1)!,
}));

const importError = ref('');
const readJournalFile = async (file: File): Promise<void> => {
    importError.value = await importJournal(file);
};
const reloadCloudJournal = (): void => {
    if (cloud.status.value === 'conflict' && !window.confirm('Загрузить журнал из базы? Несохранённые правки будут заменены.')) return;
    void cloud.load();
};

const navigate = (next: Tab): void => {
    state.tab = next;
    state.message = '';
    window.scrollTo(0, 0);
};

const openBills = (service: BillService): void => {
    state.billService = service;
    navigate('bills');
};

const toggleDemo = (): void => {
    demo.value = !demo.value;
    state.selectedDevice = 'electric';
    state.historyDevice = 'all';
    state.days = 7;
    navigate('overview');
};

const measurementError = ref('');
const openMeasurement = (device: Device): void => {
    measurementError.value = '';
    state.message = '';
    state.dialog = { type: 'measurement', device };
};

const finish = (device: Device): void => {
    finishMeasurement(device);
    state.message = '';
};

const record = (device: Device, on: boolean, resume = false): void => {
    const result = recordEvent({ device, on, resume });
    if (result.status === 'failed') {
        if (resume) measurementError.value = result.message;
        else state.message = result.message;
        return;
    }
    if (result.status === 'ignored') return;

    refresh();
    if (resume) state.dialog = null;
    state.message = resume ? 'Замер начат' : devices[device] + (on ? ' — включение записано' : ' — выключение записано');
};

const remove = (): void => {
    const current = state.dialog;
    if (current?.type === 'deleteEvent') {
        removeEvent(current.id);
    } else if (current?.type === 'deleteReading') {
        removeReading({ meter: current.meter, id: current.id });
    } else if (current?.type === 'deleteBill') {
        removeBill(current.id);
    }
    state.dialog = null;
};
</script>

<style scoped>
.top-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 6px;
}

.top-actions form {
    margin: 0;
}

.notice a {
    color: inherit;
    text-decoration: underline;
}
</style>
