import { beforeEach, describe, expect, it, vi } from 'vitest';

const settings = vi.hoisted(() => new Map<string, string>());
vi.mock('components/layoutManager', () => ({ default: {} }));
vi.mock('scripts/settings/appSettings', () => ({
    default: {
        get: (key: string) => settings.get(key),
        set: (key: string, value: string) => settings.set(key, value)
    }
}));

import { keepDirection, readDirection } from './look';
import { openComic } from './openComic';

const infoOf = (chapter: string, image: number) =>
    `<ComicInfo><Pages><Page Image="${image}" Bookmark="${chapter}"/></Pages></ComicInfo>`;

/** The chapters of a comic of two pages that holds these files too. */
async function chaptersOf(files: Record<string, string>, folder = '') {
    const comic = await openComic({
        names: [...Object.keys(files), `${folder}1.png`, `${folder}2.png`],
        loadText: (name) => Promise.resolve(files[name]),
        loadBlob: () => null
    });
    return comic?.toc?.map(({ label }) => label);
}

describe('what a comic says of its chapters', () => {
    it('is taken from the top of the archive first', async () => {
        const nested = infoOf('Nested', 0);
        expect(
            await chaptersOf({
                'Extras/ComicInfo.xml': nested,
                'ComicInfo.xml': infoOf('Top', 1)
            })
        ).toEqual(['Top']);
        // As the program that packs a folder writes it.
        expect(
            await chaptersOf({ 'Gulls/ComicInfo.xml': nested }, 'Gulls/')
        ).toEqual(['Nested']);
        // Each of several is about its own part.
        expect(
            await chaptersOf({
                'One/ComicInfo.xml': nested,
                'Two/ComicInfo.xml': nested
            })
        ).toEqual([]);
    });

    it('is not followed to a page that is not there', async () => {
        expect(
            await chaptersOf({ 'ComicInfo.xml': infoOf('After the end', 2) })
        ).toEqual([]);
    });
});

describe('the direction of a series', () => {
    beforeEach(() => settings.clear());

    it('is the one that was chosen for it, whatever its name', () => {
        expect(readDirection('constructor')).toBeUndefined();
        keepDirection('constructor', 'rtl');
        expect(readDirection('constructor')).toBe('rtl');
        expect(readDirection('Gulls')).toBeUndefined();
    });
});
