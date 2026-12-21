import { useCallback, useEffect, useRef, useState } from 'react';

import {
    getPasskey,
    isAutofillAvailable,
    isPasskeyCancel,
    passkeySupport
} from 'lib/passkeys/webauthn';
import type { AuthenticationResult } from 'lib/tesserafin-sdk/generated/models/authentication-result';
import type { ApiClient } from 'lib/tesserafin-sdk/sessionClient';

export interface PasskeySignIn {
    /** The server has passkeys on and this page can use them: show the button. */
    available: boolean;
    /** The browser offers saved passkeys in the username field's autofill. */
    autofill: boolean;
    busy: boolean;
    /** Opens the browser's passkey prompt. */
    signIn: () => void;
}

/**
 * Passkey sign-in on the sign-in page (RFC-0012 §5.3): a button that opens the browser's prompt, and,
 * where the browser supports it, the person's passkeys offered in the username field's autofill.
 *
 * A dismissed prompt is silent. A refused passkey reports through `onError` like a wrong password does,
 * and nothing about which part failed. While the form is shown, one autofill request stays open; the
 * button cancels it first, since a browser runs one request at a time.
 */
export function usePasskeySignIn(
    client: ApiClient | undefined,
    onAuthenticated: (result: AuthenticationResult) => void,
    onError: (error: unknown) => void,
    autofillWanted: boolean
): PasskeySignIn {
    const [available, setAvailable] = useState(false);
    const [autofill, setAutofill] = useState(false);
    const [busy, setBusy] = useState(false);
    const [round, setRound] = useState(0);
    const pending = useRef<AbortController | null>(null);
    const callbacks = useRef({ onAuthenticated, onError });
    callbacks.current = { onAuthenticated, onError };

    useEffect(() => {
        if (!client) return;
        let live = true;
        client
            .getPublicSystemInfo()
            .then(async (info) => {
                const ready = passkeySupport(info).kind === 'ready';
                const conditional = ready && (await isAutofillAvailable());
                if (!live) return;
                setAvailable(ready);
                setAutofill(conditional);
            })
            .catch(() => {
                console.debug('[LoginPage] passkey status unavailable');
            });
        return () => {
            live = false;
        };
    }, [client]);

    const finish = useCallback(
        async (ceremonyId: string, credential: unknown) => {
            if (!client) return;
            setBusy(true);
            try {
                const result = await client.authenticateWithPasskey(
                    ceremonyId,
                    credential
                );
                callbacks.current.onAuthenticated(result);
            } finally {
                setBusy(false);
            }
        },
        [client]
    );

    /** Resolves once signed in; `chosen` turns true once the person picked a passkey. */
    const run = useCallback(
        async (
            conditional: boolean,
            controller: AbortController,
            chosen: { value: boolean } = { value: false }
        ) => {
            if (!client) return;
            const ceremony = await client.getPasskeySignInOptions();
            if (!ceremony.CeremonyId || !ceremony.Options) {
                throw new Error('The server sent no passkey ceremony');
            }
            const credential = await getPasskey(
                ceremony.Options as Record<string, unknown>,
                { conditional, signal: controller.signal }
            );
            if (pending.current === controller) pending.current = null;
            chosen.value = true;
            await finish(ceremony.CeremonyId, credential);
        },
        [client, finish]
    );

    const report = useCallback((error: unknown) => {
        // Closing the temporary-password dialog (#606) is not an error either.
        if (
            isPasskeyCancel(error) ||
            (error as { name?: string } | undefined)?.name === 'AbortError'
        ) {
            return;
        }
        callbacks.current.onError(error);
    }, []);

    // Autofill: one request stays open while the form is shown, and opens again after a refused passkey.
    useEffect(() => {
        if (!available || !autofill || !autofillWanted) return;
        const controller = new AbortController();
        const chosen = { value: false };
        pending.current = controller;
        run(true, controller, chosen)
            .catch((error: unknown) => {
                if (controller.signal.aborted) return;
                // Nobody asked for anything until a passkey is picked: no error, and no retry loop.
                if (!chosen.value) {
                    console.debug('[LoginPage] passkey autofill unavailable');
                    return;
                }
                report(error);
                setRound((n) => n + 1);
            })
            .finally(() => {
                if (pending.current === controller) pending.current = null;
            });
        return () => controller.abort();
    }, [available, autofill, autofillWanted, round, run, report]);

    const signIn = useCallback(() => {
        pending.current?.abort();
        const controller = new AbortController();
        pending.current = controller;
        run(false, controller)
            .catch(report)
            .finally(() => {
                if (pending.current === controller) pending.current = null;
                // Re-arm autofill after the button's request, done or not.
                setRound((n) => n + 1);
            });
    }, [run, report]);

    return { available, autofill, busy, signIn };
}
