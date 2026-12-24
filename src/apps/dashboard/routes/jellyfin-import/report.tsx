import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from 'ui/components/Button/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { AdoptionSessionState } from 'lib/tesserafin-sdk';
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { useImportReport } from 'apps/dashboard/features/jellyfinImport/api/useImportReport';
import { useImportSession } from 'apps/dashboard/features/jellyfinImport/api/useImportSession';
import { useRollbackImport } from 'apps/dashboard/features/jellyfinImport/api/useRollbackImport';
import RefusalAlert from 'apps/dashboard/features/jellyfinImport/components/RefusalAlert';
import { REPORT_COLUMNS } from 'apps/dashboard/features/jellyfinImport/utils/messages';
import ConfirmDialog from 'components/ConfirmDialog';
import Page from 'components/Page';
import Loading from 'components/loading/LoadingComponent';
import { useUsers } from 'hooks/useUsers';
import globalize from 'lib/globalize';

const ROLLBACK_FROM = new Set<AdoptionSessionState>([
    AdoptionSessionState.Applied,
    AdoptionSessionState.ApplyInterrupted,
    AdoptionSessionState.RollbackInterrupted
]);

export const Component = () => {
    const { sessionId } = useParams();
    const navigate = useNavigate();
    const { data: session, isPending } = useImportSession(sessionId);
    const running =
        session?.State === AdoptionSessionState.Applying ||
        session?.State === AdoptionSessionState.RollingBack;
    const report = useImportReport(sessionId, !!session && !running);
    const rollback = useRollbackImport(sessionId ?? '');
    const { data: users } = useUsers();
    const [confirming, setConfirming] = useState(false);

    // A finished operation changes the report: read it again once the session settles.
    const { refetch } = report;
    useEffect(() => {
        if (session?.State && !running) void refetch();
    }, [refetch, running, session?.State]);

    if (isPending) return <Loading />;

    const accounts = report.data?.Accounts ?? [];
    const total = (column: string) =>
        accounts.reduce(
            (n, a) =>
                n +
                Number((a as unknown as Record<string, number>)[column] ?? 0),
            0
        );

    return (
        <Page
            id='jellyfinImportReportPage'
            title={globalize.translate('HeaderJellyfinImportReport')}
            className='mainAnimatedPage type-interior'
        >
            <Box className='content-primary'>
                <Stack spacing={3}>
                    <Typography variant='h1'>
                        {globalize.translate('HeaderJellyfinImportReport')}
                    </Typography>
                    {session?.State && (
                        <Typography
                            color='text.secondary'
                            data-session-state={session.State}
                        >
                            {globalize.translate(
                                `JellyfinImportState${session.State}`
                            )}
                            {report.data?.AppliedAt &&
                                ` · ${new Date(report.data.AppliedAt).toLocaleString()}`}
                        </Typography>
                    )}

                    {running && (
                        <Stack
                            direction='row'
                            spacing={2}
                            sx={{ alignItems: 'center' }}
                            role='status'
                        >
                            <CircularProgress size={24} />
                            <Typography>
                                {globalize.translate(
                                    session?.State ===
                                        AdoptionSessionState.Applying
                                        ? 'JellyfinImportApplying'
                                        : 'JellyfinImportRollingBack',
                                    session?.Progress ?? 0
                                )}
                            </Typography>
                        </Stack>
                    )}

                    {session?.State ===
                        AdoptionSessionState.ApplyInterrupted && (
                        <Alert
                            severity='warning'
                            action={
                                <Button
                                    color='inherit'
                                    onClick={() =>
                                        navigate(
                                            `/dashboard/jellyfin-import/${sessionId}/review`
                                        )
                                    }
                                >
                                    {globalize.translate(
                                        'ButtonJellyfinImportResume'
                                    )}
                                </Button>
                            }
                        >
                            {globalize.translate(
                                'JellyfinImportApplyInterrupted'
                            )}
                        </Alert>
                    )}

                    {!!accounts.length && (
                        <>
                            <Stack
                                direction='row'
                                spacing={4}
                                data-report-totals
                            >
                                {REPORT_COLUMNS.map((column) => (
                                    <Box key={column} data-total={column}>
                                        <Typography variant='h3' component='p'>
                                            {total(column)}
                                        </Typography>
                                        <Typography color='text.secondary'>
                                            {globalize.translate(
                                                `JellyfinImportReport${column}`
                                            )}
                                        </Typography>
                                    </Box>
                                ))}
                            </Stack>
                            <Table
                                size='small'
                                aria-label={globalize.translate(
                                    'HeaderJellyfinImportAccounts'
                                )}
                            >
                                <TableHead>
                                    <TableRow>
                                        <TableCell>
                                            {globalize.translate(
                                                'LabelJellyfinImportSourceAccount'
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            {globalize.translate(
                                                'LabelJellyfinImportTargetAccount'
                                            )}
                                        </TableCell>
                                        {REPORT_COLUMNS.map((column) => (
                                            <TableCell
                                                key={column}
                                                align='right'
                                            >
                                                {globalize.translate(
                                                    `JellyfinImportReport${column}`
                                                )}
                                            </TableCell>
                                        ))}
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {accounts.map((a) => (
                                        <TableRow
                                            key={a.SourceUserId}
                                            data-report-account={a.SourceName}
                                        >
                                            <TableCell>
                                                {a.SourceName}
                                            </TableCell>
                                            <TableCell>
                                                {users?.find(
                                                    (u) =>
                                                        u.Id === a.TargetUserId
                                                )?.Name ?? ''}
                                                {a.AccountCreated && (
                                                    <Typography
                                                        variant='body2'
                                                        color='text.secondary'
                                                    >
                                                        {globalize.translate(
                                                            a.AccountRollback
                                                                ? `JellyfinImportAccountRollback${a.AccountRollback}`
                                                                : 'JellyfinImportAccountCreated'
                                                        )}
                                                    </Typography>
                                                )}
                                            </TableCell>
                                            {REPORT_COLUMNS.map((column) => (
                                                <TableCell
                                                    key={column}
                                                    align='right'
                                                >
                                                    {(
                                                        a as unknown as Record<
                                                            string,
                                                            number
                                                        >
                                                    )[column] ?? 0}
                                                </TableCell>
                                            ))}
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </>
                    )}

                    <RefusalAlert error={rollback.error} />
                    <Stack direction='row' spacing={2}>
                        <Button
                            variant='outlined'
                            onClick={() =>
                                navigate(
                                    `/dashboard/jellyfin-import/${sessionId}/review`
                                )
                            }
                        >
                            {globalize.translate('ButtonJellyfinImportDetails')}
                        </Button>
                        {session?.State && ROLLBACK_FROM.has(session.State) && (
                            <Button
                                color='error'
                                disabled={rollback.isPending}
                                onClick={() => setConfirming(true)}
                            >
                                {globalize.translate(
                                    'ButtonJellyfinImportRollback'
                                )}
                            </Button>
                        )}
                    </Stack>
                </Stack>
            </Box>
            <ConfirmDialog
                open={confirming}
                title={globalize.translate('ButtonJellyfinImportRollback')}
                text={globalize.translate('JellyfinImportRollbackConfirm')}
                confirmButtonText={globalize.translate(
                    'ButtonJellyfinImportRollback'
                )}
                confirmButtonColor='error'
                onConfirm={() => {
                    setConfirming(false);
                    rollback.mutate();
                }}
                onCancel={() => setConfirming(false)}
            />
        </Page>
    );
};

Component.displayName = 'JellyfinImportReportPage';
