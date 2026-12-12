import type { ImportedBillDocument } from './api.ts';
import { billMessageKey, connectGmail, gasPdfUrl, getBillMessage, getGmailConfig, pdfParts } from './gmail.ts';
import { getHousingSubjectAccount } from './payments.ts';
import { parseDocument } from './parseBill.ts';
import { isPdf, readPdf } from './pdf.ts';

type Receipt = { pdf: Buffer } | { url: URL };

export const loadReceipt = async (record: ImportedBillDocument): Promise<Receipt | null> => {
    const config = getGmailConfig();
    if (!config) throw Error('Gmail is not configured');
    const gmail = await connectGmail(config);
    let id = record.sourceMessageId;
    if (!id) {
        for await (const candidate of gmail.list(record.receivedAt)) {
            if (billMessageKey(config.address, candidate) !== record._id) continue;
            id = candidate;
            break;
        }
    }
    if (!id || billMessageKey(config.address, id) !== record._id) return null;

    const message = await gmail.message(id);
    const bill = getBillMessage(message.payload, config.forwarder);
    if (!bill || bill.meter !== record.meter) return null;

    const parts = pdfParts(bill.payload);
    for (const part of parts) {
        const pdf = await gmail.attachment(message.id, part);
        if (!pdf || !isPdf(pdf)) continue;
        if (parts.length === 1) return { pdf };
        const parsed = parseDocument(await readPdf(pdf), bill.meter, bill.subject);
        if (parsed && parsed.month === record.month && parsed.amountKopecks === record.amountKopecks && parsed.usage === record.usage) return { pdf };
    }

    if (bill.meter === 'housing' && getHousingSubjectAccount(bill.subject) && !parts.length) {
        return { url: new URL('https://lk.kvp24.ru/receipts') };
    }

    const url = bill.meter === 'gas' ? gasPdfUrl(bill.payload) : null;
    return url ? { url } : null;
};
