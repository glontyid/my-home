import { createHash } from 'node:crypto';
import type { BillService } from '../../src/types/Bill.ts';
import type { ImportedBillPayment } from '../../src/types/ImportedBill.ts';

export type PaymentDocument = {
    _id: string;
    meter: BillService;
    accountKey: string;
    amountKopecks: number;
    paidAt: Date;
    usage: number | null;
};

const accountDigits = '[0-9]{5,20}';
const money = String.raw`[-−]?(?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)(?:[,.]\d{1,2})?`;
const decimal = (value: string): number =>
    Number(
        value
            .replace(/[ \u00a0\u202f]/g, '')
            .replace(',', '.')
            .replace('−', '-')
    );
const accountKey = (meter: BillService, number: string): string =>
    createHash('sha256')
        .update(meter + ':' + number)
        .digest('hex');

export const getHousingSubjectAccount = (subject: string): string | null => {
    const account = new RegExp(`для лицевого сч[её]та\\s+(${accountDigits})\\b`, 'iu').exec(subject)?.[1];
    return account ? accountKey('housing', account) : null;
};

export const getInvoiceAccount = (text: string, meter: BillService): string | null => {
    const pattern = {
        electricity: new RegExp(`номер лицевого сч[её]та[^\\n]*\\n(?:[^\\n]*\\n){0,3}^[ \\t]*(${accountDigits})[ \\t]*$`, 'imu'),
        housing: new RegExp(`укажите свой лицевой сч[её]т[ \\t\\n]+(${accountDigits})\\b`, 'iu'),
        gas: new RegExp(
            `получатель платежа[^\\n]*лицевой сч[её]т[^\\n]*\\n(?:[^\\n]*\\n){0,2}[^\\n]*межрегионгаз[ \\t]+самара[^\\n]*\\n(?:[^\\n]*\\n){0,2}[^\\n]*?[ \\t]{3,}(${accountDigits})[ \\t]{3,}${money}[ \\t]*$`,
            'imu'
        ),
    }[meter];
    const account = pattern.exec(text)?.[1];
    return account ? accountKey(meter, account) : null;
};

const parseDate = (text: string, meter: BillService): Date | null => {
    const dates = meter === 'gas' ? /\b(20\d{2})-(\d{2})-(\d{2})\b/.exec(text) : /\b(\d{2})\.(\d{2})\.(20\d{2}|\d{2})\b/.exec(text);
    if (!dates) return null;
    const year = Number(meter === 'gas' ? dates[1] : dates[3]);
    const month = Number(dates[2]);
    const day = Number(meter === 'gas' ? dates[3] : dates[1]);
    const fullYear = year < 100 ? 2000 + year : year;
    const date = new Date(Date.UTC(fullYear, month - 1, day, 12));
    return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date : null;
};

export const paymentEmailText = (html: string): string =>
    html
        .replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
        .replace(/<[^>]*>/g, '\n')
        .replace(/&(?:nbsp|#160);/gi, ' ')
        .replace(/&quot;/gi, '"')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .join('\n');

export const parsePayment = (text: string, meter: BillService): PaymentDocument | null => {
    const definitions = {
        housing: {
            succeeded: /статус платежа\s+подтвержд[её]н/iu,
            account: new RegExp(`лицевой сч[её]т\\s+(${accountDigits})\\b`, 'iu'),
            amount: new RegExp(`зачислено на лицевой сч[её]т\\s+(${money})`, 'iu'),
            date: /дата платежа\s+([^\n]*(?:\n[^\n]+)?)/iu,
            reference: /id платежа\s+(\d+)/iu,
        },
        electricity: {
            succeeded: /кассовый чек[\s\S]*полный расч[её]т/iu,
            account: new RegExp(`^[ \\t]*лс[ \\t]*:[ \\t]*(${accountDigits})\\b`, 'imu'),
            amount: new RegExp(`^[ \\t]*итог[ \\t]+(${money})`, 'imu'),
            date: /дата:\s*([^\n]+)/iu,
            reference: /фд\s*№\s*(\d+)/iu,
        },
        gas: {
            succeeded: /кассовый чек[\s\S]*?^приход[ \t]*$/imu,
            account: new RegExp(`газоснабжение\\s*\\(лс\\s+(${accountDigits})\\)`, 'iu'),
            amount: new RegExp(`^[ \\t]*итого\\s+(${money})`, 'imu'),
            date: /(20\d{2}-\d{2}-\d{2})/u,
            reference: /кассовый чек\s+(\d+)/iu,
        },
    }[meter];

    if (!definitions.succeeded.test(text) || /возврат прихода/iu.test(text)) return null;
    const account = definitions.account.exec(text)?.[1];
    const amount = definitions.amount.exec(text)?.[1];
    const date = definitions.date.exec(text)?.[1];
    const reference = definitions.reference.exec(text)?.[1];
    if (!account || !amount || !date || !reference) return null;

    const amountKopecks = Math.round(decimal(amount) * 100);
    const paidAt = parseDate(date, meter);
    if (!paidAt || !Number.isSafeInteger(amountKopecks) || amountKopecks <= 0) return null;
    const quantity =
        meter === 'electricity'
            ? [...text.matchAll(/^[ \t]*\d+\.[ \t]*электроэнергия[ \t]{2,}[\d.,]+[ \t]{2,}([\d.,]+)/gimu)].reduce(
                  (sum, line) => sum + decimal(line[1]!),
                  0
              )
            : 0;
    const key = accountKey(meter, account);
    const id = createHash('sha256')
        .update(JSON.stringify([key, reference, paidAt.toISOString(), amountKopecks]))
        .digest('hex');
    return { _id: id, meter, accountKey: key, amountKopecks, paidAt, usage: Number.isFinite(quantity) && quantity > 0 ? quantity : null };
};

type MatchableBill = {
    _id: string;
    meter: BillService;
    month: string | null;
    amountKopecks: number | null;
    usage: number | null;
    accountKey?: string | null;
    issuedAt?: Date | null;
};

const day = 86400000;
export const matchBillPayments = (bills: readonly MatchableBill[], payments: readonly PaymentDocument[]): Map<string, ImportedBillPayment> => {
    // Repeated deliveries of one invoice share the payment result.
    const groups = new Map<string, MatchableBill[]>();
    for (const bill of bills) {
        if (!bill.month || !bill.accountKey || !bill.issuedAt || bill.amountKopecks === null) continue;
        const key = JSON.stringify([bill.meter, bill.accountKey, bill.month, bill.amountKopecks, bill.usage]);
        const group = groups.get(key) ?? [];
        group.push(bill);
        groups.set(key, group);
    }

    const result = new Map<string, ImportedBillPayment>();
    const ordered = [...payments].sort((a, b) => a.paidAt.getTime() - b.paidAt.getTime());
    for (const payment of ordered) {
        const candidates = [...groups.values()].filter((group) => {
            const bill = group[0]!;
            if (bill.accountKey !== payment.accountKey || result.get(bill._id)?.status === 'paid') return false;
            return group.some((item) => {
                const elapsed = Math.floor(payment.paidAt.getTime() / day) - Math.floor(item.issuedAt!.getTime() / day);
                return elapsed >= 0 && elapsed <= 35;
            });
        });
        const exact = candidates.filter(
            ([bill]) =>
                bill?.amountKopecks === payment.amountKopecks &&
                (payment.usage === null || bill.usage === null || Math.abs(payment.usage - bill.usage) < 0.001)
        );
        const matched = exact.length === 1;
        const affected = exact.length ? exact : candidates;
        for (const group of affected) {
            for (const bill of group) {
                result.set(bill._id, matched ? { status: 'paid', at: payment.paidAt.getTime() } : { status: 'review' });
            }
        }
    }
    return result;
};
