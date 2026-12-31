import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from 'ui/components/Button/Button';
import { Loading as Busy } from 'ui/components/Loading/Loading';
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

import { useImportReport } from 'apps/dashboard/features/serverImport/api/useImportReport';
import { useImportSession } from 'apps/dashboard/features/serverImport/api/useImportSession';
import { useRollbackImport } from 'apps/dashboard/features/serverImport/api/useRollbackImport';
import RefusalAlert from 'apps/dashboard/features/serverImport/components/RefusalAlert';
import { REPORT_COLUMNS } from 'apps/dashboard/features/serverImport/utils/messages';
import { sourceText } from 'apps/dashboard/features/serverImport/utils/sources';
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
            id='serverImportReportPage'
            title={globalize.translate('HeaderServerImportReport')}
            className='type-interior'
        >
            <Box className='content-primary'>
                <Stack spacing={3}>
                    <Typography variant='h1'>
                        {globalize.translate('HeaderServerImportReport')}
                    </Typography>
                    {session?.State && (
                        <Typography
                            color='text.secondary'
                            data-session-state={session.State}
                        >
                            {globalize.translate(
                                `ServerImportState${session.State}`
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
                            <Busy size='1.5rem' />
                            <Typography>
                                {globalize.translate(
                                    session?.State ===
                                        AdoptionSessionState.Applying
                                        ? 'ServerImportApplying'
                                        : 'ServerImportRollingBack',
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
                                            `/dashboard/server-import/${sessionId}/review`
                                        )
                                    }
                                >
                                    {globalize.translate(
                                        'ButtonServerImportResume'
                                    )}
                                </Button>
                            }
                        >
                            {globalize.translate(
                                'ServerImportApplyInterrupted'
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
                                                `ServerImportReport${column}`
                                            )}
                                        </Typography>
                                    </Box>
                                ))}
                            </Stack>
                            <Table
                                size='small'
                                aria-label={globalize.translate(
                                    'HeaderServerImportAccounts'
                                )}
                            >
                                <TableHead>
                                    <TableRow>
                                        <TableCell>
                                            {sourceText(
                                                session?.Source,
                                                'LabelServerImportSourceAccount'
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            {globalize.translate(
                                                'LabelServerImportTargetAccount'
                                            )}
                                        </TableCell>
                                        {REPORT_COLUMNS.map((column) => (
                                            <TableCell
                                                key={column}
                                                align='right'
                                            >
                                                {globalize.translate(
                                                    `ServerImportReport${column}`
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
                                                                ? `ServerImportAccountRollback${a.AccountRollback}`
                                                                : 'ServerImportAccountCreated'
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

                    <RefusalAlert
                        error={rollback.error}
                        source={session?.Source}
                    />
                    <Stack direction='row' spacing={2}>
                        <Button
                            variant='outlined'
                            onClick={() =>
                                navigate(
                                    `/dashboard/server-import/${sessionId}/review`
                                )
                            }
                        >
                            {globalize.translate('ButtonServerImportDetails')}
                        </Button>
                        {session?.State && ROLLBACK_FROM.has(session.State) && (
                            <Button
                                color='error'
                                disabled={rollback.isPending}
                                onClick={() => setConfirming(true)}
                            >
                                {globalize.translate(
                                    'ButtonServerImportRollback'
                                )}
                            </Button>
                        )}
                    </Stack>
                </Stack>
            </Box>
            <ConfirmDialog
                open={confirming}
                title={globalize.translate('ButtonServerImportRollback')}
                text={globalize.translate('ServerImportRollbackConfirm')}
                confirmButtonText={globalize.translate(
                    'ButtonServerImportRollback'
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

Component.displayName = 'ServerImportReportPage';
