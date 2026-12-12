import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import express, { type ErrorRequestHandler } from 'express';
import { MongoClient } from 'mongodb';
import { createAuth, type SessionDocument } from './auth.ts';
import type { PaymentDocument } from './billImport/payments.ts';
import { createBillImportApi, type ImportedBillDocument } from './billImport/api.ts';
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
const client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
await client.connect();
const database = client.db(MONGODB_DB);
const sessions = database.collection<SessionDocument>('auth_sessions');
await sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
const auth = createAuth({ sessions, username: BOILER_USERNAME, password: BOILER_PASSWORD });

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 'loopback');
app.use((_request, response, next) => {
    response.set({
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'same-origin',
    });
    next();
});

const publicAssets = [
    { path: '/login.css', type: 'text/css' },
    { path: '/manifest.webmanifest', type: 'application/manifest+json' },
    { path: '/home-icon.png', type: 'image/png' },
];
for (const asset of publicAssets) {
    app.get(asset.path, (_request, response) => {
        response.type(asset.type).sendFile(asset.path.slice(1), { root: dist, cacheControl: false });
    });
}

app.use(auth.routes);
app.use(auth.requireSession);

const collection = database.collection<JournalDocument>('journals');
app.use('/api/journal', express.json({ limit: '2mb' }), createJournalApi(collection));
app.use(
    '/api/bill-imports',
    createBillImportApi(database.collection<ImportedBillDocument>('imported_bills'), database.collection<PaymentDocument>('imported_payments'))
);
app.get(['/', '/index.html'], (_request, response) => {
    response.set('Cache-Control', 'no-store').type('html').send(html);
});
app.use(express.static(dist, { index: false, cacheControl: false }));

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
