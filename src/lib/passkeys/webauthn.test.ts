import { describe, expect, it } from 'vitest';

import {
    base64UrlToBuffer,
    bufferToBase64Url,
    isPasskeyCancel,
    parseCreationOptions,
    parseRequestOptions,
    passkeySupport
} from './webauthn';

const ON = {
    PasskeysEnabled: true,
    PasskeyRelyingPartyId: 'media.example.org'
};
const env = (
    over: Partial<{
        hostname: string;
        origin: string;
        isSecureContext: boolean;
        hasWebAuthn: boolean;
    }> = {}
) => ({
    hostname: 'media.example.org',
    origin: 'https://media.example.org',
    isSecureContext: true,
    hasWebAuthn: true,
    ...over
});

describe('passkeySupport', () => {
    it('is off when the server has passkeys off or no domain', () => {
        expect(passkeySupport(undefined, env())).toEqual({ kind: 'off' });
        expect(
            passkeySupport(
                {
                    PasskeysEnabled: false,
                    PasskeyRelyingPartyId: 'media.example.org'
                },
                env()
            )
        ).toEqual({ kind: 'off' });
        expect(
            passkeySupport(
                { PasskeysEnabled: true, PasskeyRelyingPartyId: null },
                env()
            )
        ).toEqual({ kind: 'off' });
    });

    it('is ready on the domain of the server only', () => {
        expect(passkeySupport(ON, env())).toEqual({ kind: 'ready' });
        expect(
            passkeySupport(ON, env({ hostname: 'Media.Example.org' }))
        ).toEqual({ kind: 'ready' });
        expect(
            passkeySupport(ON, env({ hostname: 'tv.media.example.org' })).kind
        ).toBe('wrong-host');
        expect(
            passkeySupport(
                { PasskeysEnabled: true, PasskeyRelyingPartyId: 'localhost' },
                env({ hostname: 'localhost' })
            )
        ).toEqual({ kind: 'ready' });
    });

    it('explains a LAN address instead of offering a button that fails', () => {
        expect(
            passkeySupport(
                ON,
                env({
                    hostname: '192.168.1.20',
                    origin: 'http://192.168.1.20:8096',
                    isSecureContext: false
                })
            )
        ).toEqual({
            kind: 'unsupported',
            expectedOrigin: 'https://media.example.org'
        });
        expect(
            passkeySupport(
                ON,
                env({ hostname: 'nas.lan', origin: 'https://nas.lan' })
            )
        ).toEqual({
            kind: 'wrong-host',
            expectedOrigin: 'https://media.example.org',
            currentOrigin: 'https://nas.lan'
        });
        expect(
            passkeySupport(ON, env({ hostname: 'evilmedia.example.org' })).kind
        ).toBe('wrong-host');
        expect(passkeySupport(ON, env({ hasWebAuthn: false })).kind).toBe(
            'unsupported'
        );
    });
});

describe('base64url', () => {
    it('round-trips bytes without padding or url-unsafe characters', () => {
        const bytes = new Uint8Array([0, 251, 255, 62, 63, 1]);
        const text = bufferToBase64Url(bytes);
        expect(text).not.toMatch(/[+/=]/);
        expect(new Uint8Array(base64UrlToBuffer(text))).toEqual(bytes);
    });
});

describe('option parsing fallback', () => {
    it('turns the base64url fields browsers need as bytes into buffers', () => {
        const creation = parseCreationOptions({
            challenge: 'AAEC',
            rp: { id: 'media.example.org', name: 'Server' },
            user: { id: 'AwQF', name: 'alice', displayName: 'alice' },
            excludeCredentials: [{ type: 'public-key', id: 'BgcI' }],
            pubKeyCredParams: [{ type: 'public-key', alg: -7 }]
        });
        expect(new Uint8Array(creation.challenge as ArrayBuffer)).toEqual(
            new Uint8Array([0, 1, 2])
        );
        expect(new Uint8Array(creation.user.id as ArrayBuffer)).toEqual(
            new Uint8Array([3, 4, 5])
        );
        expect(
            new Uint8Array(creation.excludeCredentials?.[0].id as ArrayBuffer)
        ).toEqual(new Uint8Array([6, 7, 8]));
        expect(creation.rp.id).toBe('media.example.org');

        const request = parseRequestOptions({
            challenge: 'AAEC',
            rpId: 'media.example.org',
            userVerification: 'required'
        });
        expect(new Uint8Array(request.challenge as ArrayBuffer)).toEqual(
            new Uint8Array([0, 1, 2])
        );
        expect(request.userVerification).toBe('required');
        expect(request.allowCredentials).toBeUndefined();
    });
});

describe('isPasskeyCancel', () => {
    it('treats a dismissed prompt as nothing to report, and anything else as an error', () => {
        expect(isPasskeyCancel(new DOMException('no', 'NotAllowedError'))).toBe(
            true
        );
        expect(isPasskeyCancel(new DOMException('no', 'AbortError'))).toBe(
            true
        );
        expect(
            isPasskeyCancel(new DOMException('no', 'InvalidStateError'))
        ).toBe(false);
        expect(isPasskeyCancel(new Error('boom'))).toBe(false);
    });
});
