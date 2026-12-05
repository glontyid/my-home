import type { Device, JournalEvent } from '../types/JournalType';
import { chronological, hour } from './time';

export type CycleInterval = {
    start: JournalEvent;
    end: JournalEvent;
    ms: number;
};

export type CycleStatistics = {
    heat: number;
    heatingCount: number;
    idleCount: number;
    avgHeat: number | null;
    avgIdle: number | null;
    completed: number;
    perHour: number | null;
};

export const getLatestEvent = (arg: { events: ReadonlyArray<JournalEvent>; device: Device }): JournalEvent | undefined =>
    chronological(arg.events.filter((event) => event.device === arg.device)).at(-1);

export const getCycleIntervals = (arg: { events: ReadonlyArray<JournalEvent>; device: Device }): Array<CycleInterval> => {
    const timeline = chronological(arg.events.filter((event) => event.device === arg.device));

    return timeline.slice(1).flatMap((end, index) => {
        const start = timeline[index];
        if (start === undefined || start.on === end.on || start.experiment !== end.experiment) {
            return [];
        }

        return [{ start, end, ms: end.at - start.at }];
    });
};

const sumDuration = (intervals: ReadonlyArray<CycleInterval>): number => intervals.reduce((total, interval) => total + interval.ms, 0);

const averageDuration = (intervals: ReadonlyArray<CycleInterval>): number | null =>
    intervals.length ? sumDuration(intervals) / intervals.length : null;

export const calculateCycleStatistics = (period: ReadonlyArray<CycleInterval>): CycleStatistics => {
    const heating = period.filter((interval) => interval.start.on);
    const idle = period.filter((interval) => !interval.start.on);
    const heatingByEnd = new Map(heating.map((interval) => [interval.end.id, interval]));
    const completeCycleDurations = idle.flatMap((pause) => {
        const heat = heatingByEnd.get(pause.start.id);
        if (heat === undefined || heat.start.forced || pause.start.forced || pause.end.forced) {
            return [];
        }

        return [heat.ms + pause.ms];
    });
    const cycleDuration = completeCycleDurations.reduce((total, duration) => total + duration, 0);

    return {
        heat: sumDuration(heating),
        heatingCount: heating.length,
        idleCount: idle.length,
        avgHeat: averageDuration(heating),
        avgIdle: averageDuration(idle),
        completed: completeCycleDurations.length,
        perHour: completeCycleDurations.length ? (completeCycleDurations.length * hour) / cycleDuration : null,
    };
};
