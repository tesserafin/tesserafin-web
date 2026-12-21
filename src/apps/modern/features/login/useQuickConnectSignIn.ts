import { isAxiosError } from 'axios';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { AuthenticationResult } from 'lib/tesserafin-sdk/generated/models/authentication-result';
import { loadAuthenticationApi } from 'lib/tesserafin-sdk/httpApis';
import type { ApiClient } from 'lib/tesserafin-sdk/sessionClient';

/** How often the waiting device asks whether its code was approved. */
export const QUICK_CONNECT_POLL_MS = 2000;
/** Server-side lifetime of a code (`QuickConnectManager.Timeout`, 10 minutes). */
export const QUICK_CONNECT_LIFETIME_MS = 10 * 60 * 1000;

export type QuickConnectState =
    | { status: 'idle' }
    | { status: 'starting' }
    | { status: 'waiting'; code: string; expiresAt: number }
    | { status: 'signing-in' }
    | { status: 'failed'; reason: 'disabled' | 'unavailable' };

interface Pending {
    secret: string;
    expiresAt: number;
}

/**
 * Quick Connect from the device that wants to sign in: ask the server for a code, show it, ask every
 * {@link QUICK_CONNECT_POLL_MS} whether a signed-in device approved it, then exchange the secret for
 * a session. Polling pauses while the page is hidden, and an expired code is replaced by a new one
 * without the person having to start again.
 */
export function useQuickConnectSignIn(
    client: ApiClient | undefined,
    onAuthenticated: (result: AuthenticationResult) => void
) {
    const [state, setState] = useState<QuickConnectState>({ status: 'idle' });
    const pending = useRef<Pending | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout>>();
    const generation = useRef(0);
    const authenticated = useRef(onAuthenticated);
    authenticated.current = onAuthenticated;

    const clearTimer = () => {
        if (timer.current !== undefined) clearTimeout(timer.current);
        timer.current = undefined;
    };

    const stop = useCallback(() => {
        generation.current++;
        clearTimer();
        pending.current = null;
    }, []);

    const initiate = useCallback(
        async (run: number) => {
            if (!client) return;
            const api = await loadAuthenticationApi(client.api);
            try {
                const { data } = await api.initiateQuickConnect();
                if (run !== generation.current) return;
                if (!data.Secret || !data.Code) {
                    throw new Error('Malformed Quick Connect response');
                }
                const expiresAt = Date.now() + QUICK_CONNECT_LIFETIME_MS;
                pending.current = { secret: data.Secret, expiresAt };
                setState({ status: 'waiting', code: data.Code, expiresAt });
                schedule(run);
            } catch (error) {
                if (run !== generation.current) return;
                pending.current = null;
                setState({
                    status: 'failed',
                    reason:
                        isAxiosError(error) && error.response?.status === 401
                            ? 'disabled'
                            : 'unavailable'
                });
            }
        },
        [client]
    );

    const poll = useCallback(
        async (run: number) => {
            const current = pending.current;
            if (!client || !current || run !== generation.current) return;
            if (Date.now() >= current.expiresAt) {
                void initiate(run);
                return;
            }
            const api = await loadAuthenticationApi(client.api);
            try {
                const { data } = await api.getQuickConnectState({
                    secret: current.secret
                });
                if (run !== generation.current) return;
                if (!data.Authenticated) {
                    schedule(run);
                    return;
                }
                clearTimer();
                pending.current = null;
                setState({ status: 'signing-in' });
                await exchange(current.secret, run);
            } catch (error) {
                if (run !== generation.current) return;
                const status = isAxiosError(error)
                    ? error.response?.status
                    : (error as { status?: number })?.status;
                if (status === 404) {
                    // The code expired or the server restarted: offer a fresh one.
                    void initiate(run);
                } else if (status === 401) {
                    pending.current = null;
                    setState({ status: 'failed', reason: 'disabled' });
                } else {
                    // A dropped request is not a verdict: keep asking.
                    schedule(run);
                }
            }
        },
        [client, initiate]
    );

    /**
     * Trade an approved secret for a session. A temporary password makes the connection manager ask
     * for a new one first; closing that dialog is an AbortError and leaves the page as it was.
     */
    async function exchange(secret: string, run: number) {
        if (!client) return;
        try {
            const result = await client.quickConnect(secret);
            if (run !== generation.current) return;
            authenticated.current(result);
        } catch (error) {
            if (run !== generation.current) return;
            setState(
                (error as { name?: string })?.name === 'AbortError'
                    ? { status: 'idle' }
                    : { status: 'failed', reason: 'unavailable' }
            );
        }
    }

    const pollRef = useRef(poll);
    pollRef.current = poll;

    function schedule(run: number) {
        clearTimer();
        if (document.hidden) return;
        timer.current = setTimeout(
            () => void pollRef.current(run),
            QUICK_CONNECT_POLL_MS
        );
    }

    useEffect(() => {
        const onVisibility = () => {
            if (!pending.current) return;
            if (document.hidden) {
                clearTimer();
            } else {
                void pollRef.current(generation.current);
            }
        };
        document.addEventListener('visibilitychange', onVisibility);
        return () => {
            document.removeEventListener('visibilitychange', onVisibility);
            stop();
        };
    }, [stop]);

    const start = useCallback(() => {
        stop();
        const run = generation.current;
        setState({ status: 'starting' });
        void initiate(run);
    }, [initiate, stop]);

    const cancel = useCallback(() => {
        stop();
        setState({ status: 'idle' });
    }, [stop]);

    return { state, start, cancel };
}
