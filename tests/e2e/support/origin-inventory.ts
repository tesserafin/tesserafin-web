import {
    test as base,
    expect,
    type BrowserContext,
    type Page,
    type TestInfo
} from '@playwright/test';
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

import { BASE_URL } from './server';

/**
 * Where the application goes at runtime. Every spec takes `test` from here: for the whole of each test, an
 * automatic fixture records every request and every WebSocket of the browser context, workers included.
 *
 * An origin that is neither the tested server nor local to the browser fails the test that sees it, unless
 * `runtime-origin-allowlist.json` declares it with a reason. `scripts/verify-runtime-origins.mjs` then
 * prints the inventory of a run and checks that every spec file took part in it.
 *
 * - `candidate-server`: the origin of `TESSERAFIN_E2E_BASE_URL`;
 * - `local-infra`: this machine, a private address, or a scheme of the browser itself (`about:`…);
 * - `in-document`: `data:` and `blob:`, which never leave the browser;
 * - `external`: anything else.
 */

const CANDIDATE_ORIGIN = new URL(BASE_URL).origin;

/** Where the records land. Overridable so a rig can collect several runs side by side. */
const OUT_FILE =
    process.env.TESSERAFIN_E2E_ORIGIN_INVENTORY ??
    join(process.cwd(), 'test-results', 'runtime-origins.jsonl');

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);

/**
 * A server in a container is also reached at the container's own address, the one it gives in
 * `/System/Info/Public`. Nothing on a private or link-local address (RFC 1918, 3927, 4193, 4291) can be
 * somebody else's service.
 */
function isPrivateAddress(hostname: string): boolean {
    const host = hostname.replace(/^\[|\]$/g, '');

    // IPv4 dotted quad.
    const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
    if (v4) {
        const [a, b] = [Number(v4[1]), Number(v4[2])];
        if (a === 10) return true; // 10.0.0.0/8
        if (a === 127) return true; // 127.0.0.0/8  loopback
        if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
        if (a === 192 && b === 168) return true; // 192.168.0.0/16
        if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local
        return false;
    }

    // IPv6: loopback, link-local (fe80::/10) and unique-local (fc00::/7).
    const lower = host.toLowerCase();
    if (lower === '::1') return true;
    if (/^fe[89ab][0-9a-f]:/.test(lower)) return true;
    if (/^f[cd][0-9a-f]{2}:/.test(lower)) return true;
    return false;
}
const BROWSER_SCHEMES = new Set([
    'about:',
    'chrome:',
    'chrome-extension:',
    'devtools:',
    'chrome-error:'
]);

export type OriginClass =
    | 'candidate-server'
    | 'local-infra'
    | 'in-document'
    | 'external';

export interface OriginRecord {
    spec: string;
    /** Written once per test before anything is seen: an instrumented spec may well reach no origin at all. */
    marker?: true;
    origin: string;
    class: OriginClass;
    kind: 'request' | 'websocket';
    /** Resource type for requests: document, script, image, media, fetch, xhr, ping... */
    resourceType?: string;
    /** A redacted sample, so the inventory is reviewable without leaking credentials. */
    sample: string;
}

/** The external origins that may be reached. They stay in the inventory. */
let declaredCache: ReadonlySet<string> | null = null;

/** The same file, and the same override, as in `scripts/verify-runtime-origins.mjs`. */
export const ORIGIN_ALLOWLIST_PATH =
    process.env.TESSERAFIN_E2E_ORIGIN_ALLOWLIST ??
    join(
        process.cwd(),
        'tests',
        'e2e',
        'support',
        'runtime-origin-allowlist.json'
    );

function declaredOrigins(): ReadonlySet<string> {
    if (declaredCache) return declaredCache;
    const parsed = JSON.parse(readFileSync(ORIGIN_ALLOWLIST_PATH, 'utf8')) as {
        entries: Array<{ origin: string; alsoObservedAs?: string }>;
    };
    declaredCache = new Set(
        parsed.entries.flatMap(
            (e) => [e.origin, e.alsoObservedAs].filter(Boolean) as string[]
        )
    );
    return declaredCache;
}

export function classifyUrl(raw: string): {
    origin: string;
    cls: OriginClass;
} {
    if (raw.startsWith('data:')) return { origin: 'data:', cls: 'in-document' };
    if (raw.startsWith('blob:')) return { origin: 'blob:', cls: 'in-document' };

    let url: URL;
    try {
        url = new URL(raw);
    } catch {
        // Unparseable is not "safe by default".
        return { origin: raw, cls: 'external' };
    }

    if (BROWSER_SCHEMES.has(url.protocol)) {
        return { origin: url.protocol, cls: 'local-infra' };
    }
    if (url.origin === CANDIDATE_ORIGIN) {
        return { origin: url.origin, cls: 'candidate-server' };
    }
    // ws:// to the candidate host is the application's own socket, not a foreign origin.
    if (LOCAL_HOSTS.has(url.hostname) || isPrivateAddress(url.hostname)) {
        return { origin: url.origin, cls: 'local-infra' };
    }
    return { origin: url.origin, cls: 'external' };
}

/**
 * Strips query strings entirely. The recorded sample must be reviewable in an issue
 * comment, and Tesserafin media URLs carry `ApiKey=` and a device id.
 */
function redact(raw: string): string {
    if (raw.startsWith('data:')) return 'data:[...]';
    if (raw.startsWith('blob:')) return 'blob:[...]';
    try {
        const u = new URL(raw);
        return `${u.origin}${u.pathname}`;
    } catch {
        return raw.split('?')[0];
    }
}

function emit(record: OriginRecord) {
    mkdirSync(dirname(OUT_FILE), { recursive: true });
    appendFileSync(OUT_FILE, `${JSON.stringify(record)}\n`, 'utf8');
}

function specOf(testInfo: TestInfo): string {
    return relative(testInfo.project.testDir, testInfo.file).replace(
        /\\/g,
        '/'
    );
}

function subscribe(context: BrowserContext, testInfo: TestInfo) {
    const spec = specOf(testInfo);
    // Emitted unconditionally, so "instrumented" is provable independently of traffic.
    emit({
        spec,
        marker: true,
        origin: '(instrumented)',
        class: 'in-document',
        kind: 'request',
        sample: '(no observation)'
    });
    const declared = declaredOrigins();
    const seen = new Set<string>();
    const offenders: string[] = [];

    const note = (
        raw: string,
        kind: OriginRecord['kind'],
        resourceType?: string
    ) => {
        const { origin, cls } = classifyUrl(raw);
        const key = `${kind}|${origin}|${resourceType ?? ''}`;
        if (!seen.has(key)) {
            seen.add(key);
            emit({
                spec,
                origin,
                class: cls,
                kind,
                resourceType,
                sample: redact(raw)
            });
        }
        if (cls === 'external' && !declared.has(origin)) {
            offenders.push(redact(raw));
        }
    };

    context.on('request', (r) => note(r.url(), 'request', r.resourceType()));
    // A refused or aborted request still names a destination the application reached for.
    context.on('requestfailed', (r) =>
        note(r.url(), 'request', r.resourceType())
    );

    // Only a page announces its WebSockets: the same subscription on the context never fires.
    const watchPage = (page: Page) =>
        page.on('websocket', (ws) => note(ws.url(), 'websocket'));
    context.pages().forEach(watchPage);
    context.on('page', watchPage);

    return () => offenders;
}

export const test = base.extend<{ originInventory: void }>({
    originInventory: [
        async ({ context }, use, testInfo) => {
            const offenders = subscribe(context, testInfo);
            await use();
            expect(
                offenders(),
                'the application reached a non-local origin at runtime'
            ).toEqual([]);
        },
        { auto: true }
    ]
});

export { expect };
