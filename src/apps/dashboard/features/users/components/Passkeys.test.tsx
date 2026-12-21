// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Passkeys from './Passkeys';

const passkeysApi = {
    getUserPasskeys: vi.fn(),
    revokeUserPasskey: vi.fn(),
    revokeAllUserPasskeys: vi.fn()
};

vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string, ...args: unknown[]) =>
            args.length ? `${key}(${args.join('|')})` : key
    }
}));
const API = vi.hoisted(() => ({ api: { basePath: 'http://server' } }));
vi.mock('hooks/useApi', () => ({ useApi: () => API }));
vi.mock('lib/tesserafin-sdk/httpApis', () => ({
    loadPasskeysApi: async () => passkeysApi
}));

const PHONE = {
    Id: 'p1',
    Name: 'Phone',
    Model: 'Google Password Manager',
    IsSynced: true,
    CreatedAt: '2026-12-01T10:00:00Z'
};
const KEY = {
    Id: 'p2',
    Name: 'Security key',
    IsSynced: false,
    CreatedAt: '2026-12-02T10:00:00Z'
};

let container: HTMLDivElement;
let root: Root;

const flush = async () => {
    for (let i = 0; i < 5; i++) {
        await act(async () => {
            await new Promise((r) => setTimeout(r, 0));
        });
    }
};

const render = async () => {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } }
    });
    await act(async () =>
        root.render(
            <QueryClientProvider client={client}>
                <Passkeys userId='u1' userName='Alice' />
            </QueryClientProvider>
        )
    );
    await flush();
};

const buttonIn = (scope: ParentNode, text: string) =>
    [...scope.querySelectorAll('button')].find(
        (b) => b.textContent === text || b.getAttribute('aria-label') === text
    ) as HTMLButtonElement;

beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    for (const fn of Object.values(passkeysApi)) fn.mockReset();
    passkeysApi.getUserPasskeys.mockResolvedValue({ data: [PHONE, KEY] });
    passkeysApi.revokeUserPasskey.mockResolvedValue({});
    passkeysApi.revokeAllUserPasskeys.mockResolvedValue({});
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    document.body.innerHTML = '';
});

describe('dashboard user Passkeys', () => {
    it("lists the user's passkeys", async () => {
        await render();
        expect(passkeysApi.getUserPasskeys).toHaveBeenCalledWith(
            { userId: 'u1' },
            expect.anything()
        );
        expect(
            container.querySelector('[data-rf-passkey="p1"]')?.textContent
        ).toContain('Google Password Manager');
        expect(
            container.querySelector('[data-rf-passkey="p2"]')?.textContent
        ).toContain('Security key');
    });

    it('revokes one passkey only after confirming', async () => {
        await render();
        await act(async () =>
            buttonIn(container, 'PasskeyRevoke: Phone').click()
        );
        expect(passkeysApi.revokeUserPasskey).not.toHaveBeenCalled();
        const dialog = document.querySelector('[role="dialog"]')!;
        expect(dialog.textContent).toContain(
            'PasskeyRevokeConfirm(Phone|Alice)'
        );
        await act(async () => buttonIn(dialog, 'PasskeyRevoke').click());
        await flush();
        expect(passkeysApi.revokeUserPasskey).toHaveBeenCalledWith({
            userId: 'u1',
            passkeyId: 'p1'
        });
        expect(passkeysApi.revokeAllUserPasskeys).not.toHaveBeenCalled();
        expect(passkeysApi.getUserPasskeys).toHaveBeenCalledTimes(2);
    });

    it('revokes all after confirming', async () => {
        await render();
        await act(async () => buttonIn(container, 'PasskeyRevokeAll').click());
        const dialog = document.querySelector('[role="dialog"]')!;
        expect(dialog.textContent).toContain('PasskeyRevokeAllConfirm(Alice)');
        await act(async () => buttonIn(dialog, 'PasskeyRevoke').click());
        await flush();
        expect(passkeysApi.revokeAllUserPasskeys).toHaveBeenCalledWith({
            userId: 'u1'
        });
    });

    it('says when the user has none', async () => {
        passkeysApi.getUserPasskeys.mockResolvedValue({ data: [] });
        await render();
        expect(container.textContent).toContain('PasskeyUserNone');
        expect(buttonIn(container, 'PasskeyRevokeAll')).toBeUndefined();
    });
});
