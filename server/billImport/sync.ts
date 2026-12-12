import { MongoClient } from 'mongodb';
import type { ImportedBillDocument } from './api.ts';
import { billMessageKey, connectGmail, gasPdfUrl, getBillMessage, getGmailConfig, pdfParts } from './gmail.ts';
import { parseDocument, parsePeriod } from './parseBill.ts';
import { maxPdfBytes, readPdf } from './pdf.ts';

const gasDocumentRedirectOrigin = 'https://xn----etbe3ard.xn--80ahmohdapg.xn--80asehdb';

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
    const { MONGODB_URI, MONGODB_DB = 'boiler_stats' } = process.env;
    const config = getGmailConfig();
    if (!MONGODB_URI || !config) throw Error('Не настроен отдельный почтовый ящик для импорта счетов.');
    const gmail = await connectGmail(config);
    const client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
    try {
        const collection = client.db(MONGODB_DB).collection<ImportedBillDocument>('imported_bills');
        let added = 0;
        let failed = 0;
        for await (const id of gmail.list()) {
            const fingerprint = billMessageKey(config.address, id);
            try {
                const existing = await collection.findOne({ _id: fingerprint }, { projection: { sourceMessageId: 1 } });
                if (existing) {
                    if (!existing.sourceMessageId) {
                        await collection.updateOne({ _id: fingerprint, sourceMessageId: { $exists: false } }, { $set: { sourceMessageId: id } });
                    }
                    continue;
                }
                const message = await gmail.message(id);
                const source = getBillMessage(message.payload, config.forwarder);
                if (!source) continue;
                const { meter, subject, payload } = source;
                const parsed = [];
                for (const part of pdfParts(payload)) {
                    const bytes = await gmail.attachment(message.id, part);
                    const bill = bytes && parseDocument(await readPdf(bytes), meter, subject);
                    if (bill) parsed.push(bill);
                }
                if (!parsed.length && meter === 'gas') {
                    const url = gasPdfUrl(payload);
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
                            sourceMessageId: id,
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
