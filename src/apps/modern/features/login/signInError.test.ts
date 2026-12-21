import { describe, expect, it, vi } from 'vitest';

import { signInErrorMessage } from './signInError';

vi.mock('lib/globalize', () => ({
    default: { translate: (key: string) => key }
}));

describe('signInErrorMessage', () => {
    it.each([
        [401, 'MessageInvalidUser'],
        [403, 'MessageUnauthorizedUser'],
        [429, 'MessageTooManySignInAttempts'],
        [500, 'MessageUnableToConnectToServer']
    ])('maps HTTP %i to %s', (status, key) => {
        expect(signInErrorMessage({ status })).toBe(key);
    });

    it('treats an error without a status as a connection failure', () => {
        expect(signInErrorMessage(new TypeError('Failed to fetch'))).toBe(
            'MessageUnableToConnectToServer'
        );
        expect(signInErrorMessage(undefined)).toBe(
            'MessageUnableToConnectToServer'
        );
    });
});
