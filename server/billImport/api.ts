import { Router } from 'express';
import type { Collection } from 'mongodb';
import type { ImportedBill } from '../../src/types/ImportedBill.ts';

export type ImportedBillDocument = Omit<ImportedBill, 'id'> & {
    _id: string;
    receivedAt: Date;
    dismissed?: boolean;
};

export const createBillImportApi = (collection: Collection<ImportedBillDocument>): Router => {
    const router = Router();
    router.get('/', async (_request, response) => {
        const documents = await collection
            .find({ dismissed: { $ne: true } })
            .sort({ receivedAt: -1 })
            .toArray();
        const bills: ImportedBill[] = documents.map(({ _id, meter, month, amountKopecks, usage, issue }) => ({
            id: _id,
            meter,
            month,
            amountKopecks,
            usage,
            issue,
        }));
        response.json(bills);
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
