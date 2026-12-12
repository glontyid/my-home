import assert from 'node:assert/strict';
import test from 'node:test';
import { getInvoiceAccount, matchBillPayments, parsePayment } from './payments.ts';

const sample = [
    'Статус платежа            Подтвержден',
    'Дата платежа              02.12.2026 15:05 (мск)',
    'Лицевой счет              111222333',
    'ID платежа                325426811',
    'Сумма платежа             1 524,18 ₽',
    'Зачислено на лицевой счет 1 447 ₽',
].join('\n');
const payment = parsePayment(sample, 'housing')!;
const bill = {
    _id: 'housing-bill',
    meter: 'housing' as const,
    month: '2026-11',
    amountKopecks: 144700,
    usage: null,
    accountKey: getInvoiceAccount('В назначении платежа укажите свой лицевой счет\n111222333.', 'housing'),
    issuedAt: new Date('2026-12-01T10:00:00Z'),
};

test('a KVP24 payment uses the credited amount and the billing account', () => {
    assert.equal(payment.amountKopecks, 144700);
    assert.equal(payment.accountKey, bill.accountKey);
    assert.deepEqual(matchBillPayments([bill], [payment]).get(bill._id), { status: 'paid', at: payment.paidAt.getTime() });
});

test('partial or ambiguous payments require review, and unrelated accounts are ignored', () => {
    assert.equal(matchBillPayments([bill], [{ ...payment, amountKopecks: 60000 }]).get(bill._id)?.status, 'review');
    const preceding = { ...bill, _id: 'older', month: '2026-10', issuedAt: new Date('2026-11-02') };
    assert.deepEqual([...matchBillPayments([bill, preceding], [payment]).values()], [{ status: 'review' }, { status: 'review' }]);
    assert.equal(matchBillPayments([bill], [{ ...payment, accountKey: 'other' }]).size, 0);
    assert.equal(matchBillPayments([bill], [{ ...payment, paidAt: new Date('2026-11-29') }]).size, 0);
});

test('multiple deliveries of the same invoice do not make a payment ambiguous', () => {
    const duplicate = { ...bill, _id: 'same-charge-another-email' };
    const matches = matchBillPayments([bill, duplicate], [payment]);
    assert.equal(matches.get(bill._id)?.status, 'paid');
    assert.equal(matches.get(duplicate._id)?.status, 'paid');
});

test('a gas sales receipt is accepted, a refund is not', () => {
    const gas = [
        'Кассовый чек 44',
        '27.09.26 09:25',
        'КАССИР',
        'Приход',
        'Газоснабжение (ЛС 111222333355)',
        'ИТОГО',
        '1 891.00',
        '2026-09-27 09:25:59.000000+03:00',
    ].join('\n');
    const parsed = parsePayment(gas, 'gas');
    assert.equal(parsed?.amountKopecks, 189100);
    const statement = [
        'Единый лицевой счет: 991002003004',
        'Получатель платежа                     Лицевой счет               Сумма к оплате',
        ' исп.',
        'ООО Газпром межрегионгаз Самара, ИНН 0300030003, КПП 040004004, р/с',
        '40801782203215982315 в Банке',
        'БИК 012345678                           111222333355               1 891,00',
    ].join('\n');
    assert.equal(getInvoiceAccount(statement, 'gas'), parsed?.accountKey);
    assert.equal(parsePayment(gas.replace('Приход', 'Возврат прихода'), 'gas'), null);
});

test('older KVP24 emails match by the account in the subject and the amount due in the message', async () => {
    const { getHousingSubjectAccount } = await import('./payments.ts');
    const { parseHousingEmail } = await import('./parseBill.ts');
    const { getBillMessage } = await import('./gmail.ts');
    const subject = 'Платежный документ за ноябрь 2026 для лицевого счета 111222333 от управляющей организации';
    const headers = [
        { name: 'From', value: 'no-reply@kvp24.ru' },
        { name: 'Subject', value: subject },
    ];
    assert.equal(getBillMessage({ headers })?.meter, 'housing');
    assert.equal(getHousingSubjectAccount(subject), bill.accountKey);
    assert.deepEqual(parseHousingEmail('Сумма к оплате с учетом задолженности:\n1447.00\nруб.', subject), {
        month: '2026-11',
        amountKopecks: 144700,
        usage: null,
    });
});
