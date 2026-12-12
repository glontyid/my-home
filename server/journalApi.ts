import { Router } from 'express';
import type { Collection } from 'mongodb';
import type { Journal } from '../src/types/JournalType.ts';
import { journalSnapshotSchema, type JournalSnapshot } from '../src/types/JournalSnapshot.ts';

export type JournalDocument = JournalSnapshot & { _id: string };

const journalId = 'boiler-stats';
const emptyJournal: Journal = {
    events: [],
    experiments: [],
    readings: [],
    electricityReadings: [],
    bills: [],
    active: { gas: '', electric: '' },
    measurementBreaks: { gas: [], electric: [] },
};

export const createJournalApi = (collection: Collection<JournalDocument>): Router => {
    const router = Router();

    router.use((_request, response, next) => {
        response.set('Cache-Control', 'no-store');
        next();
    });

    router.get('/', async (_request, response) => {
        const document = await collection.findOne({ _id: journalId });
        response.json(document ? { revision: document.revision, journal: document.journal } : { revision: 0, journal: emptyJournal });
    });

    router.put('/', async (request, response) => {
        if (!request.is('application/json')) {
            response.sendStatus(415);
            return;
        }

        const parsed = journalSnapshotSchema.safeParse(request.body);
        if (!parsed.success) {
            response.status(400).json({ error: 'Некорректный формат журнала.' });
            return;
        }

        const { revision, journal } = parsed.data;
        if (revision === 0) {
            const result = await collection.updateOne(
                { _id: journalId },
                { $setOnInsert: { _id: journalId, revision: 1, journal } },
                { upsert: true }
            );
            if (result.upsertedCount === 1) {
                response.json({ revision: 1 });
                return;
            }
        } else {
            // Earlier bundles omit newer fields when they save.
            const fields = Object.fromEntries(
                Object.entries(journal)
                    .filter(([field]) => !['bills', 'measurementBreaks'].includes(field) || Object.hasOwn(request.body.journal, field))
                    .map(([field, value]) => [`journal.${field}`, value])
            );
            const result = await collection.updateOne({ _id: journalId, revision }, { $set: fields, $inc: { revision: 1 } });
            if (result.matchedCount === 1) {
                response.json({ revision: revision + 1 });
                return;
            }
        }

        response.status(409).json({ error: 'Журнал уже изменён на другом устройстве.' });
    });

    return router;
};
