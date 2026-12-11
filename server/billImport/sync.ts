import { createHash } from 'node:crypto';
import { MongoClient } from 'mongodb';
import type { ImportedBillDocument } from './api.ts';
import { connectGmail, getBillMessage, listParts } from './gmail.ts';
import { parseDocument, parsePeriod } from './parseBill.ts';
import { maxPdfBytes, readPdf } from './pdf.ts';

const gasDocumentOrigin = 'https://u.epd.online';
const gasDocumentRedirectOrigin = 'https://xn----etbe3ard.xn--80ahmohdapg.xn--80asehdb';

const gasPdfUrl = (plain: string): URL | null => {
    const match = /скачать\s+платежный\s+документ\s*\[?(https:\/\/[^\s\]<>]+)/iu.exec(plain);
    if (!match) return null;
    const url = new URL(match[1]!);
    return url.origin === gasDocumentOrigin && !url.username && !url.password ? url : null;
};

const requestGasPdf = async (url: URL): Promise<Response | null> => {
    const signal = AbortSignal.timeout(10000);
    try {
        const response = await fetch(url, { redirect: 'manual', signal });
        const redirect = response.headers.get('location');
        if (response.status < 300 || response.status >= 400 || !redirect) return response;

        await response.body?.cancel();
        const target = new URL(redirect, url);
        if (target.origin !== gasDocumentRedirectOrigin || target.username || target.password) return null;
        return await fetch(target, { redirect: 'manual', signal });
    } catch {
        return null;
    }
};

const downloadGasPdf = async (url: URL): Promise<Buffer | null> => {
    const response = await requestGasPdf(url);
    if (!response) return null;
    if (!response.ok || !response.body || Number(response.headers.get('content-length')) > maxPdfBytes) {
        await response.body?.cancel();
        return null;
    }
    const reader = response.body.getReader();
    const chunks: Buffer[] = [];
    let size = 0;
    try {
        for (;;) {
            const { done, value } = await reader.read();
            if (done) return Buffer.concat(chunks);
            size += value.byteLength;
            if (size > maxPdfBytes) return null;
            chunks.push(Buffer.from(value));
        }
    } catch {
        return null;
    } finally {
        await reader.cancel().catch(() => undefined);
    }
};

const sync = async (): Promise<void> => {
    const {
        MONGODB_URI,
        MONGODB_DB = 'boiler_stats',
        GMAIL_BILLS_ADDRESS,
        GMAIL_BILLS_CLIENT_ID,
        GMAIL_BILLS_CLIENT_SECRET,
        GMAIL_BILLS_REFRESH_TOKEN,
        GMAIL_BILLS_FORWARDER,
    } = process.env;
    if (!MONGODB_URI || !GMAIL_BILLS_ADDRESS || !GMAIL_BILLS_CLIENT_ID || !GMAIL_BILLS_CLIENT_SECRET || !GMAIL_BILLS_REFRESH_TOKEN) {
        throw Error('Не настроен отдельный почтовый ящик для импорта счетов.');
    }
    const forwarder = GMAIL_BILLS_FORWARDER?.trim().toLowerCase();
    if (forwarder && !/^[a-z0-9._%+-]+@[a-z0-9.-]+$/.test(forwarder)) {
        throw Error('Некорректный адрес отправителя для ручной пересылки.');
    }
    const gmail = await connectGmail({
        address: GMAIL_BILLS_ADDRESS,
        clientId: GMAIL_BILLS_CLIENT_ID,
        clientSecret: GMAIL_BILLS_CLIENT_SECRET,
        refreshToken: GMAIL_BILLS_REFRESH_TOKEN,
        forwarder,
    });
    const client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
    try {
        const collection = client.db(MONGODB_DB).collection<ImportedBillDocument>('imported_bills');
        let added = 0;
        let failed = 0;
        for await (const id of gmail.list()) {
            const fingerprint = createHash('sha256').update(GMAIL_BILLS_ADDRESS).update(':').update(id).digest('hex');
            try {
                if (await collection.findOne({ _id: fingerprint }, { projection: { _id: 1 } })) continue;
                const message = await gmail.message(id);
                const source = getBillMessage(message.payload, forwarder);
                if (!source) continue;
                const { meter, subject, payload } = source;
                const parts = listParts(payload);
                const parsed = [];
                for (const part of parts.filter((part) => part.mimeType === 'application/pdf').slice(0, 8)) {
                    const bytes = await gmail.attachment(message.id, part);
                    const bill = bytes && parseDocument(await readPdf(bytes), meter, subject);
                    if (bill) parsed.push(bill);
                }
                if (!parsed.length && meter === 'gas') {
                    const plain = parts.find((part) => part.mimeType === 'text/plain')?.body?.data;
                    const url = plain ? gasPdfUrl(Buffer.from(plain, 'base64url').toString('utf8')) : null;
                    const bytes = url && (await downloadGasPdf(url));
                    const bill = bytes && parseDocument(await readPdf(bytes), meter, subject);
                    if (bill) parsed.push(bill);
                }
                const choices = [...new Map(parsed.map((bill) => [JSON.stringify(bill), bill])).values()];
                const bill = choices.length === 1 ? choices[0]! : null;
                const result = await collection.updateOne(
                    { _id: fingerprint },
                    {
                        $setOnInsert: {
                            meter,
                            month: bill?.month ?? parsePeriod(subject),
                            amountKopecks: bill?.amountKopecks ?? null,
                            usage: bill?.usage ?? null,
                            issue: choices.length > 1 ? 'multiple' : bill ? null : 'document',
                            receivedAt: new Date(message.internalDate),
                        },
                    },
                    { upsert: true }
                );
                added += result.upsertedCount;
            } catch {
                failed += 1;
            }
        }
        console.log(`Импорт счетов: добавлено ${added}, не удалось обработать ${failed}.`);
        if (failed) process.exitCode = 1;
    } finally {
        await client.close();
    }
};

try {
    await sync();
} catch {
    // Network and parsing errors can contain private request data.
    console.error('Импорт счетов не завершён. Проверьте конфигурацию и доступ к Gmail и Atlas.');
    process.exitCode = 1;
}
