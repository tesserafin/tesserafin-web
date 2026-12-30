import Alert, { type AlertColor } from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import LinearProgress from '@mui/material/LinearProgress';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import React, { type FC } from 'react';

import { useExpertMode } from 'hooks/useExpertMode';
import globalize from 'lib/globalize';
import {
    type RemoteAccessInfo,
    RemoteAccessProblem,
    RemoteAccessState
} from 'lib/tesserafin-sdk';
import Button from 'ui/components/Button/Button';

import { useRemoteAccess, useRetryRemoteAccess } from '../api/useRemoteAccess';

/** Without the separators of a number. */
const showPort = (port?: number) => String(port);

/** The address of the server in the home, unless the browser runs on the server itself. */
const describeServer = () => {
    const { hostname } = window.location;
    return /^(localhost|127\.|\[::1\])/.test(hostname)
        ? globalize.translate('RemoteAccessThisServer')
        : hostname;
};

const explain = (problem: RemoteAccessProblem, port?: number) => {
    switch (problem) {
        case RemoteAccessProblem.CertificateUnreadable:
            return globalize.translate('RemoteAccessCertificateUnreadable');
        case RemoteAccessProblem.PortInUse:
            return globalize.translate('RemoteAccessPortInUse', showPort(port));
        case RemoteAccessProblem.NoPublicAddress:
            return globalize.translate('RemoteAccessNoPublicAddress');
        case RemoteAccessProblem.Unreachable:
            return globalize.translate('RemoteAccessUnreachable');
        case RemoteAccessProblem.AnotherServerAnswers:
            return globalize.translate('RemoteAccessAnotherServerAnswers');
        case RemoteAccessProblem.DomainNotFound:
            return globalize.translate('RemoteAccessDomainNotFound');
        case RemoteAccessProblem.Refused:
            return globalize.translate('RemoteAccessRefused');
        case RemoteAccessProblem.TooManyAttempts:
            return globalize.translate('RemoteAccessTooManyAttempts');
        default:
            return globalize.translate('RemoteAccessAuthorityUnavailable');
    }
};

/** What went wrong, and when the server tries again. */
const Problem: FC<{
    info: RemoteAccessInfo;
    problem: RemoteAccessProblem;
    severity: AlertColor;
    title: string;
}> = ({ info, problem, severity, title }) => {
    const [isExpert] = useExpertMode();
    const retry = useRetryRemoteAccess();

    return (
        <Alert
            severity={severity}
            action={
                info.NextAttempt && (
                    <Button
                        size='small'
                        variant='text'
                        sx={{ whiteSpace: 'nowrap' }}
                        disabled={retry.isPending}
                        onClick={() => retry.mutate()}
                    >
                        {globalize.translate('RemoteAccessTryNow')}
                    </Button>
                )
            }
        >
            <AlertTitle>{title}</AlertTitle>
            <Stack spacing={1}>
                <span>{explain(problem, info.Port)}</span>
                {isExpert && info.Detail && (
                    <Typography variant='caption'>{info.Detail}</Typography>
                )}
                {info.NextAttempt && (
                    <span>
                        {globalize.translate(
                            'RemoteAccessNextAttempt',
                            new Date(info.NextAttempt).toLocaleString()
                        )}
                    </span>
                )}
            </Stack>
        </Alert>
    );
};

/** How far the access from outside is, and what is left to do in the router. */
const RemoteAccessStatus: FC = () => {
    const { data: info } = useRemoteAccess();
    if (!info || info.State === RemoteAccessState.Off) {
        return null;
    }

    if (info.State === RemoteAccessState.ReverseProxy) {
        return (
            <Alert severity='info'>
                {globalize.translate('RemoteAccessReverseProxy')}
            </Alert>
        );
    }

    const isReady = info.State === RemoteAccessState.Ready;
    return (
        <Stack spacing={2}>
            {isReady && info.Address && (
                <Alert severity='success'>
                    <AlertTitle>
                        {globalize.translate('RemoteAccessReady')}
                    </AlertTitle>
                    <Link href={info.Address} target='_blank' rel='noreferrer'>
                        {info.Address}
                    </Link>
                </Alert>
            )}

            {info.State === RemoteAccessState.Preparing && (
                <Alert
                    severity='info'
                    slotProps={{ message: { sx: { flexGrow: 1 } } }}
                >
                    {globalize.translate('RemoteAccessPreparing')}
                    <LinearProgress sx={{ mt: 1 }} />
                </Alert>
            )}

            {info.State === RemoteAccessState.OwnCertificate && (
                <Alert severity='info'>
                    {globalize.translate('RemoteAccessOwnCertificate')}
                </Alert>
            )}

            {info.Problem && (
                <Problem
                    info={info}
                    problem={info.Problem}
                    severity={isReady ? 'warning' : 'error'}
                    title={
                        isReady && info.Expires
                            ? globalize.translate(
                                  'RemoteAccessNotRenewed',
                                  new Date(info.Expires).toLocaleString()
                              )
                            : globalize.translate('RemoteAccessFailed')
                    }
                />
            )}

            {!isReady && (
                <Typography>
                    {globalize.translate(
                        'RemoteAccessRouterHelp',
                        describeServer(),
                        showPort(info.Port)
                    )}
                </Typography>
            )}
        </Stack>
    );
};

export default RemoteAccessStatus;
