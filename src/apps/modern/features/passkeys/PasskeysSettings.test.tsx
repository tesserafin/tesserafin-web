// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PasskeySupport } from 'lib/passkeys/webauthn';
import type { TesserafinApi } from 'lib/tesserafin-sdk/client';

import { PasskeysSettings } from './PasskeysSettings';

const passkeysApi = {
    getMyPasskeys: vi.fn(),
    getPasskeyRegistrationOptions: vi.fn(),
    registerPasskey: vi.fn(),
    renameMyPasskey: vi.fn(),
    deleteMyPasskey: vi.fn()
};
const createPasskey = vi.hoisted(() => vi.fn());

vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string, ...args: unknown[]) =>
            args.length ? `${key}(${args.join(',')})` : key
    }
}));
vi.mock('lib/tesserafin-sdk/httpApis', () => ({
    loadPasskeysApi: async () => passkeysApi
}));
vi.mock('lib/passkeys/webauthn', async (importOriginal) => ({
    ...(await importOriginal<typeof import('lib/passkeys/webauthn')>()),
    createPasskey
}));

const PHONE = {
    Id: 'p1',
    Name: 'Alice phone',
    Model: 'iCloud Keychain',
    IsSynced: true,
    CreatedAt: '2026-12-01T10:00:00Z',
    LastUsedAt: '2026-12-20T10:00:00Z',
    LastUsedDeviceName: 'Living room TV'
};

let container: HTMLDivElement;
let root: Root;

async function render(support: PasskeySupport) {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } }
    });
    await act(async () => {
        root.render(
            <QueryClientProvider client={client}>
                <PasskeysSettings
                    api={{ basePath: 'http://server' } as TesserafinApi}
                    support={support}
                />
            </QueryClientProvider>
        );
    });
    await flush();
}

async function flush() {
    for (let i = 0; i < 5; i++) {
        await act(async () => {
            await new Promise((r) => setTimeout(r, 0));
        });
    }
}

const button = (name: string) =>
    [...document.querySelectorAll('button')].find(
        (b) => b.textContent === name || b.getAttribute('aria-label') === name
    ) as HTMLButtonElement;

beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    for (const fn of Object.values(passkeysApi)) fn.mockReset();
    createPasskey.mockReset();
    passkeysApi.getMyPasskeys.mockResolvedValue({ data: [PHONE] });
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    document.body.innerHTML = '';
});

describe('PasskeysSettings', () => {
    it('lists passkeys with their model, sync state and last use, never a key', async () => {
        await render({ kind: 'ready' });
        const item = container.querySelector('[data-rf-passkey="p1"]')!;
        expect(item.textContent).toContain('Alice phone');
        expect(item.textContent).toContain('PasskeySynced');
        expect(item.textContent).toContain('iCloud Keychain');
        expect(item.textContent).toContain('PasskeyLastUsed(');
        expect(item.textContent).toContain('Living room TV');
    });

    it('adds a passkey through the browser and the server ceremony', async () => {
        passkeysApi.getPasskeyRegistrationOptions.mockResolvedValue({
            data: { CeremonyId: 'c1', Options: { challenge: 'x' } }
        });
        createPasskey.mockResolvedValue({ id: 'cred' });
        passkeysApi.registerPasskey.mockResolvedValue({ data: {} });
        await render({ kind: 'ready' });

        await act(async () => button('PasskeyAdd').click());
        await flush();

        expect(createPasskey).toHaveBeenCalledWith({ challenge: 'x' });
        expect(passkeysApi.registerPasskey).toHaveBeenCalledWith({
            registerPasskeyRequest: {
                CeremonyId: 'c1',
                Credential: { id: 'cred' }
            }
        });
        expect(container.querySelector('[role="status"]')?.textContent).toBe(
            'PasskeyAdded'
        );
        expect(passkeysApi.getMyPasskeys).toHaveBeenCalledTimes(2);
    });

    it('says nothing when the person dismisses the browser prompt, and reports real failures', async () => {
        passkeysApi.getPasskeyRegistrationOptions.mockResolvedValue({
            data: { CeremonyId: 'c1', Options: {} }
        });
        createPasskey.mockRejectedValueOnce(
            new DOMException('cancelled', 'NotAllowedError')
        );
        await render({ kind: 'ready' });
        await act(async () => button('PasskeyAdd').click());
        await flush();
        expect(container.querySelector('[role="alert"]')).toBeNull();
        expect(passkeysApi.registerPasskey).not.toHaveBeenCalled();

        createPasskey.mockRejectedValueOnce(new Error('server said no'));
        await act(async () => button('PasskeyAdd').click());
        await flush();
        expect(container.querySelector('[role="alert"]')?.textContent).toBe(
            'PasskeyAddFailed'
        );

        createPasskey.mockRejectedValueOnce(
            new DOMException('excluded', 'InvalidStateError')
        );
        await act(async () => button('PasskeyAdd').click());
        await flush();
        expect(container.querySelector('[role="alert"]')?.textContent).toBe(
            'PasskeyAlreadyOnDevice'
        );
    });

    it('explains the right address instead of offering Add on another host, and still lets people delete', async () => {
        await render({
            kind: 'wrong-host',
            expectedOrigin: 'https://media.example.org',
            currentOrigin: 'http://192.168.1.20:8096'
        });
        expect(container.textContent).toContain(
            'PasskeysWrongHost(https://media.example.org,http://192.168.1.20:8096)'
        );
        expect(button('PasskeyAdd')).toBeUndefined();

        passkeysApi.deleteMyPasskey.mockResolvedValue({});
        await act(async () => button('PasskeyDelete: Alice phone').click());
        expect(passkeysApi.deleteMyPasskey).not.toHaveBeenCalled();
        expect(document.body.textContent).toContain(
            'PasskeyDeleteConfirm(Alice phone)'
        );
        const confirm = [
            ...document.querySelectorAll('[role="dialog"] button')
        ].find((b) => b.textContent === 'Delete') as HTMLButtonElement;
        await act(async () => confirm.click());
        await flush();
        expect(passkeysApi.deleteMyPasskey).toHaveBeenCalledWith({
            passkeyId: 'p1'
        });
    });

    it('renames with the trimmed new name', async () => {
        passkeysApi.renameMyPasskey.mockResolvedValue({});
        await render({ kind: 'ready' });
        await act(async () => button('PasskeyRename: Alice phone').click());
        const input = document.querySelector(
            '[role="dialog"] input'
        ) as HTMLInputElement;
        const setter = Object.getOwnPropertyDescriptor(
            HTMLInputElement.prototype,
            'value'
        )!.set!;
        await act(async () => {
            setter.call(input, '  Work phone ');
            input.dispatchEvent(new Event('input', { bubbles: true }));
        });
        await act(async () =>
            (
                document.querySelector(
                    '[role="dialog"] form'
                ) as HTMLFormElement
            ).requestSubmit()
        );
        await flush();
        expect(passkeysApi.renameMyPasskey).toHaveBeenCalledWith({
            passkeyId: 'p1',
            renamePasskeyRequest: { Name: 'Work phone' }
        });
    });
});
