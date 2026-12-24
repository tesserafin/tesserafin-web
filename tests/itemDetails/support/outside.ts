/**
 * What the Item Details page reaches outside itself: the API clients, the player, the menus. Every
 * call is recorded in {@link calls}, so that a test can say what the page asked for.
 */
import { vi } from 'vitest';

import { SERVER_ID, USER_ID, type FixtureUser } from './items';

export interface Call {
    /** `getItem` for the API, `playbackManager.play` for the rest of the application. */
    target: string;
    args: unknown[];
}

/** Every call since the last mount, in order. */
export const calls: Call[] = [];

const recorded = (target: string, answer: (...args: any[]) => unknown) =>
    vi.fn((...args: unknown[]) => {
        calls.push({ target, args });
        return answer(...args);
    });

const PLAYABLE_TYPES = [
    'Series',
    'Season',
    'MusicAlbum',
    'MusicArtist',
    'Playlist',
    'BoxSet',
    'MusicGenre',
    'Genre'
];

export const playbackManager = {
    canPlay: (item: { Type?: string; MediaType?: string }) =>
        ['Video', 'Audio'].includes(item?.MediaType ?? '') ||
        PLAYABLE_TYPES.includes(item?.Type ?? ''),
    getSupportedCommands: () => ['PlayMediaSource', 'PlayTrailers'],
    play: recorded('playbackManager.play', () => undefined),
    playTrailers: recorded('playbackManager.playTrailers', () => undefined),
    instantMix: recorded('playbackManager.instantMix', () => undefined),
    shuffle: recorded('playbackManager.shuffle', () => undefined)
};

export const itemContextMenu = {
    getCommands: () => Promise.resolve(['delete']),
    show: recorded('itemContextMenu.show', () => Promise.resolve({}))
};

export const confirm = recorded('confirm', () => Promise.resolve());
export const download = recorded('download', () => undefined);
export const dashboard = {
    navigate: recorded('Dashboard.navigate', () => undefined)
};
export const recordingHelper = {
    cancelTimer: recorded('recordingHelper.cancelTimer', () =>
        Promise.resolve()
    ),
    cancelSeriesTimerWithConfirmation: recorded(
        'recordingHelper.cancelSeriesTimerWithConfirmation',
        () => Promise.resolve()
    )
};
export const appRouter = {
    showItem: recorded('appRouter.showItem', () => undefined),
    goHome: recorded('appRouter.goHome', () => undefined),
    getRouteUrl: (item: { Id?: string }) => `#/details?id=${item?.Id ?? ''}`
};
export const events = {
    trigger: recorded('Events.trigger', () => undefined),
    on: () => undefined,
    off: () => undefined
};

/** The user-data mutations run for real, down to the call that leaves the application. */
export const userDataApi = new Proxy(
    {},
    {
        get(_target, member: string) {
            if (member === 'then') return undefined;
            return recorded(`userData.${member}`, () =>
                Promise.resolve({ data: { Played: true, IsFavorite: true } })
            );
        }
    }
);

export const serverConnections = {
    getApiClient: vi.fn(),
    currentApiClient: vi.fn(),
    getTesserafinApi: vi.fn(() => ({}))
};
export const libraryApi: { current: Record<string, unknown> } = {
    current: {}
};

/** The API members that were asked for and have no answer below. */
export const undeclared: string[] = [];

export type Answers = Record<string, unknown>;

/** An API whose calls are recorded, and which throws on a member nobody gave an answer for. */
export const recordingApi = (answers: Answers): Answers =>
    new Proxy(answers, {
        get(target, member) {
            const value = Reflect.get(target, member);
            if (
                typeof member === 'symbol' ||
                member === 'then' ||
                member === 'constructor'
            ) {
                return value;
            }
            if (!(member in target)) {
                undeclared.push(member);
                throw new Error(`no answer for the API member "${member}"`);
            }
            return typeof value === 'function'
                ? recorded(member, value as () => unknown)
                : value;
        }
    });

export interface AnswerOptions {
    item: Record<string, unknown>;
    user: FixtureUser;
    /** The items a list read returns, by the member that reads them. */
    lists?: Record<string, unknown[]>;
}

const list = (items: unknown[] = []) => ({
    Items: items,
    TotalRecordCount: items.length
});

export const apiClientAnswers = ({
    item,
    user,
    lists
}: AnswerOptions): Answers => ({
    getCurrentUserId: () => USER_ID,
    serverId: () => SERVER_ID,
    getCurrentUser: () => Promise.resolve(user),
    getItem: () => Promise.resolve(item),
    getLiveTvSeriesTimer: () => Promise.resolve(item),
    getLiveTvProgram: () => Promise.resolve(item),
    getGenre: () => Promise.resolve(item),
    getMusicGenre: () => Promise.resolve(item),
    getArtist: () => Promise.resolve(item),
    getLiveTvChannel: () =>
        Promise.resolve({
            Id: 'channel-1',
            ServerId: SERVER_ID,
            Type: 'TvChannel'
        }),
    ...Object.fromEntries(
        [
            'getSeasons',
            'getEpisodes',
            'getItems',
            'getSimilarItems',
            'getNextUpEpisodes',
            'getAdditionalVideoParts',
            'getLiveTvPrograms',
            'getLiveTvTimers',
            'getJSON'
        ].map((member) => [
            member,
            () => Promise.resolve(list(lists?.[member]))
        ])
    ),
    getSpecialFeatures: () => Promise.resolve(lists?.getSpecialFeatures ?? []),
    getScaledImageUrl: (id: string) => `image://${id}`,
    getUrl: (path: string) => `https://server.invalid/${path}`,
    ajax: () => Promise.resolve({ Lyrics: [{ Text: 'a lyric line' }] }),
    subscribe: () => () => undefined
});

export const libraryApiAnswers = ({ item, lists }: AnswerOptions): Answers => ({
    getItemCollections: () =>
        Promise.resolve({ data: list(lists?.getItemCollections) }),
    getItem: () => Promise.resolve({ data: item }),
    getDownloadUrl: () => 'https://server.invalid/download'
});
