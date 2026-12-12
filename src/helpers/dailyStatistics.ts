import { demoDate, demoTimeZone, demoUtcOffsetHours } from '../data/demoJournal';
import type { JournalEvent, MeasurementBreak } from '../types/JournalType';
import { isMeasurementResumed, type CycleInterval } from './cycleStatistics';
import { hour } from './time';

const dayOptions = { day: 'numeric', month: 'short' } as const;
const localDay = new Intl.DateTimeFormat('ru-RU', dayOptions);
const demoDay = new Intl.DateTimeFormat('ru-RU', { ...dayOptions, timeZone: demoTimeZone });

export type ChartDay = {
    date: number;
    label: string;
    heat: number;
    idle: number;
    starts: number;
};

export const getDayBoundaries = (arg: { now: number; days: number; demo: boolean }): Array<number> => {
    const { now, days, demo } = arg;
    const offset = demo ? demoUtcOffsetHours * hour : 0;
    const reference = new Date(demo ? demoDate + offset : now);
    if (demo) {
        reference.setUTCHours(0, 0, 0, 0);
    } else {
        reference.setHours(0, 0, 0, 0);
    }

    return Array.from({ length: days + 1 }, (_, index) => {
        const date = new Date(reference);
        const dayOffset = index - days + 1;
        if (demo) {
            date.setUTCDate(date.getUTCDate() + dayOffset);
        } else {
            date.setDate(date.getDate() + dayOffset);
        }
        return date.getTime() - offset;
    });
};

export const getDailyStatistics = (arg: {
    dates: ReadonlyArray<number>;
    period: ReadonlyArray<CycleInterval>;
    events: ReadonlyArray<JournalEvent>;
    breaks?: ReadonlyArray<MeasurementBreak>;
    demo: boolean;
}): Array<ChartDay> => {
    const { dates, period, events, breaks = [], demo } = arg;
    const formatter = demo ? demoDay : localDay;

    return dates.slice(0, -1).map((date, index) => {
        const end = dates[index + 1]!;
        const items = period.filter((item) => item.end.at >= date && item.end.at < end);
        const heat = items.reduce((total, item) => total + (item.start.on ? item.ms : 0), 0);
        const idle = items.reduce((total, item) => total + (item.start.on ? 0 : item.ms), 0);
        const starts = events.filter((event) => event.on && event.at >= date && event.at < end && !isMeasurementResumed(event, breaks)).length;
        return { date, label: formatter.format(date), heat, idle, starts };
    });
};
