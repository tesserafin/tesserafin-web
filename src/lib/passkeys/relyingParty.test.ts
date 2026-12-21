import { describe, expect, it } from 'vitest';

import {
    allowedOrigins,
    parseOriginList,
    validateOrigin,
    validatePasskeySettings,
    validateRelyingPartyId
} from './relyingParty';

/** The same cases as the server's PasskeyRelyingPartyTests, so the dashboard refuses what the server refuses. */
describe('validateRelyingPartyId', () => {
    it.each(['media.example.org', 'localhost', 'a.b', 'tv-1.home.example'])(
        'accepts %s',
        (rpId) => {
            expect(validateRelyingPartyId(rpId)).toBeNull();
        }
    );

    it.each([
        ['', 'PasskeyDomainRequired'],
        ['  ', 'PasskeyDomainRequired'],
        ['Media.Example.org', 'PasskeyDomainLowerCase'],
        [' media.example.org', 'PasskeyDomainLowerCase'],
        ['192.168.1.20', 'PasskeyDomainNotIp'],
        ['::1', 'PasskeyDomainNotIp'],
        ['[::1]', 'PasskeyDomainNotIp'],
        ['nas', 'PasskeyDomainNotHost'],
        ['https://media.example.org', 'PasskeyDomainNotHost'],
        ['fe80::1', 'PasskeyDomainNotIp'],
        ['media_example.org', 'PasskeyDomainNotHost'],
        ['-bad.example.org', 'PasskeyDomainNotHost']
    ])('refuses %j (%s)', (rpId, key) => {
        expect(validateRelyingPartyId(rpId)?.key).toBe(key);
    });
});

describe('validateOrigin', () => {
    it.each([
        'https://media.example.org',
        'https://media.example.org:8920',
        'https://tv.media.example.org/',
        'HTTPS://MEDIA.EXAMPLE.ORG'
    ])('accepts %s', (origin) => {
        expect(validateOrigin(origin, 'media.example.org')).toBeNull();
    });

    it('accepts http only on localhost', () => {
        expect(validateOrigin('http://localhost:8096', 'localhost')).toBeNull();
        expect(
            validateOrigin('http://media.example.org', 'media.example.org')?.key
        ).toBe('PasskeyOriginNotHttps');
    });

    it.each([
        ['https://media.example.org/web', 'PasskeyOriginNotOrigin'],
        ['media.example.org', 'PasskeyOriginNotOrigin'],
        ['https://evilmedia.example.org', 'PasskeyOriginOffDomain'],
        ['https://192.168.1.20:8920', 'PasskeyOriginOffDomain']
    ])('refuses %s (%s)', (origin, key) => {
        expect(validateOrigin(origin, 'media.example.org')?.key).toBe(key);
    });
});

describe('validatePasskeySettings', () => {
    it('lets passkeys stay off with no domain, and needs one to turn them on', () => {
        expect(
            validatePasskeySettings({ enabled: false, rpId: '', origins: [] })
        ).toEqual([]);
        expect(
            validatePasskeySettings({
                enabled: true,
                rpId: '',
                origins: []
            }).map((e) => e.key)
        ).toEqual(['PasskeyDomainRequired']);
    });

    it('checks a domain kept while off, and every origin', () => {
        expect(
            validatePasskeySettings({
                enabled: false,
                rpId: '10.0.0.1',
                origins: []
            })[0].key
        ).toBe('PasskeyDomainNotIp');
        const errors = validatePasskeySettings({
            enabled: true,
            rpId: 'media.example.org',
            origins: [
                'https://media.example.org:8920',
                'http://media.example.org',
                'https://other.org'
            ]
        });
        expect(errors.map((e) => e.key)).toEqual([
            'PasskeyOriginNotHttps',
            'PasskeyOriginOffDomain'
        ]);
    });
});

describe('allowedOrigins', () => {
    it('is https on the domain without a port unless a list is given', () => {
        expect(
            allowedOrigins({
                enabled: true,
                rpId: 'media.example.org',
                origins: []
            })
        ).toEqual(['https://media.example.org']);
        expect(
            allowedOrigins({ enabled: true, rpId: 'localhost', origins: [] })
        ).toEqual(['http://localhost']);
        expect(
            allowedOrigins({
                enabled: true,
                rpId: 'media.example.org',
                origins: ['https://Media.example.org:8920/']
            })
        ).toEqual(['https://media.example.org:8920']);
    });

    it('reads one origin per line', () => {
        expect(
            parseOriginList(
                ' https://a.example.org \r\n\n https://b.example.org'
            )
        ).toEqual(['https://a.example.org', 'https://b.example.org']);
    });
});
