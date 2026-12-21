// @vitest-environment jsdom
import { AxiosError, AxiosHeaders } from 'axios';
import React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { QuickConnectPage } from './quickConnect';

const auth = {
    getQuickConnectPendingRequest: vi.fn(),
    authorizeQuickConnect: vi.fn()
};

vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string, ...args: unknown[]) =>
            args.length ? `${key}(${args.join(',')})` : key
    }
}));
// Stable across renders, as the real hook's value is.
const API = vi.hoisted(() => ({ api: {}, user: { Id: 'me' } }));
vi.mock('hooks/useApi', () => ({
    useApi: () => API
}));
vi.mock('lib/tesserafin-sdk/httpApis', () => ({
    loadAuthenticationApi: async () => auth
}));
vi.mock('components/Page', () => ({
    default: ({ children }: { children: React.ReactNode }) => <>{children}</>
}));

const PENDING = {
    DeviceName: 'Living room',
    AppName: 'Tesserafin TV',
    AppVersion: '1.2.3',
    DateAdded: new Date().toISOString(),
    ExpiresAt: new Date(Date.now() + 600_000).toISOString()
};

const httpError = (status: number) =>
    new AxiosError('failed', String(status), undefined, undefined, {
        status,
        statusText: '',
        data: null,
        headers: {},
        config: { headers: new AxiosHeaders() }
    });

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    auth.getQuickConnectPendingRequest.mockReset().mockResolvedValue({
        data: PENDING
    });
    auth.authorizeQuickConnect.mockReset().mockResolvedValue({ data: true });
    container = document.createElement('div');
    document.body.appendChild(container);
    act(() => {
        root = createRoot(container);
    });
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
});

const settle = () =>
    act(async () => {
        for (let i = 0; i < 5; i++) await Promise.resolve();
    });

const render = async (search: string) => {
    act(() => {
        root.render(
            <MemoryRouter initialEntries={[`/quickconnect${search}`]}>
                <QuickConnectPage />
            </MemoryRouter>
        );
    });
    await settle();
};

const button = (text: string) =>
    [...container.querySelectorAll('button')].find(
        (node) => node.textContent?.trim() === text
    );

describe('QuickConnectPage', () => {
    it('shows the device behind a scanned code and authorizes only on Approve', async () => {
        await render('?code=123456');
        expect(auth.getQuickConnectPendingRequest).toHaveBeenCalledWith({
            code: '123456'
        });
        expect(container.textContent).toContain(
            'QuickConnectConfirmDevice(Living room,Tesserafin TV,1.2.3)'
        );
        expect(auth.authorizeQuickConnect).not.toHaveBeenCalled();

        await act(async () => button('Authorize')?.click());
        await settle();
        expect(auth.authorizeQuickConnect).toHaveBeenCalledWith({
            code: '123456',
            userId: 'me'
        });
        expect(container.textContent).toContain('QuickConnectAuthorizeSuccess');
    });

    it('never authorizes a refused code', async () => {
        await render('?code=123456');
        await act(async () => button('ButtonRefuse')?.click());
        await settle();
        expect(auth.authorizeQuickConnect).not.toHaveBeenCalled();
        expect(container.textContent).toContain('QuickConnectRefused');
    });

    it('approves for the user named on the address (administrator flow)', async () => {
        await render('?code=123456&userId=someone');
        await act(async () => button('Authorize')?.click());
        await settle();
        expect(auth.authorizeQuickConnect).toHaveBeenCalledWith({
            code: '123456',
            userId: 'someone'
        });
    });

    it('says the code is gone when the server no longer knows it', async () => {
        auth.getQuickConnectPendingRequest.mockRejectedValueOnce(
            httpError(404)
        );
        await render('?code=123456');
        expect(container.querySelector('[role="alert"]')?.textContent).toBe(
            'QuickConnectCodeGone'
        );
        expect(button('Authorize')).toBeUndefined();
    });

    it('asks for a code when none arrived, and rejects a malformed one', async () => {
        await render('');
        expect(auth.getQuickConnectPendingRequest).not.toHaveBeenCalled();
        const input = container.querySelector<HTMLInputElement>(
            '#txtQuickConnectCode'
        );
        const setter = Object.getOwnPropertyDescriptor(
            HTMLInputElement.prototype,
            'value'
        )?.set;
        act(() => {
            setter?.call(input, '12 34');
            input?.dispatchEvent(new Event('input', { bubbles: true }));
        });
        await act(async () => {
            container
                .querySelector('form')
                ?.dispatchEvent(
                    new Event('submit', { bubbles: true, cancelable: true })
                );
        });
        await settle();
        expect(container.querySelector('[role="alert"]')?.textContent).toBe(
            'QuickConnectInvalidCode'
        );
        expect(auth.getQuickConnectPendingRequest).not.toHaveBeenCalled();
    });
});
