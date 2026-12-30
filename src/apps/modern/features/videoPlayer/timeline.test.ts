import { describe, expect, it, vi } from 'vitest';

vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string) => key,
        getCurrentDateTimeLocale: () => 'en-GB'
    }
}));

import type { ItemDto } from 'types/base/models/item-dto';

import {
    bestPreview,
    chapterAt,
    isNearEnd,
    isToTheEnd,
    loadedOf,
    placeOf,
    positionAt,
    spanOf,
    tileAt,
    timeAt
} from './timeline';

const SECOND = 1e7;
const MINUTE = 60 * SECOND;
const played = (position: number, duration = 60 * MINUTE) => ({
    position,
    duration,
    buffered: [{ start: 0, end: 30 * MINUTE }],
    startedAt: 0
});

describe('a film', () => {
    const span = spanOf(played(0));

    it('goes from its beginning to its end', () => {
        expect(placeOf(span, 15 * MINUTE)).toBe(0.25);
        expect(positionAt(span, 0.25)).toBe(15 * MINUTE);
        expect(timeAt(span, 15 * MINUTE, 0)).toBe('15:00');
    });

    it('says what is loaded around the position, not elsewhere', () => {
        expect(loadedOf(span, played(MINUTE))).toEqual({ from: 0, to: 0.5 });
        expect(loadedOf(span, played(40 * MINUTE))).toEqual({ from: 0, to: 0 });
    });

    it('without a duration has no place', () => {
        const endless = spanOf(played(MINUTE, 0));
        expect(placeOf(endless, MINUTE)).toBe(0);
        expect(timeAt(endless, MINUTE, 0)).toBe('');
    });
});

it('a programme goes along the clock, from before one began to watch', () => {
    const start = Date.parse('2026-12-25T20:00:00Z');
    const program = {
        StartDate: '2026-12-25T20:00:00.0000000Z',
        EndDate: '2026-12-25T21:00:00.0000000Z'
    } as ItemDto;
    const watched = {
        ...played(5 * MINUTE, 0),
        startedAt: (start + 25 * 60_000) * 1e4
    };
    const span = spanOf(watched, program);
    expect(placeOf(span, watched.position)).toBe(0.5);
    expect(positionAt(span, 0)).toBe(-25 * MINUTE);
});

it('finds the chapter of a moment', () => {
    const chapters = [
        { StartPositionTicks: 0, Name: 'One' },
        { StartPositionTicks: MINUTE, Name: 'Two' }
    ];
    expect(chapterAt(chapters, MINUTE + 1)).toEqual({
        chapter: chapters[1],
        index: 1
    });
    expect(chapterAt([], MINUTE)).toBeNull();
});

it('takes the widest pictures that are not too wide, else the smallest', () => {
    const sizes = {
        640: { Width: 640 },
        320: { Width: 320 },
        160: { Width: 160 }
    };
    expect(bestPreview(sizes, 400)?.Width).toBe(320);
    expect(bestPreview(sizes, 100)?.Width).toBe(160);
    expect(bestPreview(undefined, 400)).toBeNull();
});

it('finds the picture of a moment on its sheet', () => {
    const info = {
        Width: 320,
        Height: 180,
        TileWidth: 10,
        TileHeight: 10,
        Interval: 10_000
    };
    expect(tileAt(info, 1230 * SECOND)).toEqual({ sheet: 1, x: 960, y: 360 });
});

it.each([
    ['in the last thirty seconds of an episode', 30, 29, 'Episode', true],
    ['later for a longer one', 45, 34, 'Episode', true],
    ['not before', 30, 31, 'Episode', false],
    ['not at the very end', 30, 19, 'Episode', false],
    ['not for a short one', 9, 25, 'Episode', false],
    ['not for a film', 90, 25, 'Movie', false]
])('says what follows %s', (_, minutes, left, Type, expected) => {
    const duration = minutes * MINUTE;
    expect(
        isNearEnd(
            { Type } as ItemDto,
            played(duration - left * SECOND, duration)
        )
    ).toBe(expected);
});

describe('isToTheEnd', () => {
    const to = (end: number | undefined, duration: number) =>
        isToTheEnd({ EndTicks: end }, { duration });

    it('leaves out a scene after the credits', () => {
        expect(to(60 * MINUTE - 4 * SECOND, 60 * MINUTE)).toBe(true);
        expect(to(60 * MINUTE - 30 * SECOND, 60 * MINUTE)).toBe(false);
    });

    it('does not guess an end that nobody gave', () => {
        expect(to(undefined, 4 * SECOND)).toBe(false);
        expect(to(4 * SECOND, 0)).toBe(false);
    });
});
