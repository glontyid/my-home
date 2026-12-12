import { computed, ref, watch, type ComputedRef, type Ref } from 'vue';
import { useCloudJournal } from './useCloudJournal';
import { journalSchema } from '../types/JournalSnapshot';
import { demoJournal } from '../data/demoJournal';
import { getLatestEvent } from '../helpers/cycleStatistics';
import { chronological } from '../helpers/time';
import { billSchema, type Bill } from '../types/Bill';
import type { Device, Experiment, Journal, JournalEvent, Meter, Reading } from '../types/JournalType';

const storageKey = 'boiler-stats.v1';

const readingFields = {
    gas: 'readings',
    electricity: 'electricityReadings',
} as const satisfies Record<Meter, keyof Journal>;

type SaveRecord<T> = (record: T) => string | undefined;

type RecordEventResult = { status: 'recorded' } | { status: 'ignored' } | { status: 'failed'; message: string };

type JournalState = {
    data: ComputedRef<Journal>;
    demo: Ref<boolean>;
    storageError: Ref<string>;
    readingsByMeter: ComputedRef<Record<Meter, Array<Reading>>>;
    recordEvent: (arg: { device: Device; on: boolean; resume?: boolean }) => RecordEventResult;
    finishMeasurement: (device: Device) => void;
    saveEvent: SaveRecord<JournalEvent>;
    saveExperiment: (experiment: Experiment) => void;
    setActiveExperiment: (device: Device, id: string) => void;
    saveReading: (arg: { meter: Meter; reading: Reading }) => string | undefined;
    saveBill: SaveRecord<Bill>;
    removeBill: (id: string) => void;
    setBillPaid: (id: string, paid: boolean) => void;
    removeEvent: (id: string) => void;
    removeReading: (arg: { meter: Meter; id: string }) => void;
    cloud: ReturnType<typeof useCloudJournal>;
    hasData: ComputedRef<boolean>;
    downloadJournal: () => void;
    importJournal: (file: File) => Promise<string>;
};

const makeId = (): string => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');

const saveRecord = <T extends { id: string }>(arg: { items: Array<T>; item: T }): void => {
    const index = arg.items.findIndex((existing) => existing.id === arg.item.id);

    if (index < 0) {
        arg.items.push(arg.item);
    } else {
        arg.items.splice(index, 1, arg.item);
    }
};

export const useJournal = (): JournalState => {
    const storageError = ref('');
    const loadJournal = (): Journal => {
        const empty: Journal = {
            events: [],
            experiments: [],
            readings: [],
            electricityReadings: [],
            bills: [],
            active: { gas: '', electric: '' },
            measurementBreaks: { gas: [], electric: [] },
        };

        try {
            const saved = localStorage.getItem(storageKey);
            if (!saved) {
                return empty;
            }

            return journalSchema.parse(JSON.parse(saved));
        } catch {
            storageError.value = 'Не удалось прочитать локальный журнал.';
            return empty;
        }
    };

    const localJournal = ref<Journal>(loadJournal());
    const cloud = useCloudJournal();
    const journal = computed(() => cloud.journal.value ?? localJournal.value);
    const sample = demoJournal();
    const demo = ref(false);
    const data = computed<Journal>(() => (demo.value ? sample : journal.value));
    const readingsByMeter = computed<Record<Meter, Array<Reading>>>(() => ({
        gas: chronological(data.value.readings),
        electricity: chronological(data.value.electricityReadings),
    }));

    watch(
        localJournal,
        (value) => {
            try {
                localStorage.setItem(storageKey, JSON.stringify(value));
                storageError.value = '';
            } catch {
                storageError.value = 'Не удалось сохранить изменения в браузере.';
            }
        },
        { deep: true }
    );

    const saveEvent: SaveRecord<JournalEvent> = (event) => {
        if (journal.value.events.some((item) => item.id !== event.id && item.device === event.device && item.at === event.at)) {
            return 'У этого устройства уже есть событие с таким временем.';
        }

        saveRecord({ items: journal.value.events, item: { ...event, id: event.id || makeId() } });
        return undefined;
    };

    const recordEvent = (arg: { device: Device; on: boolean; resume?: boolean }): RecordEventResult => {
        const { device, on, resume = false } = arg;
        const latest = getLatestEvent({ events: journal.value.events, device });
        const lastBreak = journal.value.measurementBreaks[device].at(-1);
        const paused = lastBreak?.resumedAt === null;
        if (demo.value || paused !== resume || (!resume && latest?.on === on)) {
            return { status: 'ignored' };
        }

        const at = Math.floor(Date.now() / 1000) * 1000;
        if ((latest?.at ?? 0) >= at || (paused && at < lastBreak.endedAt)) {
            return { status: 'failed', message: 'Уточните время последней записи в истории или повторите через секунду.' };
        }

        const error = saveEvent({ id: '', device, on, at, experiment: journal.value.active[device], forced: false, note: '' });
        if (error !== undefined) return { status: 'failed', message: error };
        if (paused) lastBreak.resumedAt = at;
        return { status: 'recorded' };
    };

    const finishMeasurement = (device: Device): void => {
        if (demo.value) return;
        const breaks = journal.value.measurementBreaks[device];
        if (breaks.at(-1)?.resumedAt === null) return;
        const latest = getLatestEvent({ events: journal.value.events, device });
        if (!latest) return;
        const now = Math.floor(Date.now() / 1000) * 1000;
        breaks.push({ endedAt: Math.max(latest.at, now), resumedAt: null });
    };

    const setActiveExperiment = (device: Device, id: string): void => {
        journal.value.active[device] = id;
    };

    const saveExperiment = (experiment: Experiment): void => {
        const id = experiment.id || makeId();
        saveRecord({ items: journal.value.experiments, item: { ...experiment, id } });
        if (!experiment.id) {
            setActiveExperiment(experiment.device, id);
        }
    };

    const saveReading = (arg: { meter: Meter; reading: Reading }): string | undefined => {
        const { id, at, value } = arg.reading;
        const readings = journal.value[readingFields[arg.meter]];
        const others = readings.filter((item) => item.id !== id);
        if (others.some((item) => item.at === at || (item.at < at ? item.value > value : item.value < value))) {
            return 'Время должно быть уникальным. Показания должны идти по возрастанию.';
        }

        saveRecord({ items: readings, item: { ...arg.reading, id: id || makeId() } });
        return undefined;
    };

    const removeEvent = (id: string): void => {
        journal.value.events = journal.value.events.filter((event) => event.id !== id);
    };

    const removeReading = (arg: { meter: Meter; id: string }): void => {
        const field = readingFields[arg.meter];
        journal.value[field] = journal.value[field].filter((reading) => reading.id !== arg.id);
    };

    const saveBill: SaveRecord<Bill> = (bill) => {
        const { success, data } = billSchema.safeParse({ ...bill, id: bill.id || makeId(), usage: bill.meter === 'housing' ? null : bill.usage });
        if (!success) return 'Проверьте месяц, сумму и расход.';
        const { bills } = journal.value;
        if (bills.some((item) => item.id !== data.id && item.meter === data.meter && item.month === data.month)) {
            return 'Счёт за этот месяц уже есть. Его можно отредактировать в списке.';
        }

        const current = bills.find((item) => item.id === data.id);
        const paid =
            current?.month === data.month && current.meter === data.meter && current.amountKopecks === data.amountKopecks ? current.paid : undefined;
        saveRecord({ items: bills, item: { ...data, paid } });
        return undefined;
    };

    const setBillPaid = (id: string, paid: boolean): void => {
        const bill = journal.value.bills.find((item) => item.id === id);
        if (bill) bill.paid = paid;
    };

    const removeBill = (id: string): void => {
        journal.value.bills = journal.value.bills.filter((bill) => bill.id !== id);
    };

    const hasData = computed(() => {
        const { events, experiments, readings, electricityReadings, bills } = journal.value;
        return events.length + experiments.length + readings.length + electricityReadings.length + bills.length > 0;
    });

    const downloadJournal = (): void => {
        const blob = new Blob([JSON.stringify(journal.value, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'boiler-stats.json';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    const importJournal = async (file: File): Promise<string> => {
        let imported: Journal;
        try {
            imported = journalSchema.parse(JSON.parse(await file.text()));
        } catch {
            return 'Файл не похож на журнал приложения «Мой дом».';
        }

        if (hasData.value) {
            return 'Импорт доступен для пустого журнала.';
        }
        if (cloud.enabled) {
            if (cloud.status.value !== 'ready') return 'Сначала загрузите журнал из базы.';
            cloud.journal.value = imported;
        } else {
            localJournal.value = imported;
        }
        return '';
    };

    return {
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
        saveBill,
        removeBill,
        setBillPaid,
        removeEvent,
        removeReading,
    };
};
