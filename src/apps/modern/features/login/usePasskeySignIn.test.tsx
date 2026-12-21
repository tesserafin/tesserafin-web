// @vitest-environment jsdom
import React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ApiClient } from 'lib/tesserafin-sdk/sessionClient';

import { usePasskeySignIn } from './usePasskeySignIn';

const webauthn = vi.hoisted(() => ({
    getPasskey: vi.fn(),
    isAutofillAvailable: vi.fn(),
    support: 'ready'
}));
vi.mock('lib/passkeys/webauthn', async (importOriginal) => ({
    ...(await importOriginal<typeof import('lib/passkeys/webauthn')>()),
    getPasskey: webauthn.getPasskey,
    isAutofillAvailable: webauthn.isAutofillAvailable,
    passkeySupport: () => ({ kind: webauthn.support })
}));

const RESULT = { AccessToken: 'token', User: { Id: 'user' } };
const cancel = () => new DOMException('dismissed', 'NotAllowedError');

let container: HTMLDivElement;
let root: Root;
let hook: ReturnType<typeof usePasskeySignIn>;
let client: {
    getPublicSystemInfo: ReturnType<typeof vi.fn>;
    getPasskeySignInOptions: ReturnType<typeof vi.fn>;
    authenticateWithPasskey: ReturnType<typeof vi.fn>;
};
let onAuthenticated: ReturnType<typeof vi.fn<(result: unknown) => void>>;
let onError: ReturnType<typeof vi.fn<(error: unknown) => void>>;

const Harness = ({ wanted = true }: { wanted?: boolean }) => {
    hook = usePasskeySignIn(
        client as unknown as ApiClient,
        onAuthenticated,
        onError,
        wanted
    );
    return null;
};

const flush = async () => {
    for (let i = 0; i < 6; i++) {
        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 0));
        });
    }
};

const mount = async (wanted = true) => {
    await act(async () => root.render(<Harness wanted={wanted} />));
    await flush();
};

beforeEach(() => {
    container = document.createElement('div');
    root = createRoot(container);
    webauthn.support = 'ready';
    webauthn.getPasskey.mockReset();
    webauthn.isAutofillAvailable.mockReset().mockResolvedValue(false);
    client = {
        getPublicSystemInfo: vi.fn().mockResolvedValue({}),
        getPasskeySignInOptions: vi.fn().mockResolvedValue({
            CeremonyId: 'c1',
            Options: { challenge: 'x' }
        }),
        authenticateWithPasskey: vi.fn().mockResolvedValue(RESULT)
    };
    onAuthenticated = vi.fn<(result: unknown) => void>();
    onError = vi.fn<(error: unknown) => void>();
});

afterEach(() => {
    act(() => root.unmount());
});

describe('usePasskeySignIn', () => {
    it('is not offered when passkeys cannot work on this page', async () => {
        webauthn.support = 'wrong-host';
        webauthn.isAutofillAvailable.mockResolvedValue(true);
        await mount();
        expect(hook.available).toBe(false);
        expect(hook.autofill).toBe(false);
        expect(webauthn.getPasskey).not.toHaveBeenCalled();
    });

    it('signs in from the button through the ceremony and the session client', async () => {
        webauthn.getPasskey.mockResolvedValue({ id: 'cred' });
        await mount();
        expect(hook.available).toBe(true);

        await act(async () => hook.signIn());
        await flush();

        expect(webauthn.getPasskey).toHaveBeenCalledWith(
            { challenge: 'x' },
            expect.objectContaining({ conditional: false })
        );
        expect(client.authenticateWithPasskey).toHaveBeenCalledWith('c1', {
            id: 'cred'
        });
        expect(onAuthenticated).toHaveBeenCalledWith(RESULT);
        expect(onError).not.toHaveBeenCalled();
    });

    it('stays silent when the prompt is dismissed, and reports a refused passkey', async () => {
        webauthn.getPasskey.mockRejectedValueOnce(cancel());
        await mount();
        await act(async () => hook.signIn());
        await flush();
        expect(onError).not.toHaveBeenCalled();

        webauthn.getPasskey.mockResolvedValueOnce({ id: 'cred' });
        const refused = Object.assign(new Error('refused'), { status: 401 });
        client.authenticateWithPasskey.mockRejectedValueOnce(refused);
        await act(async () => hook.signIn());
        await flush();
        expect(onError).toHaveBeenCalledWith(refused);
        expect(onAuthenticated).not.toHaveBeenCalled();
    });

    it('keeps one autofill request open, and the button cancels it first', async () => {
        webauthn.isAutofillAvailable.mockResolvedValue(true);
        const signals: AbortSignal[] = [];
        let autofillOpenWhenPrompted: boolean | undefined;
        webauthn.getPasskey.mockImplementation(
            (_options, { conditional, signal }) => {
                signals.push(signal);
                if (!conditional) {
                    autofillOpenWhenPrompted = !signals[0].aborted;
                    return Promise.reject(cancel());
                }
                return new Promise((_resolve, reject) =>
                    signal.addEventListener('abort', () =>
                        reject(new DOMException('aborted', 'AbortError'))
                    )
                );
            }
        );
        await mount();
        expect(hook.autofill).toBe(true);
        expect(webauthn.getPasskey).toHaveBeenCalledTimes(1);
        expect(webauthn.getPasskey.mock.calls[0][1].conditional).toBe(true);

        await act(async () => hook.signIn());
        await flush();

        // Cancelled before the prompt opens: a browser runs one request at a time.
        expect(autofillOpenWhenPrompted).toBe(false);
        expect(webauthn.getPasskey.mock.calls[1][1].conditional).toBe(false);
        // Autofill is offered again after the button's request ended.
        expect(webauthn.getPasskey).toHaveBeenCalledTimes(3);
        expect(webauthn.getPasskey.mock.calls[2][1].conditional).toBe(true);
        expect(onError).not.toHaveBeenCalled();
    });

    it('does not loop or report when autofill cannot start', async () => {
        webauthn.isAutofillAvailable.mockResolvedValue(true);
        client.getPasskeySignInOptions.mockRejectedValue(new Error('down'));
        await mount();
        expect(client.getPasskeySignInOptions).toHaveBeenCalledTimes(1);
        expect(onError).not.toHaveBeenCalled();
    });

    it('opens autofill only while the form wants it', async () => {
        webauthn.isAutofillAvailable.mockResolvedValue(true);
        webauthn.getPasskey.mockReturnValue(new Promise(() => undefined));
        await mount(false);
        expect(webauthn.getPasskey).not.toHaveBeenCalled();
    });
});
