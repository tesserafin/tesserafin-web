import { describe, expect, it } from 'vitest';

import { homeAddress } from './homeAddress';

describe('homeAddress', () => {
    it('is the one this browser uses, when it runs on another machine', () => {
        expect(
            homeAddress('http://nas.home:8096', 'http://192.168.1.20:8096')
        ).toBe('http://nas.home:8096');
    });

    it.each(['http://localhost.example.org', 'http://127.example.org'])(
        'keeps %s, which only starts like the name of this machine',
        (opened) => {
            expect(homeAddress(opened)).toBe(opened);
        }
    );

    it.each([
        'http://localhost:8096',
        'http://tesserafin.localhost:8096',
        'http://127.0.0.1:8096',
        'http://0.0.0.0:8096',
        'http://[::]:8096',
        'http://[::1]:8096'
    ])('is the one of the server when this browser uses %s', (opened) => {
        expect(homeAddress(opened, 'http://192.168.1.20:8096')).toBe(
            'http://192.168.1.20:8096'
        );
    });

    it.each([
        undefined,
        null,
        'http://127.0.0.1:8096',
        'http://172.19.0.2:8096',
        '192.168.1.20:8096',
        'nas:8096'
    ])('is not said when the server only gives %s', (own) => {
        expect(homeAddress('http://localhost:8096', own)).toBeUndefined();
    });
});
