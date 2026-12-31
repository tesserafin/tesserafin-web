import { describe, expect, it } from 'vitest';

import { arrangeTiles, type Tile, type WallArrangement } from './arrangeTiles';

// A telephone held both ways, a camera, a panorama, a square, and one that does not say.
const RATIOS = Array.from(
    { length: 60 },
    (_, index) => [4 / 3, 3 / 4, 3 / 2, 5, 1, undefined, 2 / 3][index % 7]
);

const overlaps = (a: Tile, b: Tile) =>
    a.left < b.left + b.width - 0.01 &&
    b.left < a.left + a.width - 0.01 &&
    a.top < b.top + b.height - 0.01 &&
    b.top < a.top + a.height - 0.01;

describe.each<WallArrangement>(['mosaic', 'masonry', 'rows'])(
    'a wall in %s',
    (arrangement) => {
        it.each([320, 768, 1280, 3840])(
            'holds every photo once in a width of %i',
            (width) => {
                const { tiles, height } = arrangeTiles(
                    arrangement,
                    RATIOS,
                    width
                );

                expect(tiles).toHaveLength(RATIOS.length);
                for (const [index, tile] of tiles.entries()) {
                    expect(tile.left).toBeGreaterThanOrEqual(0);
                    expect(tile.left + tile.width).toBeLessThanOrEqual(
                        width + 0.01
                    );
                    expect(tile.top + tile.height).toBeLessThanOrEqual(
                        height + 0.01
                    );
                    expect(
                        tiles
                            .slice(index + 1)
                            .some((other) => overlaps(tile, other))
                    ).toBe(false);
                }
                expect(
                    Math.max(...tiles.map((tile) => tile.top + tile.height))
                ).toBe(height);
            }
        );

        it('moves nothing when more photos come, but in the last row', () => {
            const before = arrangeTiles(arrangement, RATIOS.slice(0, 30), 1280);
            const after = arrangeTiles(arrangement, RATIOS, 1280);
            const lastTop = before.tiles[29].top;

            const settled = before.tiles.filter(({ top }) => top < lastTop);
            expect(settled.length).toBeGreaterThan(15);
            expect(after.tiles.slice(0, settled.length)).toEqual(settled);
        });

        it('is empty without photos, or before it has a width', () => {
            expect(arrangeTiles(arrangement, [], 1280).height).toBe(0);
            expect(arrangeTiles(arrangement, RATIOS, 0).tiles).toEqual([]);
        });
    }
);

describe('the mosaic', () => {
    it('has no hole above its lower edge', () => {
        const { tiles, height } = arrangeTiles('mosaic', RATIOS, 1280);
        const lowestEdge = Math.min(
            ...Array.from({ length: 6 }, (_, column) =>
                Math.max(
                    ...tiles
                        .filter(
                            ({ left, width }) =>
                                left <= column * 214 + 100 &&
                                left + width >= column * 214 + 100
                        )
                        .map((tile) => tile.top + tile.height)
                )
            )
        );
        const covered = tiles
            .map((tile) => ({
                ...tile,
                height: Math.min(tile.height, lowestEdge - tile.top)
            }))
            .filter((tile) => tile.height > 0)
            .reduce(
                (sum, tile) => sum + (tile.width + 6) * (tile.height + 6),
                0
            );

        expect(height).toBeGreaterThan(lowestEdge - 1);
        expect(covered).toBeCloseTo(1286 * (lowestEdge + 6), 0);
    });

    it('starts with a large photo, and has others now and then', () => {
        const { tiles } = arrangeTiles('mosaic', new Array(20).fill(1.5), 1280);
        const large = tiles.flatMap(({ width }, index) =>
            width > 300 ? [index] : []
        );

        expect(large[0]).toBe(0);
        expect(large.length).toBeGreaterThan(1);
        expect(large[1]).toBeGreaterThanOrEqual(6);
    });
});

describe('masonry and rows', () => {
    it.each<WallArrangement>(['masonry', 'rows'])(
        'show whole photos in %s',
        (arrangement) => {
            const { tiles } = arrangeTiles(arrangement, [1.5, 0.75, 1], 1280);

            expect(
                tiles.map(({ width, height }) =>
                    Math.round((width / height) * 100)
                )
            ).toEqual([150, 75, 100]);
        }
    );

    it('fill each row but the last one', () => {
        const { tiles } = arrangeTiles('rows', RATIOS, 1280);
        const tops = [...new Set(tiles.map(({ top }) => top))];

        for (const top of tops.slice(0, -1)) {
            const last = tiles.filter((tile) => tile.top === top).at(-1);
            expect((last?.left ?? 0) + (last?.width ?? 0)).toBeCloseTo(1280, 3);
        }
    });
});
