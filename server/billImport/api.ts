import { Router } from 'express';
import type { Collection } from 'mongodb';
import type { ImportedBill } from '../../src/types/ImportedBill.ts';
import { matchBillPayments, type PaymentDocument } from './payments.ts';
import { loadReceipt } from './receipt.ts';

export type ImportedBillDocument = Omit<ImportedBill, 'id' | 'payment'> & {
    _id: string;
    receivedAt: Date;
    dismissed?: boolean;
    sourceMessageId?: string;
    accountKey?: string | null;
    issuedAt?: Date | null;
};

export const createBillImportApi = (collection: Collection<ImportedBillDocument>, payments: Collection<PaymentDocument>): Router => {
    const router = Router();
    router.get('/', async (_request, response) => {
        const [documents, confirmations] = await Promise.all([
            collection.find().sort({ receivedAt: -1 }).toArray(),
            payments.find().sort({ paidAt: 1 }).toArray(),
        ]);
        const matched = matchBillPayments(documents, confirmations);
        const bills: ImportedBill[] = documents
            .filter((bill) => !bill.dismissed)
            .map(({ _id, meter, month, amountKopecks, usage, issue }) => ({
                id: _id,
                meter,
                month,
                amountKopecks,
                usage,
                issue,
                payment: matched.get(_id),
            }));
        response.json(bills);
    });
    router.get('/:id/receipt', async (request, response) => {
        response.set({
            'Cache-Control': 'private, no-store',
            'Referrer-Policy': 'no-referrer',
            'X-Content-Type-Options': 'nosniff',
        });
        const { id } = request.params;
        const document = /^[a-f0-9]{64}$/.test(id) ? await collection.findOne({ _id: id }) : null;
        if (!document) {
            response.status(404).type('text').send('Квитанция не найдена.');
            return;
        }
        try {
            const receipt = await loadReceipt(document);
            if (!receipt) {
                response.status(404).type('text').send('Квитанция недоступна. Проверьте письмо в Gmail.');
            } else if ('url' in receipt) {
                response.redirect(303, receipt.url.href);
            } else {
                response.set('Content-Disposition', 'inline; filename="receipt.pdf"').type('application/pdf').send(receipt.pdf);
            }
        } catch {
            response.status(502).type('text').send('Не удалось получить квитанцию из Gmail. Попробуйте позже.');
        }
    });
    router.post('/:id/dismiss', async (request, response) => {
        const { id } = request.params;
        if (!/^[a-f0-9]{64}$/.test(id)) {
            response.sendStatus(400);
            return;
        }
        const result = await collection.updateOne({ _id: id }, { $set: { dismissed: true } });
        response.sendStatus(result.matchedCount ? 204 : 404);
    });
    return router;
};
