import Button from 'ui/components/Button/Button';
import { Title } from 'ui/components/Title/Title';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import React, {
    type FormEvent,
    useCallback,
    useEffect,
    useRef,
    useState
} from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import Page from 'components/Page';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import type { QuickConnectPendingRequest } from 'lib/tesserafin-sdk/generated/models/quick-connect-pending-request';
import { loadAuthenticationApi } from 'lib/tesserafin-sdk/httpApis';
import { getHttpStatus } from 'utils/httpStatus';

import { Countdown } from '../features/login/QuickConnectPanel';

import '../features/login/LoginView.scss';

const CODE = /^\d{6}$/;

const normalize = (code: string) => code.replace(/\s/g, '');

/** The message for a failed look-up or approval, by HTTP status. */
const failureKey = (status: number | undefined) => {
    if (status === 404) return 'QuickConnectCodeGone';
    if (status === 401) return 'QuickConnectNotActive';
    return 'QuickConnectAuthorizeFail';
};

type Step =
    | { kind: 'entry'; error?: string }
    | { kind: 'checking' }
    | { kind: 'confirm'; code: string; pending: QuickConnectPendingRequest }
    | { kind: 'authorizing'; code: string; pending: QuickConnectPendingRequest }
    | { kind: 'approved' }
    | { kind: 'refused' };

/**
 * Approve a Quick Connect code from a device that is already signed in — typed from the profile
 * menu, or opened from the QR code the signing-in device shows (`/quickconnect?code=`). The page
 * always shows which device and app asked (`GET /QuickConnect/Pending`) and waits for an explicit
 * Approve: a code is never authorized just because a link was opened, so a QR code shown by
 * someone else cannot sign their device in to this account without the person seeing it.
 *
 * `?userId=` lets an administrator approve for another user from that user's settings.
 */
export const QuickConnectPage = () => {
    const { api, user } = useApi();
    const [searchParams] = useSearchParams();
    const initialCode = normalize(searchParams.get('code') ?? '');
    const userId = searchParams.get('userId') ?? user?.Id ?? undefined;
    const [code, setCode] = useState(initialCode);
    const [step, setStep] = useState<Step>({ kind: 'entry' });

    const lookUp = useCallback(
        async (candidate: string) => {
            if (!CODE.test(candidate)) {
                setStep({ kind: 'entry', error: 'QuickConnectInvalidCode' });
                return;
            }
            if (!api) return;
            setStep({ kind: 'checking' });
            try {
                const client = await loadAuthenticationApi(api);
                const { data } = await client.getQuickConnectPendingRequest({
                    code: candidate
                });
                setStep({ kind: 'confirm', code: candidate, pending: data });
            } catch (error) {
                setStep({
                    kind: 'entry',
                    error: failureKey(getHttpStatus(error))
                });
            }
        },
        [api]
    );

    // A code that arrived on the address (QR scan) is looked up once, when the API is ready.
    const lookedUp = useRef(false);
    useEffect(() => {
        if (!initialCode || !api || lookedUp.current) return;
        lookedUp.current = true;
        void lookUp(initialCode);
    }, [initialCode, api, lookUp]);

    const onSubmitCode = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        void lookUp(normalize(code));
    };

    const approve = async () => {
        if (step.kind !== 'confirm' || !api) return;
        setStep({ ...step, kind: 'authorizing' });
        try {
            const client = await loadAuthenticationApi(api);
            await client.authorizeQuickConnect({ code: step.code, userId });
            setStep({ kind: 'approved' });
        } catch (error) {
            setStep({ kind: 'entry', error: failureKey(getHttpStatus(error)) });
        }
    };

    const refuse = () => {
        setCode('');
        setStep({ kind: 'refused' });
    };

    return (
        <Page
            id='quickConnectPreferencesPage'
            title={globalize.translate('QuickConnect')}
            className='mainAnimatedPage libraryPage userPreferencesPage noSecondaryNavPage'
        >
            <div className='rf-login'>
                <div className='rf-login__content rf-qc-approve'>
                    <Title kind='page' className='rf-login__title'>
                        {globalize.translate('QuickConnect')}
                    </Title>

                    {(step.kind === 'confirm' ||
                        step.kind === 'authorizing') && (
                        <section
                            className='rf-login-qc'
                            aria-labelledby='rf-qc-device'
                        >
                            <p
                                id='rf-qc-device'
                                className='rf-qc-approve__device'
                            >
                                {globalize.translate(
                                    'QuickConnectConfirmDevice',
                                    step.pending.DeviceName,
                                    step.pending.AppName,
                                    step.pending.AppVersion
                                )}
                            </p>
                            {step.pending.ExpiresAt && (
                                <Countdown
                                    expiresAt={Date.parse(
                                        step.pending.ExpiresAt
                                    )}
                                />
                            )}
                            <Stack spacing={1} sx={{ width: '100%' }}>
                                <Button
                                    type='button'
                                    variant='contained'
                                    size='large'
                                    fullWidth
                                    disabled={step.kind === 'authorizing'}
                                    onClick={() => void approve()}
                                >
                                    {globalize.translate('Authorize')}
                                </Button>
                                <Button
                                    type='button'
                                    variant='text'
                                    fullWidth
                                    disabled={step.kind === 'authorizing'}
                                    onClick={refuse}
                                >
                                    {globalize.translate('ButtonRefuse')}
                                </Button>
                            </Stack>
                        </section>
                    )}

                    {step.kind === 'approved' && (
                        <>
                            <p role='status'>
                                {globalize.translate(
                                    'QuickConnectAuthorizeSuccess'
                                )}
                            </p>
                            <Button component={Link} to='/home' variant='text'>
                                {globalize.translate('GoHome')}
                            </Button>
                        </>
                    )}

                    {step.kind === 'checking' && (
                        <p role='status'>{globalize.translate('Loading')}</p>
                    )}

                    {(step.kind === 'entry' || step.kind === 'refused') && (
                        <form onSubmit={onSubmitCode}>
                            <Stack spacing={2}>
                                {step.kind === 'refused' ? (
                                    <p role='status'>
                                        {globalize.translate(
                                            'QuickConnectRefused'
                                        )}
                                    </p>
                                ) : (
                                    <p>
                                        {globalize.translate(
                                            'QuickConnectDescription'
                                        )}
                                    </p>
                                )}
                                <TextField
                                    id='txtQuickConnectCode'
                                    label={globalize.translate(
                                        'LabelQuickConnectCode'
                                    )}
                                    value={code}
                                    onChange={(event) =>
                                        setCode(event.target.value)
                                    }
                                    required
                                    fullWidth
                                    error={
                                        step.kind === 'entry' &&
                                        Boolean(step.error)
                                    }
                                    helperText={
                                        step.kind === 'entry' && step.error
                                            ? globalize.translate(step.error)
                                            : undefined
                                    }
                                    slotProps={{
                                        htmlInput: {
                                            inputMode: 'numeric',
                                            autoComplete: 'one-time-code',
                                            maxLength: 7
                                        },
                                        formHelperText: { role: 'alert' }
                                    }}
                                />
                                <Button
                                    type='submit'
                                    variant='contained'
                                    fullWidth
                                >
                                    {globalize.translate('ButtonContinue')}
                                </Button>
                            </Stack>
                        </form>
                    )}
                </div>
            </div>
        </Page>
    );
};

export default QuickConnectPage;
