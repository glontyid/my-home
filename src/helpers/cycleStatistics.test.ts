import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateCycleStatistics, getCycleIntervals } from './cycleStatistics.ts';
import type { JournalEvent } from '../types/JournalType.ts';

const event = (at: number, on: boolean): JournalEvent => ({
    id: String(at),
    device: 'gas',
    at,
    on,
    experiment: '',
    note: '',
    forced: false,
});

test('finishing a measurement leaves completed intervals and skips activity recorded in the break', () => {
    const events = [event(1, true), event(3, false), event(8, true)];
    const intervals = getCycleIntervals({ events, device: 'gas', breaks: [{ endedAt: 4, resumedAt: null }] });
    assert.deepEqual(
        intervals.map((interval) => [interval.start.at, interval.end.at]),
        [[1, 3]]
    );
});

test('resuming a measurement never joins it to the previous one', () => {
    const events = [event(1, true), event(3, false), event(8, true), event(11, false), event(14, true), event(15, false), event(18, true)];
    const intervals = getCycleIntervals({ events, device: 'gas', breaks: [{ endedAt: 4, resumedAt: 8 }] });
    assert.deepEqual(
        intervals.map((interval) => [interval.start.at, interval.end.at]),
        [
            [1, 3],
            [8, 11],
            [11, 14],
            [14, 15],
            [15, 18],
        ]
    );
    assert.equal(calculateCycleStatistics(intervals).completed, 1);
});

test('a same-second finish and resume still separates the two measurements', () => {
    const events = [event(1, false), event(4, true), event(6, false)];
    const intervals = getCycleIntervals({ events, device: 'gas', breaks: [{ endedAt: 4, resumedAt: 4 }] });
    assert.deepEqual(
        intervals.map((interval) => [interval.start.at, interval.end.at]),
        [[4, 6]]
    );
});

test('deleting the first event after the break preserves the separation', () => {
    const events = [event(1, false), event(9, true), event(11, false)];
    const intervals = getCycleIntervals({ events, device: 'gas', breaks: [{ endedAt: 2, resumedAt: 8 }] });
    assert.deepEqual(
        intervals.map((interval) => [interval.start.at, interval.end.at]),
        [[9, 11]]
    );
    assert.equal(getCycleIntervals({ events, device: 'gas' }).length, 2);
});
