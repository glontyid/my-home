import { createHash } from 'node:crypto';
import { z } from 'zod';
import { maxPdfBytes } from './pdf.ts';

export const electricitySender = 'billing@samaraenergo.ru';
export const gasSender = 'no-reply.samara@epd.online';
export const housingSender = 'no-reply@kvp24.ru';
const gasPaymentSender = 'noreply@saby.ru';
const baseUrl = 'https://gmail.googleapis.com/gmail/v1/users/me/';
const bodySchema = z.object({ attachmentId: z.string().optional(), data: z.string().optional(), size: z.number().int().nonnegative() });
const headerSchema = z.object({ name: z.string(), value: z.string() });
type MessagePart = {
    mimeType?: string;
    filename?: string;
    headers?: Array<z.output<typeof headerSchema>>;
    body?: z.output<typeof bodySchema>;
    parts?: MessagePart[];
};
const partSchema: z.ZodType<MessagePart> = z.object({
    mimeType: z.string().optional(),
    filename: z.string().optional(),
    headers: z.array(headerSchema).optional(),
    body: bodySchema.optional(),
    get parts() {
        return z.array(partSchema).optional();
    },
});
const messageSchema = z.object({ id: z.string().min(1), internalDate: z.coerce.number().int(), payload: partSchema });
const pageSchema = z.object({ nextPageToken: z.string().optional(), messages: z.array(z.object({ id: z.string() })).default([]) });

export const listParts = (part: MessagePart): MessagePart[] => [part, ...(part.parts ?? []).flatMap(listParts)];
export const getHeader = (part: MessagePart, header: string): string => part.headers?.find((item) => item.name.toLowerCase() === header)?.value ?? '';

const getSender = (part: MessagePart): string => {
    const from = getHeader(part, 'from');
    return (/<([^<>]+)>\s*$/.exec(from)?.[1] ?? from).trim().toLowerCase();
};

const classifyBill = (part: MessagePart) => {
    const from = getSender(part);
    const subject = getHeader(part, 'subject');
    if (from === electricitySender && /сч[её]т бытовых потребителей/iu.test(subject)) {
        return { meter: 'electricity', subject, payload: part } as const;
    }
    if (from === gasSender && /плат[её]жный документ на оплату газа/iu.test(subject)) {
        return { meter: 'gas', subject, payload: part } as const;
    }
    if (from === housingSender && /^(?:пд|плат[её]жный документ)\s+за\s+/iu.test(subject.trim())) {
        return { meter: 'housing', subject, payload: part } as const;
    }
    return null;
};

const getMessageSource = <T>(payload: MessagePart, classify: (part: MessagePart) => T | null, forwarder?: string): T | null => {
    const direct = classify(payload);
    if (direct || !forwarder || getSender(payload) !== forwarder) return direct;

    const attached = (payload.parts ?? [])
        .filter((part) => part.mimeType === 'message/rfc822')
        .flatMap((part) => part.parts ?? [])
        .map(classify)
        .filter((part) => part !== null);
    return attached.length === 1 ? attached[0]! : null;
};

export const getBillMessage = (payload: MessagePart, forwarder?: string) => getMessageSource(payload, classifyBill, forwarder);

const classifyPayment = (payload: MessagePart) => {
    const from = getSender(payload);
    const subject = getHeader(payload, 'subject').trim();
    if (from === electricitySender && /^кассовый чек.*самараэнерго/iu.test(subject)) return { meter: 'electricity', payload } as const;
    if (from === housingSender && /^подтверждение платежа$/iu.test(subject)) return { meter: 'housing', payload } as const;
    if (from === gasPaymentSender && /чек.*газпром межрегионгаз самара/iu.test(subject)) return { meter: 'gas', payload } as const;
    return null;
};

export const getPaymentMessage = (payload: MessagePart, forwarder?: string) => getMessageSource(payload, classifyPayment, forwarder);

type GmailConfig = { address: string; clientId: string; clientSecret: string; refreshToken: string; forwarder?: string };

export const getGmailConfig = (): GmailConfig | null => {
    const { GMAIL_BILLS_ADDRESS, GMAIL_BILLS_CLIENT_ID, GMAIL_BILLS_CLIENT_SECRET, GMAIL_BILLS_REFRESH_TOKEN, GMAIL_BILLS_FORWARDER } = process.env;
    if (!GMAIL_BILLS_ADDRESS || !GMAIL_BILLS_CLIENT_ID || !GMAIL_BILLS_CLIENT_SECRET || !GMAIL_BILLS_REFRESH_TOKEN) return null;
    const forwarder = GMAIL_BILLS_FORWARDER?.trim().toLowerCase();
    if (forwarder && !/^[a-z0-9._%+-]+@[a-z0-9.-]+$/.test(forwarder)) return null;

    return {
        address: GMAIL_BILLS_ADDRESS,
        clientId: GMAIL_BILLS_CLIENT_ID,
        clientSecret: GMAIL_BILLS_CLIENT_SECRET,
        refreshToken: GMAIL_BILLS_REFRESH_TOKEN,
        forwarder,
    };
};

export const billMessageKey = (address: string, id: string): string => createHash('sha256').update(address).update(':').update(id).digest('hex');

export const pdfParts = (payload: MessagePart): MessagePart[] =>
    listParts(payload)
        .filter((part) => part.mimeType === 'application/pdf')
        .slice(0, 8);

export const gasPdfUrl = (payload: MessagePart): URL | null => {
    const plain = listParts(payload).find((part) => part.mimeType === 'text/plain')?.body?.data;
    if (!plain) return null;
    const text = Buffer.from(plain, 'base64url').toString('utf8');
    const match = /скачать\s+платежный\s+документ\s*\[?(https:\/\/[^\s\]<>]+)/iu.exec(text);
    if (!match) return null;
    const url = URL.parse(match[1]!);
    return url?.origin === 'https://u.epd.online' && !url.username && !url.password ? url : null;
};

export const connectGmail = async (config: GmailConfig) => {
    const response = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(12000),
        body: new URLSearchParams({
            client_id: config.clientId,
            client_secret: config.clientSecret,
            refresh_token: config.refreshToken,
            grant_type: 'refresh_token',
        }),
    });
    if (!response.ok) throw Error(`OAuth Gmail: HTTP ${response.status}.`);
    const { access_token } = z.object({ access_token: z.string() }).parse(await response.json());

    const get = async (path: string): Promise<unknown> => {
        const result = await fetch(baseUrl + path, {
            redirect: 'error',
            headers: { authorization: `Bearer ${access_token}` },
            signal: AbortSignal.timeout(15000),
        });
        if (!result.ok) throw Error(`Gmail: HTTP ${result.status}.`);
        return result.json();
    };

    const { emailAddress } = z.object({ emailAddress: z.string() }).parse(await get('profile'));
    if (emailAddress.toLowerCase() !== config.address.toLowerCase()) {
        throw Error('Токен Gmail принадлежит другому ящику.');
    }

    const list = async function* (around?: Date): AsyncGenerator<string> {
        const timestamp = around && Math.floor(around.getTime() / 1000);
        const window = timestamp ? `after:${timestamp - 86400} before:${timestamp + 86400}` : 'newer_than:120d';
        let pageToken: string | undefined;
        do {
            const params = new URLSearchParams({
                q: `${window} {from:${electricitySender} from:${gasSender} from:${housingSender} (from:${gasPaymentSender} "ГАЗПРОМ МЕЖРЕГИОНГАЗ САМАРА")${config.forwarder ? ` (from:${config.forwarder} has:attachment)` : ''}}`,
                maxResults: '100',
            });
            if (pageToken) params.set('pageToken', pageToken);
            const page = pageSchema.parse(await get(`messages?${params}`));
            for (const message of page.messages) yield message.id;
            pageToken = page.nextPageToken;
        } while (pageToken);
    };

    const message = async (id: string) => messageSchema.parse(await get(`messages/${encodeURIComponent(id)}?format=full`));
    const attachment = async (id: string, part: MessagePart): Promise<Buffer | null> => {
        const body = part.body;
        if (!body || body.size > maxPdfBytes) return null;
        const result = body.attachmentId
            ? bodySchema.parse(await get(`messages/${encodeURIComponent(id)}/attachments/${encodeURIComponent(body.attachmentId)}`))
            : body;
        return result.data && result.size <= maxPdfBytes ? Buffer.from(result.data, 'base64url') : null;
    };
    return { list, message, attachment };
};
