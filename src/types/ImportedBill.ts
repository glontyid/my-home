import type { BillService } from './Bill';

export type ImportedBill = {
    id: string;
    meter: BillService;
    month: string | null;
    amountKopecks: number | null;
    usage: number | null;
    issue: 'document' | 'multiple' | null;
};
