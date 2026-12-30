import { describe, expect, it } from 'vitest';

import { TICKS_PER_SECOND } from 'constants/time';

import { formatTime, parseTime } from './segmentTime';

const seconds = (value: number) => value * TICKS_PER_SECOND;

describe('a time in an episode', () => {
    it.each([
        ['0:05', 5],
        ['1:05', 65],
        ['1:01:05', 3665]
    ])('reads and writes %s', (text, value) => {
        expect(parseTime(text)).toBe(seconds(value));
        expect(formatTime(seconds(value))).toBe(text);
    });

    it.each(['', 'x', '1:75', '-3', '1:2:3:4', '1.5'])(
        'refuses "%s"',
        (text) => {
            expect(parseTime(text)).toBeNull();
        }
    );
});
