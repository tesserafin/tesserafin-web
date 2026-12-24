import { describe, expect, it, vi } from 'vitest';

vi.mock('components/itemHelper', () => ({
    default: {
        canIdentify: (user: { Policy: { IsAdministrator: boolean } }) =>
            user.Policy.IsAdministrator
    }
}));
vi.mock('components/playback/playbackmanager', () => ({
    playbackManager: {}
}));
vi.mock('components/apphost', () => ({ appHost: {} }));

import { needsIdentification } from './itemPredicates';

const admin = { Policy: { IsAdministrator: true } } as never;
const member = { Policy: { IsAdministrator: false } } as never;

describe('needsIdentification', () => {
    it.each([
        ['a series without IDs', { Type: 'Series' }, admin, true],
        [
            'a series with an empty ID',
            { Type: 'Series', ProviderIds: { Tmdb: '' } },
            admin,
            true
        ],
        [
            'a matched series',
            { Type: 'Series', ProviderIds: { Tmdb: '4607' } },
            admin,
            false
        ],
        ['a film without IDs', { Type: 'Movie' }, admin, false],
        ['a series seen by a member', { Type: 'Series' }, member, false]
    ])('%s', (_, item, user, expected) => {
        expect(needsIdentification(item as never, user)).toBe(expected);
    });
});
