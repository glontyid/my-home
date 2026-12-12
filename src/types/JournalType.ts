import type { Bill } from './Bill';

export type Device = 'gas' | 'electric';
export type JournalEvent = {
    id: string;
    device: Device;
    on: boolean;
    at: number;
    experiment: string;
    note: string;
    forced: boolean;
};
export type Experiment = {
    id: string;
    device: Device;
    name: string;
    temperature: number | null;
    pump: string;
    note: string;
};
export type Meter = 'gas' | 'electricity';
export type Reading = { id: string; at: number; value: number };
export type MeasurementBreak = { endedAt: number; resumedAt: number | null };
export type Journal = {
    events: JournalEvent[];
    experiments: Experiment[];
    readings: Reading[];
    electricityReadings: Reading[];
    bills: Bill[];
    active: Record<Device, string>;
    measurementBreaks: Record<Device, MeasurementBreak[]>;
};
