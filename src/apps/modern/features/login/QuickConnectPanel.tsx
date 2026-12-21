import Button from '@mui/material/Button';
import React, { type FC, useEffect, useState } from 'react';

import globalize from 'lib/globalize';

import type { QuickConnectState } from './useQuickConnectSignIn';

export interface QuickConnectPanelProps {
    state: QuickConnectState;
    onStart: () => void;
    onCancel: () => void;
}

/** `123456` → `123 456`, the way people read a code aloud. */
export const formatQuickConnectCode = (code: string) =>
    code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;

const formatRemaining = (ms: number) => {
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

const Countdown: FC<{ expiresAt: number }> = ({ expiresAt }) => {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(id);
    }, []);
    return (
        <p className='rf-login-qc__expiry'>
            {globalize.translate(
                'QuickConnectExpiresIn',
                formatRemaining(expiresAt - now)
            )}
        </p>
    );
};

/** The Quick Connect part of the sign-in page: a button, then the code to approve elsewhere. */
export const QuickConnectPanel: FC<QuickConnectPanelProps> = ({
    state,
    onStart,
    onCancel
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

    return (
        <section
            className='rf-login-qc'
            aria-label={globalize.translate('QuickConnect')}
        >
            {state.status === 'waiting' && (
                <>
                    <p className='rf-login-qc__help'>
                        {globalize.translate('QuickConnectSignInHelp')}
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
