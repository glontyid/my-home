import { createHash, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import express, { type ErrorRequestHandler } from 'express';
import { MongoClient } from 'mongodb';
import { createJournalApi, type JournalDocument } from './journalApi.ts';

const { MONGODB_URI, MONGODB_DB = 'boiler_stats', BOILER_USERNAME = 'boiler', BOILER_PASSWORD, PORT = '3000', HOST = '0.0.0.0' } = process.env;
if (!MONGODB_URI || !BOILER_PASSWORD) {
    throw new Error('Для запуска задайте MONGODB_URI и BOILER_PASSWORD.');
}

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const html = (await readFile(new URL('../dist/index.html', import.meta.url), 'utf8')).replace(
    '</head>',
    '<meta name="boiler-stats-storage" content="mongodb"></head>'
);
const hash = (value: string): Buffer => createHash('sha256').update(value).digest();
const expectedAuthorization = hash('Basic ' + Buffer.from(`${BOILER_USERNAME}:${BOILER_PASSWORD}`).toString('base64'));

const client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
await client.connect();

const app = express();
app.disable('x-powered-by');
app.use((request, response, next) => {
    if (!timingSafeEqual(hash(request.get('authorization') ?? ''), expectedAuthorization)) {
        response.set('WWW-Authenticate', 'Basic realm="My Home", charset="UTF-8"');
        response.set('Cache-Control', 'no-store');
        response.sendStatus(401);
        return;
    }
    next();
});

const collection = client.db(MONGODB_DB).collection<JournalDocument>('journals');
app.use('/api/journal', express.json({ limit: '2mb' }), createJournalApi(collection));
app.get(['/', '/index.html'], (_request, response) => {
    response.set('Cache-Control', 'no-store').type('html').send(html);
});
app.use(express.static(dist, { index: false }));

const handleError: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
    const status = typeof error === 'object' && error && 'status' in error ? error.status : 500;
    if (status === 400 || status === 413) {
        response.status(status).json({ error: status === 413 ? 'Журнал слишком большой.' : 'Некорректный JSON.' });
        return;
    }
    response.status(500).json({ error: 'Не удалось сохранить или загрузить журнал.' });
};
app.use(handleError);

const server = app.listen(Number(PORT), HOST, () => {
    console.log(`Мой дом слушает порт ${PORT}.`);
});

const shutdown = (): void => {
    server.close(() => void client.close());
};
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
