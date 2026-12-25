import type { DataRouter, Location, RouterState } from 'react-router-dom';

import { takeArtwork } from './artworkMotion';
import { rememberPosition } from './pagePosition';

/** How the page being opened relates to the one being left; `player`: one of them is the player. */
export type NavigationMotion = 'forward' | 'back' | 'lateral' | 'player';

/** Destinations of the navigation. Every other page is opened from the content of one of them. */
const TOP_LEVEL_PAGES: ReadonlySet<string> = new Set([
    'home',
    'favorites',
    'watchlist',
    'library',
    'movies',
    'tv',
    'music',
    'musicvideos',
    'homevideos',
    'books',
    'boxsets',
    'playlists',
    'mixed',
    'livetv',
    'contentpacks',
    'search',
    'queue',
    'mypreferencesmenu',
    'login',
    'selectserver'
]);

const PLAYER = '/video';

type Address = Pick<Location, 'pathname' | 'search'>;

const segments = (pathname: string) => pathname.split('/').filter(Boolean);

const isTopLevel = ({ pathname }: Address) => {
    const [page = 'home', item] = segments(pathname);
    // A library is a destination of its own; a content pack is opened from the list of packs.
    return TOP_LEVEL_PAGES.has(page) && !(page === 'contentpacks' && item);
};

/**
 * Two addresses with the same key show the same page: another tab, filter or sort order keeps the
 * page mounted, and moves nothing.
 */
export function pageKey({ pathname, search }: Address): string {
    const [page = 'home', item = ''] = segments(pathname);
    const params = new URLSearchParams(search);
    return [page, item, params.get('id') ?? params.get('topParentId')].join(
        '/'
    );
}

/** `delta` is how far the browser history moved; a new entry has none. */
export function navigationMotion(
    from: Address,
    to: Address,
    delta: number | undefined
): NavigationMotion {
    if (from.pathname === PLAYER || to.pathname === PLAYER) return 'player';
    if (isTopLevel(from) && isTopLevel(to)) return 'lateral';
    if (delta !== undefined) return delta < 0 ? 'back' : 'forward';
    return isTopLevel(to) ? 'lateral' : 'forward';
}

/** React Router only numbers the entries it creates, not that of a native hash link; a browser, all. */
const historyIndex = (): number | undefined =>
    window.navigation?.currentEntry?.index ?? window.history.state?.idx;

let latest: NavigationMotion | undefined;

/** Which way the last page change went; nothing before the first one. */
export const latestMotion = () => latest;

type Notify = Parameters<DataRouter['subscribe']>[0];

/**
 * The router `RouterProvider` listens to. React renders what happens inside `popstate` at once, and
 * then animates nothing: Back, Forward and native hash links reach it just after the event instead.
 */
export function withPageMotion(router: DataRouter): DataRouter {
    const subscribe = (notify: Notify) => {
        let location = router.state.location;
        let index = historyIndex();
        let waiting: Parameters<Notify>[] | undefined;

        const track = (state: RouterState) => {
            const from = location;
            const fromIndex = index;
            if (state.location === from) return;
            location = state.location;
            index = historyIndex();
            rememberPosition();
            if (pageKey(from) === pageKey(location)) return;
            const isMove =
                state.historyAction === 'POP' &&
                index !== undefined &&
                fromIndex !== undefined;
            latest = navigationMotion(
                from,
                location,
                isMove ? index! - fromIndex! : undefined
            );
            takeArtwork(from, location, latest === 'player');
        };

        const deliver = (...update: Parameters<Notify>) => {
            track(update[0]);
            notify(...update);
        };

        return router.subscribe((...update) => {
            if (waiting) {
                waiting.push(update);
            } else if (window.event?.type === 'popstate') {
                waiting = [update];
                setTimeout(() => {
                    const updates = waiting ?? [];
                    waiting = undefined;
                    for (const late of updates) deliver(...late);
                });
            } else {
                deliver(...update);
            }
        });
    };

    return Object.create(router, { subscribe: { value: subscribe } });
}
