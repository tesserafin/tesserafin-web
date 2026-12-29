import Button from 'ui/components/Button/Button';
import React, { type FC, lazy, Suspense, useEffect, useState } from 'react';

import globalize from 'lib/globalize';

import type { QuickConnectState } from './useQuickConnectSignIn';

const QrCode = lazy(() => import('ui/components/QrCode/QrCode'));

export interface QuickConnectPanelProps {
    state: QuickConnectState;
    onStart: () => void;
    onCancel: () => void;
    /**
     * The server address as this device reaches it (`ApiClient.serverAddress()`). The QR code opens
     * the approval page there; without an address a phone can reach, only the code is shown.
     */
    serverAddress?: string;
}

/** `123456` → `123 456`, the way people read a code aloud. */
export const formatQuickConnectCode = (code: string) =>
    code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;

export const formatRemaining = (ms: number) => {
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

const LOOPBACK = /^(localhost|127(?:\.\d{1,3}){3}|\[::1\])$/i;

/**
 * Where a phone approves `code`: the web client's Quick Connect page on the server this device
 * uses. `undefined` when that address only works on this machine (loopback) or does not parse,
 * since a QR code the phone cannot open is worse than none.
 */
export const quickConnectApprovalUrl = (
    serverAddress: string | undefined,
    code: string
) => {
    if (!serverAddress) return undefined;
    let url: URL;
    try {
        url = new URL(serverAddress);
    } catch {
        return undefined;
    }
    if (!/^https?:$/.test(url.protocol) || LOOPBACK.test(url.hostname)) {
        return undefined;
    }
    const base = url.href.replace(/\/+$/, '');
    return `${base}/web/#/quickconnect?code=${encodeURIComponent(code)}`;
};

export const Countdown: FC<{ expiresAt: number; className?: string }> = ({
    expiresAt,
    className = 'rf-login-qc__expiry'
}) => {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(id);
    }, []);
    return (
        <p className={className}>
            {globalize.translate(
                'QuickConnectExpiresIn',
                formatRemaining(expiresAt - now)
            )}
        </p>
    );
};

/**
 * The Quick Connect part of the sign-in page: a button, then a QR code and the code itself, to be
 * approved from a device that is already signed in.
 */
export const QuickConnectPanel: FC<QuickConnectPanelProps> = ({
    state,
    onStart,
    onCancel,
    serverAddress
}) => {
    if (state.status === 'idle') {
        return (
            <Button
                type='button'
                variant='outlined'
                fullWidth
                onClick={onStart}
            >
                {globalize.translate('ButtonUseQuickConnect')}
            </Button>
        );
    }

    const approvalUrl =
        state.status === 'waiting'
            ? quickConnectApprovalUrl(serverAddress, state.code)
            : undefined;

    return (
        <section
            className='rf-login-qc'
            aria-label={globalize.translate('QuickConnect')}
        >
            {state.status === 'waiting' && (
                <>
                    {approvalUrl && (
                        <Suspense
                            fallback={<div className='rf-login-qc__qr' />}
                        >
                            <QrCode
                                className='rf-login-qc__qr'
                                value={approvalUrl}
                                label={globalize.translate(
                                    'QuickConnectQrLabel'
                                )}
                            />
                        </Suspense>
                    )}
                    <p className='rf-login-qc__help'>
                        {globalize.translate(
                            approvalUrl
                                ? 'QuickConnectScanHelp'
                                : 'QuickConnectSignInHelp'
                        )}
                    </p>
                    <p className='rf-login-qc__code'>
                        {formatQuickConnectCode(state.code)}
                    </p>
                    <Countdown expiresAt={state.expiresAt} />
                </>
            )}
            {(state.status === 'starting' || state.status === 'signing-in') && (
                <p role='status'>{globalize.translate('Loading')}</p>
            )}
            {state.status === 'failed' && (
                <p role='alert' className='rf-login__error'>
                    {globalize.translate(
                        state.reason === 'disabled'
                            ? 'QuickConnectNotActive'
                            : 'MessageUnableToConnectToServer'
                    )}
                </p>
            )}
            <Button type='button' variant='text' fullWidth onClick={onCancel}>
                {globalize.translate('ButtonCancel')}
            </Button>
        </section>
    );
};
