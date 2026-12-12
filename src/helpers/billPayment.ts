import type { Bill } from '../types/Bill';
import type { ImportedBill, ImportedBillPayment } from '../types/ImportedBill';

export const getBillPayment = (bill: Bill, imports: ReadonlyArray<ImportedBill>): ImportedBillPayment | undefined => {
    const source = imports.find((item) => item.id === bill.sourceId);
    if (!source || source.meter !== bill.meter || source.month !== bill.month) return;
    if (source.amountKopecks === bill.amountKopecks) return source.payment;
    if (source.payment) return { status: 'review' };
};

export const isSavedBill = (draft: ImportedBill, bills: ReadonlyArray<Bill>): boolean =>
    bills.some(
        (bill) =>
            bill.sourceId === draft.id ||
            (bill.meter === draft.meter && bill.month === draft.month && bill.amountKopecks === draft.amountKopecks && bill.usage === draft.usage)
    );
