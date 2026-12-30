import { describe, expect, it } from 'vitest';

import type { ParentalRating, UserPolicy } from 'lib/tesserafin-sdk';

import { hasImpossibleHours, listAges, readPolicy } from './userForm';

const rating = (
    Name: string,
    score?: number,
    subScore: number | null = null
): ParentalRating => ({
    Name,
    RatingScore: score === undefined ? null : { score, subScore }
});

const RATINGS = [
    rating('Unrated'),
    rating('G', 0),
    rating('TV-Y', 0),
    rating('PG-13', 13),
    rating('TV-14', 14, 1)
];

const form = (fields: [string, string][]) => {
    const data = new FormData();
    for (const [name, value] of fields) data.append(name, value);
    return data;
};

describe('listAges', () => {
    it('puts the ratings that mean the same age together, without the unrated ones', () => {
        expect(listAges(RATINGS, {}).ages).toEqual([
            { value: '0', label: 'G / TV-Y' },
            { value: '13', label: 'PG-13' },
            { value: '14.1', label: 'TV-14' }
        ]);
    });

    it.each([
        ['no limit', {}, ''],
        ['the youngest age', { MaxParentalRating: 0 }, '0'],
        [
            'a refined age',
            { MaxParentalRating: 14, MaxParentalSubRating: 1 },
            '14.1'
        ]
    ])('finds %s', (_, policy, expected) => {
        const { ages, current } = listAges(RATINGS, policy);
        expect(current).toBe(expected);
        expect(ages).toHaveLength(3);
    });

    it('keeps an age that the ratings of the country do not have', () => {
        const { ages, current } = listAges(RATINGS, { MaxParentalRating: 12 });
        expect(current).toBe('12');
        expect(ages[0]).toEqual({ value: '12', label: '12' });
    });
});

describe('readPolicy', () => {
    it('takes away every right that is not in the form, and keeps what the page does not show', () => {
        const before: UserPolicy = {
            IsAdministrator: true,
            EnableAllFolders: true,
            EnableContentDeletion: true,
            MaxParentalRating: 13,
            EnableLyricManagement: true,
            EnableAllChannels: true
        };
        expect(readPolicy(form([]), before)).toMatchObject({
            IsAdministrator: false,
            EnableAllFolders: false,
            EnabledFolders: [],
            EnableContentDeletion: false,
            MaxParentalRating: null,
            EnableLyricManagement: true,
            EnableAllChannels: true
        });
    });

    it('reads what was chosen', () => {
        const policy = readPolicy(
            form([
                ['EnabledFolders', 'films'],
                ['EnabledFolders', 'series'],
                ['EnableContentDeletionFromFolders', 'films'],
                ['MaxAge', '14.1'],
                ['BitrateLimit', '2.5'],
                ['MaxActiveSessions', '3'],
                ['LoginAttemptsBeforeLockout', '-1'],
                ['AllowedTags', 'family\r\n\r\n holidays, 2025 \r\nfamily'],
                ['BlockUnratedItems', 'Movie'],
                ['DayOfWeek', 'Weekday'],
                ['StartHour', '17.5'],
                ['EndHour', '20'],
                ['DayOfWeek', 'Weekend'],
                ['StartHour', '9'],
                ['EndHour', '24']
            ]),
            { BlockUnratedItems: ['ChannelContent', 'Series'] }
        );
        expect(policy).toMatchObject({
            EnabledFolders: ['films', 'series'],
            EnableContentDeletionFromFolders: ['films'],
            MaxParentalRating: 14,
            MaxParentalSubRating: 1,
            RemoteClientBitrateLimit: 2_500_000,
            MaxActiveSessions: 3,
            LoginAttemptsBeforeLockout: -1,
            AllowedTags: ['family', 'holidays, 2025'],
            BlockedTags: [],
            // The page does not offer the content of channels
            BlockUnratedItems: ['ChannelContent', 'Movie'],
            AccessSchedules: [
                { DayOfWeek: 'Weekday', StartHour: 17.5, EndHour: 20 },
                { DayOfWeek: 'Weekend', StartHour: 9, EndHour: 24 }
            ]
        });
        expect(hasImpossibleHours(policy)).toBe(false);
    });

    it('lists nothing below what is allowed everywhere', () => {
        const policy = readPolicy(
            form([
                ['EnableAllFolders', 'on'],
                ['EnabledFolders', 'films'],
                ['EnableContentDeletion', 'on'],
                ['EnableContentDeletionFromFolders', 'films'],
                ['EnableAllDevices', 'on'],
                ['EnabledDevices', 'tv']
            ]),
            {}
        );
        expect(policy).toMatchObject({
            EnableAllFolders: true,
            EnabledFolders: [],
            EnableContentDeletion: true,
            EnableContentDeletionFromFolders: [],
            EnableAllDevices: true,
            EnabledDevices: []
        });
    });
});

describe('hasImpossibleHours', () => {
    it.each([
        [8, 8, true],
        [20, 8, true],
        [0, 0.5, false]
    ])('from %s to %s', (StartHour, EndHour, expected) => {
        expect(
            hasImpossibleHours({ AccessSchedules: [{ StartHour, EndHour }] })
        ).toBe(expected);
    });
});
