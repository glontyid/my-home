import type { Reading } from '../types/JournalType';
import { hour } from './time';

export type MeterUsage = {
    total: number;
    dailyAverage: number;
    from: number;
    through: number;
    estimated: boolean;
    hasGaps: boolean;
};

export type MeterMonth = {
    start: number;
    usage: MeterUsage | null;
};

const monthsToShow = 6;
const monthLabel = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' });
const shortMonthLabel = new Intl.DateTimeFormat('ru-RU', { month: 'short' });
const durationOfDay = 24 * hour;

export const meterMonthStart = (at: number): number => {
    const date = new Date(at);
    return new Date(date.getFullYear(), date.getMonth(), 1).getTime();
};

export const formatMeterMonth = (at: number): string => monthLabel.format(at);
export const formatShortMeterMonth = (at: number): string => shortMonthLabel.format(at);

export const getMonthlyMeterUsage = (arg: { readings: ReadonlyArray<Reading>; now: number }): Array<MeterMonth> => {
    const current = new Date(arg.now);
    // The journal provides readings in chronological order.
    return Array.from({ length: monthsToShow }, (_, index): MeterMonth => {
        const offset = current.getMonth() - monthsToShow + 1 + index;
        const start = new Date(current.getFullYear(), offset, 1).getTime();
        const end = Math.min(new Date(current.getFullYear(), offset + 1, 1).getTime(), arg.now);
        let total = 0;
        let covered = 0;
        let from: number | undefined;
        let through = start;
        let estimated = false;

        for (let i = 1; i < arg.readings.length; i++) {
            const previous = arg.readings[i - 1];
            const next = arg.readings[i];
            if (!previous || !next || next.at > arg.now || previous.at >= end) break;

            const elapsed = next.at - previous.at;
            const change = next.value - previous.value;
            const overlapStart = Math.max(start, previous.at);
            const overlapEnd = Math.min(end, next.at);
            const overlap = overlapEnd - overlapStart;
            if (elapsed <= 0 || !Number.isFinite(change) || change < 0 || overlap <= 0) continue;

            from ??= overlapStart;
            through = overlapEnd;
            covered += overlap;
            // Allocate an interval that straddles a month boundary by elapsed time.
            total += change * (overlap / elapsed);
            estimated ||= change > 0 && overlap < elapsed;
        }

        return {
            start,
            usage:
                from === undefined
                    ? null
                    : {
                          total,
                          dailyAverage: total / (covered / durationOfDay),
                          from,
                          through,
                          estimated,
                          hasGaps: covered < through - from,
                      },
        };
    });
};
