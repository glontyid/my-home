import type { Meter } from './JournalType';

export type ImportedBill = {
    id: string;
    meter: Meter;
    month: string | null;
    amountKopecks: number | null;
    usage: number | null;
    issue: 'document' | 'multiple' | null;
};
