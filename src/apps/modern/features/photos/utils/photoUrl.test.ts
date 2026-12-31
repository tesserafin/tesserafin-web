import { afterEach, describe, expect, it, vi } from 'vitest';

import type { BaseItemDto } from 'lib/tesserafin-sdk';

import { photoUrl } from './photoUrl';

const PHOTO: BaseItemDto = {
    Id: 'photo-1',
    ImageTags: { Primary: 'tag' },
    PrimaryImageAspectRatio: 2
};
const apiClient = {
    getImageUrl: (id: string, options?: Record<string, unknown>) =>
        `${id}?w=${options?.maxWidth}&tag=${options?.tag}`,
    serverId: () => 'server-1'
} as unknown as Parameters<typeof photoUrl>[1];

const widthFor = (width: number, height: number) =>
    Number(
        /w=(\d+)/.exec(photoUrl(PHOTO, apiClient, { width, height }) ?? '')?.[1]
    );

afterEach(() => vi.unstubAllGlobals());

describe('photoUrl', () => {
    it('asks for the next size above the tile', () => {
        vi.stubGlobal('window', { devicePixelRatio: 1 });
        expect(widthFor(300, 150)).toBe(320);
        expect(widthFor(330, 165)).toBe(480);
    });

    it('counts what the tile cuts off', () => {
        vi.stubGlobal('window', { devicePixelRatio: 1 });
        // Twice as wide as high, it covers 300 x 300 with 600 x 300.
        expect(widthFor(300, 300)).toBe(720);
    });

    it('follows a fine screen, up to twice the points', () => {
        vi.stubGlobal('window', { devicePixelRatio: 3 });
        expect(widthFor(300, 150)).toBe(720);
        expect(widthFor(1000, 500)).toBe(2560);
        expect(widthFor(4000, 2000)).toBe(2560);
    });

    it('has none for what has no picture', () => {
        expect(
            photoUrl({ Id: 'photo-2' }, apiClient, { width: 1, height: 1 })
        ).toBeUndefined();
    });
});
