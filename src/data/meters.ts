import { Gauge, Zap } from '@lucide/vue';
import type { Meter } from '../types/JournalType';

export const meterList = ['gas', 'electricity'] as const satisfies ReadonlyArray<Meter>;

export const meters = {
    gas: { label: 'Газ', unit: 'м³', icon: Gauge, color: 'gas' },
    electricity: { label: 'Электричество', unit: 'кВт⋅ч', icon: Zap, color: 'electric' },
} as const;
