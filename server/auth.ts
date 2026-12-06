import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Router, urlencoded, type CookieOptions, type Request, type RequestHandler, type Response } from 'express';
import type { Collection } from 'mongodb';
import { loginPage } from './loginPage.ts';

export type SessionDocument = {
    _id: string;
    proof: string;
    expiresAt: Date;
};

const sessionDuration = 90 * 24 * 60 * 60 * 1000;
const attemptWindow = 15 * 60 * 1000;
const perAddressLimit = 12;
const totalLimit = 60;
const cookieOptions = { httpOnly: true, sameSite: 'lax', path: '/' } satisfies CookieOptions;
const localOnly = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

const hash = (value: string): string => createHash('sha256').update(value).digest('hex');
const cookieName = (request: Request): string => (request.secure ? '__Host-my-home-session' : 'my-home-local-session');

const readToken = (request: Request): string | undefined => {
    const name = cookieName(request);
    const matches = request
        .get('cookie')
        ?.split(';')
        .map((entry) => entry.trim())
        .filter((entry) => entry.startsWith(name + '='));
    const token = matches?.length === 1 ? matches[0]?.slice(name.length + 1) : undefined;
    return token && /^[a-zA-Z0-9_-]{43}$/.test(token) ? token : undefined;
};

const sameOrigin: RequestHandler = (request, response, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
        next();
        return;
    }
    const host = request.get('host');
    const origin = request.get('origin');
    if (!host || origin !== `${request.protocol}://${host}`) {
        response.sendStatus(403);
        return;
    }
    next();
};

const showLogin = (response: Response, error?: 'invalid' | 'limited'): void => {
    response
        .status(error === 'limited' ? 429 : error === 'invalid' ? 401 : 200)
        .set(
            'Content-Security-Policy',
            "default-src 'none'; style-src 'self'; img-src 'self'; manifest-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
        )
        .type('html')
        .send(loginPage(error));
};

export const createAuth = (arg: {
    sessions: Collection<SessionDocument>;
    username: string;
    password: string;
}): { routes: Router; requireSession: RequestHandler } => {
    const { sessions, username, password } = arg;
    const credentials = JSON.stringify([username, password]);
    const expected = Buffer.from(hash(credentials), 'hex');
    const sessionProof = (token: string): string => createHmac('sha256', token).update(credentials).digest('hex');
    const router = Router();
    const attempts = new Map<string, number>();
    let windowEnd = 0;
    let totalAttempts = 0;

    const getSession = async (request: Request): Promise<SessionDocument | null> => {
        const token = readToken(request);
        return token ? sessions.findOne({ _id: hash(token), proof: sessionProof(token), expiresAt: { $gt: new Date() } }) : null;
    };

    router.use(sameOrigin);
    router.get('/login', async (request, response) => {
        if (await getSession(request)) {
            response.redirect(303, '/');
            return;
        }
        showLogin(response);
    });

    router.post('/login', urlencoded({ extended: false, limit: '4kb' }), async (request, response) => {
        if (!request.secure && (!localOnly.has(request.socket.remoteAddress ?? '') || !localOnly.has(request.ip ?? ''))) {
            response.sendStatus(403);
            return;
        }
        const now = Date.now();
        if (now >= windowEnd) {
            attempts.clear();
            totalAttempts = 0;
            windowEnd = now + attemptWindow;
        }
        const address = request.ip ?? '';
        const addressAttempts = attempts.get(address) ?? 0;
        if (addressAttempts >= perAddressLimit || totalAttempts >= totalLimit) {
            response.set('Retry-After', String(Math.ceil((windowEnd - now) / 1000)));
            showLogin(response, 'limited');
            return;
        }
        const { username: suppliedUser, password: suppliedPassword } = request.body ?? {};
        if (
            typeof suppliedUser !== 'string' ||
            typeof suppliedPassword !== 'string' ||
            !timingSafeEqual(Buffer.from(hash(JSON.stringify([suppliedUser, suppliedPassword])), 'hex'), expected)
        ) {
            attempts.set(address, addressAttempts + 1);
            totalAttempts += 1;
            showLogin(response, 'invalid');
            return;
        }
        attempts.delete(address);

        const previous = await getSession(request);
        if (previous) await sessions.deleteOne({ _id: previous._id });
        const token = randomBytes(32).toString('base64url');
        const expiresAt = new Date(Date.now() + sessionDuration);
        await sessions.insertOne({ _id: hash(token), proof: sessionProof(token), expiresAt });
        response.cookie(cookieName(request), token, { ...cookieOptions, secure: request.secure, maxAge: sessionDuration }).redirect(303, '/');
    });

    router.post('/logout', async (request, response) => {
        const session = await getSession(request);
        if (session) await sessions.deleteOne({ _id: session._id });
        response.clearCookie(cookieName(request), { ...cookieOptions, secure: request.secure }).redirect(303, '/login');
    });

    const requireSession: RequestHandler = async (request, response, next) => {
        if (await getSession(request)) {
            next();
            return;
        }
        if (request.method === 'GET' && ['/', '/index.html'].includes(request.path)) {
            response.redirect(303, '/login');
            return;
        }
        response.sendStatus(401);
    };

    return { routes: router, requireSession };
};
