// @vitest-environment jsdom
import { AxiosError, AxiosHeaders } from 'axios';
import React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ApiClient } from 'lib/tesserafin-sdk/sessionClient';

import {
    QUICK_CONNECT_LIFETIME_MS,
    QUICK_CONNECT_POLL_MS,
    useQuickConnectSignIn
} from './useQuickConnectSignIn';

const api = {
    initiateQuickConnect: vi.fn(),
    getQuickConnectState: vi.fn()
};

vi.mock('lib/tesserafin-sdk/httpApis', () => ({
    loadAuthenticationApi: async () => api
}));

const httpError = (status: number) =>
    new AxiosError('failed', String(status), undefined, undefined, {
        status,
        statusText: '',
        data: null,
        headers: {},
        config: { headers: new AxiosHeaders() }
    });

const RESULT = { AccessToken: 'token', User: { Id: 'user' } };

let container: HTMLDivElement;
let root: Root;
let hook: ReturnType<typeof useQuickConnectSignIn>;
let client: {
    api: object;
    quickConnect: ReturnType<
        typeof vi.fn<(secret: string) => Promise<unknown>>
    >;
};
let onAuthenticated: ReturnType<typeof vi.fn<(result: unknown) => void>>;
let hidden = false;

const Harness = () => {
    hook = useQuickConnectSignIn(
        client as unknown as ApiClient,
        onAuthenticated
    );
    return null;
};

/** Let the awaited SDK calls settle, then move the clock. */
const flush = async (ms = 0) => {
    await act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
    });
};

beforeEach(() => {
    (
        globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.useFakeTimers();
    hidden = false;
    Object.defineProperty(document, 'hidden', {
        configurable: true,
        get: () => hidden
    });
    let n = 0;
    api.initiateQuickConnect.mockReset().mockImplementation(async () => {
        n++;
        return { data: { Code: `00000${n}`, Secret: `secret-${n}` } };
    });
    api.getQuickConnectState
        .mockReset()
        .mockResolvedValue({ data: { Authenticated: false } });
    client = { api: {}, quickConnect: vi.fn().mockResolvedValue(RESULT) };
    onAuthenticated = vi.fn();
    container = document.createElement('div');
    act(() => {
        root = createRoot(container);
        root.render(<Harness />);
    });
});

afterEach(() => {
    act(() => root.unmount());
    vi.useRealTimers();
});

describe('useQuickConnectSignIn', () => {
    it('shows a code, asks until it is approved, then signs in with the secret', async () => {
        act(() => hook.start());
        await flush();
        expect(hook.state).toMatchObject({ status: 'waiting', code: '000001' });

        await flush(QUICK_CONNECT_POLL_MS);
        expect(api.getQuickConnectState).toHaveBeenCalledWith({
            secret: 'secret-1'
        });
        expect(client.quickConnect).not.toHaveBeenCalled();

        api.getQuickConnectState.mockResolvedValue({
            data: { Authenticated: true }
        });
        await flush(QUICK_CONNECT_POLL_MS);
        expect(client.quickConnect).toHaveBeenCalledWith('secret-1');
        expect(onAuthenticated).toHaveBeenCalledWith(RESULT);
    });

    it('stops asking while the page is hidden and asks again when it comes back', async () => {
        act(() => hook.start());
        await flush();
        hidden = true;
        document.dispatchEvent(new Event('visibilitychange'));
        await flush(QUICK_CONNECT_POLL_MS * 5);
        expect(api.getQuickConnectState).not.toHaveBeenCalled();

        hidden = false;
        document.dispatchEvent(new Event('visibilitychange'));
        await flush();
        expect(api.getQuickConnectState).toHaveBeenCalledTimes(1);
    });

    it('replaces an expired code without the person starting again', async () => {
        act(() => hook.start());
        await flush();
        await flush(QUICK_CONNECT_LIFETIME_MS + QUICK_CONNECT_POLL_MS);
        expect(api.initiateQuickConnect).toHaveBeenCalledTimes(2);
        expect(hook.state).toMatchObject({ status: 'waiting', code: '000002' });
    });

    it('replaces a code the server no longer knows', async () => {
        act(() => hook.start());
        await flush();
        api.getQuickConnectState.mockRejectedValueOnce(httpError(404));
        await flush(QUICK_CONNECT_POLL_MS);
        expect(hook.state).toMatchObject({ status: 'waiting', code: '000002' });
    });

    it('keeps asking after a dropped request', async () => {
        act(() => hook.start());
        await flush();
        api.getQuickConnectState.mockRejectedValueOnce(new Error('offline'));
        await flush(QUICK_CONNECT_POLL_MS);
        await flush(QUICK_CONNECT_POLL_MS);
        expect(api.getQuickConnectState).toHaveBeenCalledTimes(2);
        expect(hook.state.status).toBe('waiting');
    });

    it('reports Quick Connect disabled by the server', async () => {
        api.initiateQuickConnect.mockRejectedValueOnce(httpError(401));
        act(() => hook.start());
        await flush();
        expect(hook.state).toEqual({ status: 'failed', reason: 'disabled' });
    });

    it('stops asking once cancelled', async () => {
        act(() => hook.start());
        await flush();
        act(() => hook.cancel());
        await flush(QUICK_CONNECT_POLL_MS * 3);
        expect(api.getQuickConnectState).not.toHaveBeenCalled();
        expect(hook.state).toEqual({ status: 'idle' });
    });

    it('goes back to idle when the temporary-password dialog is closed', async () => {
        client.quickConnect.mockRejectedValueOnce(
            new DOMException('Cancelled', 'AbortError')
        );
        api.getQuickConnectState.mockResolvedValue({
            data: { Authenticated: true }
        });
        act(() => hook.start());
        await flush();
        await flush(QUICK_CONNECT_POLL_MS);
        expect(onAuthenticated).not.toHaveBeenCalled();
        expect(hook.state).toEqual({ status: 'idle' });
    });
});
