import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { z } from 'zod';

const [clientFile, requestedAddress, output] = process.argv.slice(2);
if (!clientFile || !requestedAddress || !output || !/^[a-z0-9._+%-]+@gmail\.com$/i.test(requestedAddress)) {
    throw Error('Укажите OAuth JSON, адрес отдельного ящика Gmail и путь для файла настроек.');
}

const { installed } = z
    .object({
        installed: z.object({ client_id: z.string().regex(/^[\w.-]+$/), client_secret: z.string().regex(/^[\w.-]+$/) }),
    })
    .parse(JSON.parse(await readFile(clientFile, 'utf8')));
const state = randomBytes(32).toString('base64url');
const verifier = randomBytes(32).toString('base64url');

let receive: (code: string) => void = () => undefined;
let reject: (error: Error) => void = () => undefined;
const codeReceived = new Promise<string>((resolve, fail) => {
    receive = resolve;
    reject = fail;
});

const listener = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    const code = url.searchParams.get('code');
    if (url.pathname !== '/oauth' || url.searchParams.get('state') !== state) {
        response.writeHead(404).end();
        return;
    }
    response.setHeader('content-type', 'text/plain; charset=utf-8');
    response.setHeader('referrer-policy', 'no-referrer');
    response.setHeader('cache-control', 'no-store');
    if (!code) {
        response.writeHead(400).end('Google не подтвердил доступ.');
        reject(Error('Google не подтвердил доступ.'));
        return;
    }
    response.end('Код принят. Вернитесь в терминал, чтобы увидеть результат подключения.');
    receive(code);
});

listener.listen(0, '127.0.0.1');
await once(listener, 'listening');
const socket = listener.address();
if (!socket || typeof socket === 'string') throw Error('Не удалось запустить локальный callback.');
const redirect = `http://127.0.0.1:${socket.port}/oauth`;
const timeout = setTimeout(() => reject(Error('Подтверждение Google за 10 минут не получено.')), 600000);
try {
    const auth = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    auth.search = new URLSearchParams({
        client_id: installed.client_id,
        redirect_uri: redirect,
        response_type: 'code',
        scope: 'https://www.googleapis.com/auth/gmail.readonly',
        access_type: 'offline',
        prompt: 'consent',
        login_hint: requestedAddress,
        state,
        code_challenge_method: 'S256',
        code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    }).toString();
    console.log(`Откройте ссылку и подтвердите доступ для отдельного ящика:\n${auth}`);
    const code = await codeReceived;
    const result = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
        body: new URLSearchParams({
            client_id: installed.client_id,
            client_secret: installed.client_secret,
            code,
            code_verifier: verifier,
            grant_type: 'authorization_code',
            redirect_uri: redirect,
        }),
    });
    if (!result.ok) throw Error(`OAuth Gmail: HTTP ${result.status}.`);
    const { refresh_token, access_token } = z
        .object({
            refresh_token: z.string().regex(/^[\w./-]+$/),
            access_token: z.string(),
        })
        .parse(await result.json());
    const profile = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
        headers: { authorization: `Bearer ${access_token}` },
    });
    if (!profile.ok) throw Error(`Проверка ящика Gmail: HTTP ${profile.status}.`);
    const { emailAddress } = z.object({ emailAddress: z.string() }).parse(await profile.json());
    if (emailAddress.toLowerCase() !== requestedAddress.toLowerCase()) {
        throw Error('Выбран другой аккаунт. Повторите вход с отдельным ящиком Gmail.');
    }
    await writeFile(
        output,
        [
            `GMAIL_BILLS_ADDRESS=${emailAddress}`,
            `GMAIL_BILLS_CLIENT_ID=${installed.client_id}`,
            `GMAIL_BILLS_CLIENT_SECRET=${installed.client_secret}`,
            `GMAIL_BILLS_REFRESH_TOKEN=${refresh_token}`,
            '',
        ].join('\n'),
        { mode: 0o600, flag: 'wx' }
    );
    console.log('Доступ подтверждён, настройки записаны в закрытый файл.');
} catch (error) {
    const message = error instanceof Error && !(error instanceof z.ZodError) ? error.message : 'Google вернул неожиданный ответ.';
    console.error(message);
    process.exitCode = 1;
} finally {
    clearTimeout(timeout);
    listener.close();
}
