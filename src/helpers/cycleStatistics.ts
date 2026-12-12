import type { Device, JournalEvent, MeasurementBreak } from '../types/JournalType.ts';
import { chronological, hour } from './time.ts';

export type CycleInterval = {
    start: JournalEvent;
    end: JournalEvent;
    ms: number;
    startedByObservation?: boolean;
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

export const isMeasurementResumed = (event: JournalEvent, breaks: ReadonlyArray<MeasurementBreak>): boolean =>
    breaks.some((item) => item.resumedAt === event.at);

export const getCycleIntervals = (arg: {
    events: ReadonlyArray<JournalEvent>;
    device: Device;
    breaks?: ReadonlyArray<MeasurementBreak>;
}): Array<CycleInterval> => {
    const breaks = arg.breaks ?? [];
    const timeline = chronological(arg.events.filter((event) => event.device === arg.device));

    return timeline.slice(1).flatMap((end, index) => {
        const start = timeline[index];
        if (start === undefined || start.on === end.on || start.experiment !== end.experiment) {
            return [];
        }

        const interrupted = breaks.some(
            ({ endedAt, resumedAt }) => (resumedAt === null || start.at < resumedAt) && (end.at > endedAt || end.at === resumedAt)
        );
        if (interrupted) return [];

        return [{ start, end, ms: end.at - start.at, ...(isMeasurementResumed(start, breaks) ? { startedByObservation: true } : {}) }];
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
        if (heat === undefined || heat.startedByObservation || heat.start.forced || pause.start.forced || pause.end.forced) {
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
