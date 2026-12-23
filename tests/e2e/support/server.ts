import { expect, request, type APIRequestContext } from '@playwright/test';

/** The server under test and its administrator, as `ci/serve-e2e.sh` of the server exports them. */
export const BASE_URL =
    process.env.TESSERAFIN_E2E_BASE_URL ?? 'http://localhost:8096';
export const USER = process.env.TESSERAFIN_E2E_USER ?? 'smokeadmin';
export const PASSWORD = process.env.TESSERAFIN_E2E_PASSWORD ?? 'smokepass123';

/** The same script's second user, who may open the Movies library and no other. */
export const RESTRICTED_USER =
    process.env.TESSERAFIN_E2E_RESTRICTED_USER ?? 'smokerestricted';
export const RESTRICTED_PASSWORD =
    process.env.TESSERAFIN_E2E_RESTRICTED_PASSWORD ?? 'restrictedpass123';

/** A film of the Movies library. */
export const MOVIE_TITLE = 'Smoke Test Movie';

/** A user signed in to the API, apart from the browser. */
export interface ApiSession {
    /** Sends the token of the user with every call. */
    api: APIRequestContext;
    token: string;
    userId: string;
}

let devices = 0;

/** Signs in to the API. The caller disposes of `api`; `withApi` does it by itself. */
export async function signInToApi(
    user = USER,
    password = PASSWORD
): Promise<ApiSession> {
    // A device of its own: a sign-in ends the previous session of the same device.
    const device = `MediaBrowser Client="Tesserafin Web E2E", Device="Playwright", DeviceId="tesserafin-e2e-${process.pid}-${++devices}", Version="0.0.0"`;
    const anonymous = await request.newContext({ baseURL: BASE_URL });
    const answer = await anonymous.post('/Users/AuthenticateByName', {
        headers: { Authorization: device },
        data: { Username: user, Pw: password }
    });
    expect(
        answer.status(),
        `"${user}" must exist on the server under test and sign in`
    ).toBe(200);
    const { AccessToken, User } = (await answer.json()) as {
        AccessToken: string;
        User: { Id: string };
    };
    await anonymous.dispose();

    return {
        api: await request.newContext({
            baseURL: BASE_URL,
            extraHTTPHeaders: {
                Authorization: `${device}, Token="${AccessToken}"`
            }
        }),
        token: AccessToken,
        userId: User.Id
    };
}

/** Runs `use` with the administrator signed in to the API. */
export async function withApi<T>(
    use: (session: ApiSession) => Promise<T>
): Promise<T> {
    const session = await signInToApi();
    try {
        return await use(session);
    } finally {
        await session.api.dispose();
    }
}

export const adminUserId = () => withApi(async ({ userId }) => userId);

/** The libraries a user sees. */
export async function librariesOf({ api, userId }: ApiSession) {
    const answer = await api.get('/UserViews', { params: { userId } });
    expect(answer.status(), 'GET /UserViews').toBe(200);
    return (
        (await answer.json()) as {
            Items: { Id: string; CollectionType?: string }[];
        }
    ).Items;
}

export const moviesLibraryId = () =>
    withApi(async (session) => {
        const movies = (await librariesOf(session)).find(
            ({ CollectionType }) => CollectionType === 'movies'
        );
        expect(
            movies,
            'the server under test must have a movies library'
        ).toBeTruthy();
        return movies!.Id;
    });

/** The id of the first film or video whose name contains `title`. */
export async function itemIdByTitle(
    { api, userId }: ApiSession,
    title: string
): Promise<string> {
    const answer = await api.get('/Items', {
        params: {
            userId,
            recursive: 'true',
            searchTerm: title,
            includeItemTypes: 'Movie,Video'
        }
    });
    expect(answer.status(), 'GET /Items').toBe(200);
    const { Items } = (await answer.json()) as {
        Items: { Id: string; Name: string }[];
    };
    const item = Items.find(({ Name }) => Name.includes(title));
    expect(
        item,
        `the server under test must have an item named like "${title}"`
    ).toBeTruthy();
    return item!.Id;
}

/** How many sessions the server is transcoding for. */
export async function activeTranscodes({ api }: ApiSession): Promise<number> {
    const answer = await api.get('/Sessions');
    expect(answer.status(), 'GET /Sessions').toBe(200);
    const sessions = (await answer.json()) as { TranscodingInfo?: unknown }[];
    return sessions.filter(({ TranscodingInfo }) => TranscodingInfo).length;
}
