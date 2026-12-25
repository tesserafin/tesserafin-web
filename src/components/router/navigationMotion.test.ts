// @vitest-environment jsdom
import { createHashRouter, type DataRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    latestMotion,
    navigationMotion,
    pageKey,
    withPageMotion
} from './navigationMotion';

const at = (address: string) => {
    const [pathname, search = ''] = address.split('?');
    return { pathname, search: search && `?${search}` };
};

describe('navigationMotion', () => {
    it.each([
        ['/details?id=1', '/video', undefined],
        ['/video', '/details?id=1', -1]
    ])('%s to %s is about the player', (from, to, delta) => {
        expect(navigationMotion(at(from), at(to), delta)).toBe('player');
    });
});

describe('pageKey', () => {
    it.each([
        ['/library/films/browse', '/library/films/genres'],
        ['/library/films?sort=name', '/library/films?sort=year'],
        ['/', '/home'],
        ['/movies?topParentId=1&tab=0', '/movies?topParentId=1&tab=2']
    ])('%s and %s are one page', (one, other) => {
        expect(pageKey(at(one))).toBe(pageKey(at(other)));
    });

    it.each([
        ['/library/films', '/library/series'],
        ['/details?id=1', '/details?id=2'],
        ['/movies?topParentId=1', '/movies?topParentId=2'],
        ['/home', '/favorites'],
        ['/home', '/search']
    ])('%s and %s are two', (one, other) => {
        expect(pageKey(at(one))).not.toBe(pageKey(at(other)));
    });
});

describe('navigationMotion', () => {
    it.each([
        ['/home', '/details?id=1', undefined, 'forward'],
        ['/details?id=1', '/details?id=2', undefined, 'forward'],
        ['/contentpacks', '/contentpacks/1', undefined, 'forward'],
        ['/details?id=1', '/home', -1, 'back'],
        ['/home', '/details?id=1', 1, 'forward'],
        // Between destinations of the navigation there is no depth, whatever the history says.
        ['/home', '/library/films', undefined, 'lateral'],
        ['/home', '/watchlist', undefined, 'lateral'],
        ['/library/films', '/home', -1, 'lateral'],
        ['/details?id=1', '/home', undefined, 'lateral']
    ])('%s to %s (%s) goes %s', (from, to, delta, motion) => {
        expect(navigationMotion(at(from), at(to), delta)).toBe(motion);
    });
});

describe('withPageMotion', () => {
    let router: DataRouter;

    afterEach(() => {
        router.dispose();
        window.location.hash = '';
    });

    it('tells which way each page change goes, Back and Forward included', async () => {
        router = createHashRouter([{ path: '/*', element: null }]);
        const seen: string[] = [];
        const duringPopstate = vi.fn();
        withPageMotion(router).subscribe(({ location }) => {
            if (window.event?.type === 'popstate') duringPopstate();
            seen.push(`${location.pathname} ${latestMotion()}`);
        });
        const last = async (entry: string) =>
            vi.waitFor(() => expect(seen.at(-1)).toBe(entry));

        await router.navigate('/home');
        await router.navigate('/details?id=1');
        await last('/details forward');
        window.history.back();
        await last('/home back');
        window.history.forward();
        await last('/details forward');
        await router.navigate('/search');
        await last('/search lateral');

        // React animates nothing that it renders inside `popstate`.
        expect(duringPopstate).not.toHaveBeenCalled();
    });

    it('knows its way back from the entry of a native link, which has no number', async () => {
        let index = 0;
        vi.stubGlobal('navigation', {
            get currentEntry() {
                return { index };
            }
        });
        router = createHashRouter([{ path: '/*', element: null }]);
        const seen: string[] = [];
        withPageMotion(router).subscribe(({ location }) =>
            seen.push(`${location.pathname} ${latestMotion()}`)
        );
        const last = async (entry: string) =>
            vi.waitFor(() => expect(seen.at(-1)).toBe(entry));

        await router.navigate('/details?id=1');
        index = 1;
        window.location.hash = '#/person?id=2';
        await last('/person forward');
        index = 0;
        window.history.back();
        await last('/details back');
        vi.unstubAllGlobals();
    });

    it('keeps the direction while the page stays the same', async () => {
        router = createHashRouter([{ path: '/*', element: null }]);
        withPageMotion(router).subscribe(() => undefined);
        await router.navigate('/home');
        await router.navigate('/details?id=1');
        await router.navigate('/details?id=1&tab=2');
        expect(latestMotion()).toBe('forward');
    });
});
