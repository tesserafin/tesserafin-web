import { describe, expect, it, vi } from 'vitest';

vi.mock('lib/globalize', () => ({ default: { translate: (k: string) => k } }));

import { nearestAddress } from './useDashboardDestinations';

describe('where one is in the dashboard', () => {
    it.each([
        ['/dashboard', ''],
        ['/dashboard/users', '/users'],
        ['/dashboard/users/1/profile', '/users'],
        ['/dashboard/libraries/metadata', '/libraries/metadata'],
        ['/dashboard/livetv/recordings', '/livetv/recordings'],
        ['/dashboard/unknown', undefined]
    ])('%s is %s', (pathname, address) => {
        expect(nearestAddress(pathname)).toBe(address);
    });
});
