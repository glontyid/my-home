import type { BillService } from './Bill';

export type ImportedBillPayment = { status: 'paid'; at: number } | { status: 'review' };

export type ImportedBill = {
    id: string;
    meter: BillService;
    month: string | null;
    amountKopecks: number | null;
    usage: number | null;
    payment?: ImportedBillPayment;
    issue: 'document' | 'multiple' | null;
};
