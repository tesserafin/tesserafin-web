/**
 * The server the browser suites talk to. It answers on the origin `serve.mjs` serves the application
 * from, because the page's content security policy allows no other.
 *
 * It says what a test tells it to say and works nothing out: who may see what, how many items a pack
 * holds, what a filter keeps. A question nobody wrote an answer for gets a 501 and fails the test; the
 * item of a list it gave is no such question.
 */
import { readdirSync } from 'node:fs';
import { resolve, sep } from 'node:path';

import type { Page, Request } from '@playwright/test';

import { ownTheme } from '../../support/ownTheme';

const DIST = resolve(__dirname, '../../../dist');

/** What the production build serves itself. */
const files = new Set(
    readdirSync(DIST, { recursive: true }).map(
        (file) => `/${String(file).replaceAll(sep, '/')}`
    )
);
files.add('/');

export const SERVER_ID = 'server-1';

export interface User {
    id: string;
    name: string;
    policy?: Record<string, unknown>;
    configuration?: Record<string, unknown>;
}

export const VIEWER: User = {
    id: 'user-a',
    name: 'Viewer',
    configuration: { PlayDefaultAudioTrack: true }
};

/** The access token of the session of this user. */
export const tokenOf = ({ id }: User) => `token-of-${id}`;

const userDto = ({ id, name, policy, configuration }: User) => ({
    Id: id,
    Name: name,
    ServerId: SERVER_ID,
    HasPassword: true,
    Policy: {
        IsAdministrator: false,
        EnableContentDownloading: true,
        ...policy
    },
    Configuration: configuration ?? {}
});

/** What the application stores about the server, and about the session of this user on it. */
const credentials = (user?: User) =>
    JSON.stringify({
        Servers: [
            {
                Id: SERVER_ID,
                Name: 'Fixture',
                ManualAddress: 'ORIGIN',
                LastConnectionMode: 2,
                DateLastAccessed: 1,
                ...(user && { UserId: user.id, AccessToken: tokenOf(user) })
            }
        ]
    });

export interface Question {
    method: string;
    path: string;
    /** What the `:names` of the matching answer stand for in the path. */
    params: Record<string, string>;
    /** A query parameter. The server does not mind the case of its name, so neither does this. */
    query: (name: string) => string | undefined;
    // biome-ignore lint/suspicious/noExplicitAny: whatever the page sent.
    body: any;
    /** Whose session asks. */
    user?: User;
    request: Request;
}

/** An answer that is not a 200 with a JSON document. */
class Reply {
    constructor(
        readonly status: number,
        readonly body: unknown,
        readonly contentType: string
    ) {}
}

export const reply = (
    status: number,
    body?: unknown,
    contentType = 'application/json'
) => new Reply(status, body, contentType);

export const list = (
    items: readonly unknown[],
    total = items.length,
    start = 0
) => ({ Items: items, TotalRecordCount: total, StartIndex: start });

type Answer =
    | object
    | string
    | number
    | boolean
    // Without a result, the question goes to the answers behind this one.
    | ((question: Question) => unknown);

/** Answers by question: `'GET /Items/:id'`. */
export type Answers = Record<string, Answer>;

/** Reads `'GET /Items/:id'`. Like the server, it does not mind the case of a path. */
function matcher(question: string) {
    const [method, path] = question.split(' ');
    const pattern = new RegExp(
        `^${path.replaceAll('.', '\\.').replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`,
        'i'
    );
    return (asked: { method: string; path: string }) =>
        asked.method === method ? pattern.exec(asked.path) : null;
}

const parameters = (question: string) => question.split(':').length;

export interface ServerOptions {
    /** The first one opens the page, unless `signedIn` says otherwise. */
    users?: User[];
    signedIn?: boolean;
    /** Whether the first run of the server is over. */
    ready?: boolean;
    theme?: string;
    layout?: 'desktop' | 'mobile' | 'tv';
    /** The presentation of a theme of their own, which every user applied here. */
    presentation?: unknown;
    /** The first table with an answer wins. What every page asks is behind them. */
    answers?: Answers[];
}

export class Server {
    readonly users: User[];
    ready: boolean;

    /** What the page asked, as `GET /Items/movie-1`, in order. */
    readonly requests: string[] = [];
    readonly undeclared: string[] = [];

    private readonly questions: Question[] = [];
    private readonly tables: Answers[];

    /** The items each user was shown in a list: staying on the link of one asks for it. */
    private readonly listed = new Map<User | undefined, Map<string, object>>();

    private constructor(
        private readonly page: Page,
        { users = [VIEWER], ready = true, answers = [] }: ServerOptions
    ) {
        this.users = users;
        this.ready = ready;
        this.tables = [...answers, this.session()];
    }

    static async start(page: Page, options: ServerOptions = {}) {
        const server = new Server(page, options);
        const { signedIn = true, theme, layout, presentation } = options;
        const [user] = server.users;

        await page.addInitScript(
            ({ session, preferences }) => {
                // Answers kept from an earlier visit would hide the questions of this one.
                indexedDB.deleteDatabase('keyval-store');
                // Once: a reload keeps the session the application has made since.
                if (!localStorage.getItem('jellyfin_credentials'))
                    localStorage.setItem(
                        'jellyfin_credentials',
                        session.replace('ORIGIN', window.location.origin)
                    );
                for (const [key, value] of preferences)
                    localStorage.setItem(key, value);
            },
            {
                session: credentials(signedIn ? user : undefined),
                preferences: [
                    ...Object.entries({
                        [`${user.id}-appTheme`]: theme,
                        layout
                    }).filter((entry): entry is [string, string] => !!entry[1]),
                    ...(presentation
                        ? ownTheme(
                              presentation,
                              server.users.map(({ id }) => id)
                          )
                        : [])
                ]
            }
        );
        await page.route('**/*', async (route) => {
            const request = route.request();
            const url = new URL(request.url());
            // What the page made itself. Only WebKit asks about it here.
            if (url.protocol === 'blob:') return route.fallback();
            const path = decodeURIComponent(url.pathname);
            if (files.has(path)) return route.fallback();

            const { status, body, contentType } = await server.answerTo(
                request,
                path,
                url.searchParams
            );
            return route.fulfill({
                status,
                contentType,
                body:
                    contentType === 'application/json'
                        ? JSON.stringify(body)
                        : String(body)
            });
        });
        return server;
    }

    /** Puts these answers before the others, until the returned function is called. */
    answer(answers: Answers): () => void {
        this.tables.unshift(answers);
        return () => {
            this.tables.splice(this.tables.indexOf(answers), 1);
        };
    }

    /** Refuses a question, until the returned function is called. */
    refuse(question: string, status: number): () => void {
        return this.answer({ [question]: reply(status) });
    }

    /** Keeps a question waiting, until the returned function is called. */
    hold(question: string): () => void {
        let release!: () => void;
        const released = new Promise<void>((done) => {
            release = done;
        });
        const forget = this.answer({ [question]: () => released });
        return () => {
            forget();
            release();
        };
    }

    /** Every time the page asked this, in order. */
    asked(question: string): Question[] {
        return this.questions.filter(matcher(question));
    }

    /** Forgets what was asked so far. */
    forget(): void {
        this.requests.length = 0;
        this.questions.length = 0;
    }

    /** Gives the page the session of another user, for its next load. */
    async signIn(user: User): Promise<void> {
        await this.page.evaluate((session) => {
            localStorage.setItem(
                'jellyfin_credentials',
                session.replace('ORIGIN', window.location.origin)
            );
        }, credentials(user));
    }

    private async answerTo(
        request: Request,
        path: string,
        search: URLSearchParams
    ): Promise<Reply> {
        const method = request.method();
        const token = /Token="?([^",]+)/.exec(
            request.headers().authorization ?? ''
        )?.[1];
        const question: Question = {
            method,
            path,
            params: {},
            query: (name) =>
                [...search].find(
                    ([key]) => key.toLowerCase() === name.toLowerCase()
                )?.[1],
            body: bodyOf(request),
            user: this.users.find((user) => tokenOf(user) === token),
            request
        };
        this.requests.push(`${method} ${path}`);
        this.questions.push(question);

        for (const answers of [...this.tables]) {
            const known = Object.keys(answers)
                .map((key) => ({ key, match: matcher(key)(question) }))
                .filter(({ match }) => match)
                // `/Items/Latest` before `/Items/:id`.
                .sort((a, b) => parameters(a.key) - parameters(b.key));
            for (const { key, match } of known) {
                const answer = answers[key];
                const result =
                    typeof answer === 'function'
                        ? await answer({
                              ...question,
                              params: { ...match?.groups }
                          })
                        : answer;
                if (result instanceof Reply) return result;
                if (result !== undefined) {
                    this.remember(question.user, result);
                    return reply(200, result);
                }
            }
        }
        const item = matcher('GET /Items/:id')(question)?.groups?.id;
        const shown = item && this.listed.get(question.user)?.get(item);
        if (shown) return reply(200, shown);

        this.undeclared.push(`${method} ${path}`);
        return reply(501, { error: 'no answer written for this' });
    }

    private remember(user: User | undefined, result: unknown): void {
        const items = Array.isArray(result)
            ? result
            : (result as { Items?: unknown }).Items;
        if (!Array.isArray(items)) return;
        const listed = this.listed.get(user) ?? new Map<string, object>();
        for (const item of items) if (item?.Id) listed.set(item.Id, item);
        this.listed.set(user, listed);
    }

    /** What the application asks whatever its page. */
    private session(): Answers {
        const info = {
            Id: SERVER_ID,
            ServerName: 'Fixture',
            Version: '1.0.0',
            ProductName: 'Tesserafin'
        };
        const signedIn =
            (answer: (user: User, question: Question) => unknown) =>
            (question: Question) =>
                question.user ? answer(question.user, question) : reply(401);

        return {
            'GET /System/Info/Public': () => ({
                ...info,
                LocalAddress: 'http://192.168.1.20:8096',
                StartupWizardCompleted: this.ready
            }),
            'GET /System/Info': info,
            'GET /System/Endpoint': { IsLocal: true, IsInNetwork: true },
            'GET /Branding/Configuration': {},
            'GET /QuickConnect/Enabled': false,
            'GET /Playback/BitrateTest': reply(
                200,
                'x'.repeat(1024),
                'application/octet-stream'
            ),
            // No socket here: the application goes on without one.
            'POST /WebSocket/Tickets': reply(503),

            'GET /Users/Public': [],
            'POST /Users/AuthenticateByName': ({ body }) => {
                const user = this.users.find(
                    ({ name }) => name === body?.Username
                );
                if (!user) return reply(401);
                return {
                    User: userDto(user),
                    AccessToken: tokenOf(user),
                    ServerId: SERVER_ID
                };
            },
            'GET /Users/Me': signedIn(userDto),
            'GET /Users/:id': signedIn((_, { params }) => {
                const user = this.users.find(({ id }) => id === params.id);
                return user ? userDto(user) : reply(404);
            }),
            // The whole document is replaced, so what the page forgets to send back is lost.
            'POST /Users/Configuration': signedIn((user, { body }) => {
                user.configuration = body;
                return reply(204);
            }),
            'POST /Sessions/Capabilities/Full': reply(204),
            'POST /Sessions/Logout': reply(204),
            'GET /DisplayPreferences/:id': { CustomPrefs: {} },
            'POST /DisplayPreferences/:id': reply(204),

            'GET /UserViews': list([]),
            'GET /Items': list([]),
            'GET /UserItems/Resume': list([]),
            'GET /Items/Latest': [],
            'GET /Shows/NextUp': list([])
        };
    }
}

function bodyOf(request: Request): unknown {
    try {
        return request.postDataJSON();
    } catch {
        return request.postData();
    }
}
