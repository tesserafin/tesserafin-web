/** Puts `outside.ts` in place of the modules the page imports. Has to be imported before the page. */
import { vi } from 'vitest';

vi.stubGlobal('__WEBPACK_SERVE__', false);
// The `emby-*` elements are Custom Elements v0, which jsdom does not have.
(document as { registerElement?: unknown }).registerElement ??= () =>
    function RegisteredElement() {};
vi.mock('webcomponents.js/webcomponents-lite', () => ({}));

vi.mock('../../../src/lib/globalize', () => {
    const translate = (key: string, ...args: unknown[]) =>
        args.length ? [key, ...args].join(' ') : key;
    const api = {
        translate,
        translateWithLocale: (key: string, ...args: unknown[]) => ({
            text: translate(key, ...args),
            lang: 'en-us'
        }),
        translateHtml: (html: string) => html,
        getCurrentLocale: () => 'en-us',
        getCurrentDateTimeLocale: () => 'en-us',
        getDefaultLanguage: () => 'en-us',
        getIsRTL: () => false,
        getIsElementRTL: () => false,
        normalizeLocaleName: (culture: string) => culture
    };
    return { ...api, FALLBACK_CULTURE: 'en-us', default: api };
});

vi.mock('../../../src/lib/serverConnections', async () => ({
    ServerConnections: (await import('./outside')).serverConnections,
    ConnectionState: { SignedIn: 'SignedIn' },
    ConnectionMode: { Local: 0, Remote: 1, Manual: 2 }
}));
vi.mock('../../../src/lib/serverConnections/ServerConnections', async () => ({
    default: (await import('./outside')).serverConnections
}));
vi.mock('../../../src/lib/tesserafin-sdk/downloadUrl', async () => {
    const { libraryApi } = await import('./outside');
    return {
        getItemDownloadUrl: (_api: unknown, request: unknown) =>
            (libraryApi.current.getDownloadUrl as (r: unknown) => string)(
                request
            )
    };
});
vi.mock('../../../src/lib/tesserafin-sdk/httpApis', async (importOriginal) => {
    const { libraryApi, userDataApi } = await import('./outside');
    return {
        ...(await importOriginal<
            typeof import('lib/tesserafin-sdk/httpApis')
        >()),
        loadLibraryApi: async () => libraryApi.current,
        loadUserDataApi: async () => userDataApi
    };
});
vi.mock('../../../src/hooks/useApi', () => ({
    useApi: () => ({ api: { axiosInstance: {} }, user: { Id: 'user-1' } })
}));

vi.mock('../../../src/components/playback/playbackmanager', async () => ({
    playbackManager: (await import('./outside')).playbackManager
}));
// Nothing plays here.
vi.mock('../../../src/apps/modern/features/nowPlaying/nowPlaying', () => ({
    getNowPlaying: () => null,
    subscribeNowPlaying: () => () => undefined
}));
vi.mock('../../../src/components/itemContextMenu', async () => ({
    default: (await import('./outside')).itemContextMenu
}));
vi.mock('../../../src/components/confirm/confirm', async () => ({
    default: (await import('./outside')).confirm
}));
vi.mock('../../../src/scripts/fileDownloader', async () => ({
    download: (await import('./outside')).download
}));
vi.mock('../../../src/utils/dashboard', async () => ({
    default: (await import('./outside')).dashboard
}));
vi.mock(
    '../../../src/components/recordingcreator/recordinghelper',
    async () => ({ default: (await import('./outside')).recordingHelper })
);
vi.mock('../../../src/components/router/appRouter', async () => ({
    appRouter: (await import('./outside')).appRouter
}));
vi.mock('../../../src/utils/events', async () => ({
    default: (await import('./outside')).events
}));
vi.mock('../../../src/components/loading/loading', () => ({
    default: { show: vi.fn(), hide: vi.fn() }
}));
vi.mock('../../../src/components/backdrop/backdrop', () => ({
    setBackdrops: vi.fn(),
    clearBackdrop: vi.fn(),
    setBackdropTransparency: vi.fn()
}));
