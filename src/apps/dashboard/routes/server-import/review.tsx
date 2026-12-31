import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from 'ui/components/Button/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
    AdoptionRecordCategory,
    AdoptionSessionState,
    type AdoptionUserStateDto,
    AdoptionUserAction
} from 'lib/tesserafin-sdk';
import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { useImportReport } from 'apps/dashboard/features/serverImport/api/useImportReport';
import {
    useImportPlan,
    usePlanRecords
} from 'apps/dashboard/features/serverImport/api/useImportPlan';
import { useImportSession } from 'apps/dashboard/features/serverImport/api/useImportSession';
import ApplyPanel from 'apps/dashboard/features/serverImport/components/ApplyPanel';
import RefusalAlert from 'apps/dashboard/features/serverImport/components/RefusalAlert';
import {
    ALL_CATEGORIES,
    applyOutcomeKey,
    categoryKey,
    rollbackOutcomeKey,
    statusKey
} from 'apps/dashboard/features/serverImport/utils/messages';
import { sourceText } from 'apps/dashboard/features/serverImport/utils/sources';
import Page from 'components/Page';
import Loading from 'components/loading/LoadingComponent';
import { useUsers } from 'hooks/useUsers';
import globalize from 'lib/globalize';

const PAGE_SIZE = 100;
const TICKS_PER_SECOND = 10_000_000;

const describeState = (
    state: AdoptionUserStateDto | null | undefined
): string => {
    if (!state) return '';
    const parts: string[] = [];
    if (state.Played)
        parts.push(globalize.translate('ServerImportFieldPlayed'));
    if (state.PlayCount)
        parts.push(
            globalize.translate('ServerImportFieldPlayCount', state.PlayCount)
        );
    if (state.IsFavorite)
        parts.push(globalize.translate('ServerImportFieldFavorite'));
    if (state.PlaybackPositionTicks) {
        const s = Math.floor(state.PlaybackPositionTicks / TICKS_PER_SECOND);
        const time = `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
        parts.push(globalize.translate('ServerImportFieldPosition', time));
    }
    if (state.LastPlayedDate)
        parts.push(new Date(state.LastPlayedDate).toLocaleString());
    return parts.join(' · ');
};

export const Component = () => {
    const { sessionId } = useParams();
    const navigate = useNavigate();
    const { data: session } = useImportSession(sessionId);
    const {
        data: plan,
        isPending,
        error: planError
    } = useImportPlan(sessionId);
    const { data: users } = useUsers();
    const canApply =
        session?.State === AdoptionSessionState.Planned ||
        session?.State === AdoptionSessionState.ApplyInterrupted;
    const changed =
        !!session?.State &&
        !canApply &&
        session.State !== AdoptionSessionState.Capturing;
    // After an interruption the accounts already created need no password again.
    const { data: report } = useImportReport(
        sessionId,
        session?.State === AdoptionSessionState.ApplyInterrupted
    );
    const alreadyCreated = useMemo(
        () =>
            new Set(
                (report?.Accounts ?? [])
                    .filter((a) => a.AccountCreated)
                    .map((a) => a.SourceUserId)
            ),
        [report]
    );
    const [sourceUserId, setSourceUserId] = useState('');
    const [category, setCategory] = useState<AdoptionRecordCategory | ''>(
        AdoptionRecordCategory.Import
    );
    const [page, setPage] = useState(0);
    const records = usePlanRecords(sessionId, {
        sourceUserId: sourceUserId || undefined,
        category: category || undefined,
        startIndex: page * PAGE_SIZE,
        limit: PAGE_SIZE
    });

    if (isPending) return <Loading />;

    const accounts = plan?.Accounts ?? [];
    const totals = Object.fromEntries(
        ALL_CATEGORIES.map((c) => [
            c,
            accounts.reduce((sum, a) => sum + (a[c] ?? 0), 0)
        ])
    );
    const targetName = (id: string | null | undefined) =>
        users?.find((u) => u.Id === id)?.Name ?? '';

    return (
        <Page
            id='serverImportReviewPage'
            title={globalize.translate('HeaderServerImportReview')}
            className='type-interior'
        >
            <Box className='content-primary'>
                <Stack spacing={3}>
                    <Typography variant='h1'>
                        {globalize.translate('HeaderServerImportReview')}
                    </Typography>
                    <RefusalAlert error={planError} source={session?.Source} />
                    {plan && (
                        <>
                            <Typography color='text.secondary'>
                                {session?.SourceServerName ||
                                    session?.SourceUrl}
                                {plan.BuiltAt &&
                                    ` · ${new Date(plan.BuiltAt).toLocaleString()}`}
                                {plan.Sha256 &&
                                    ` · ${globalize.translate('ServerImportPlanDigest', plan.Sha256.slice(0, 12))}`}
                            </Typography>
                            {changed && (
                                <Alert
                                    severity='info'
                                    action={
                                        <Button
                                            color='inherit'
                                            onClick={() =>
                                                navigate(
                                                    `/dashboard/server-import/${sessionId}/report`
                                                )
                                            }
                                        >
                                            {globalize.translate(
                                                'HeaderServerImportReport'
                                            )}
                                        </Button>
                                    }
                                >
                                    {globalize.translate(
                                        session.State ===
                                            AdoptionSessionState.Applied
                                            ? 'ServerImportAppliedNotice'
                                            : `ServerImportState${session.State}`
                                    )}
                                </Alert>
                            )}

                            <Stack direction='row' spacing={4} data-plan-totals>
                                {ALL_CATEGORIES.map((c) => (
                                    <Box key={c} data-category={c}>
                                        <Typography variant='h3' component='p'>
                                            {totals[c]}
                                        </Typography>
                                        <Typography color='text.secondary'>
                                            {globalize.translate(
                                                categoryKey(c)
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
                                            {globalize.translate(
                                                'LabelServerImportSourceAccount'
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            {globalize.translate(
                                                'LabelServerImportTargetAccount'
                                            )}
                                        </TableCell>
                                        {ALL_CATEGORIES.map((c) => (
                                            <TableCell key={c} align='right'>
                                                {globalize.translate(
                                                    categoryKey(c)
                                                )}
                                            </TableCell>
                                        ))}
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {accounts.map((a) => (
                                        <TableRow
                                            key={a.SourceUserId}
                                            data-plan-account={a.SourceName}
                                        >
                                            <TableCell>
                                                {a.SourceName}
                                            </TableCell>
                                            <TableCell>
                                                {a.Action ===
                                                    AdoptionUserAction.Map &&
                                                    targetName(a.TargetUserId)}
                                                {a.Action ===
                                                    AdoptionUserAction.Create &&
                                                    globalize.translate(
                                                        'ServerImportNewAccount',
                                                        a.NewAccountName ?? ''
                                                    )}
                                                {a.Action ===
                                                    AdoptionUserAction.Skip &&
                                                    globalize.translate(
                                                        'ServerImportActionSkip'
                                                    )}
                                            </TableCell>
                                            {ALL_CATEGORIES.map((c) => (
                                                <TableCell
                                                    key={c}
                                                    align='right'
                                                >
                                                    {a[c] ?? 0}
                                                </TableCell>
                                            ))}
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>

                            <Box>
                                <Typography variant='h2'>
                                    {globalize.translate(
                                        'HeaderServerImportRecords'
                                    )}
                                </Typography>
                                <Stack
                                    direction='row'
                                    spacing={2}
                                    sx={{ my: 2 }}
                                >
                                    <TextField
                                        select
                                        size='small'
                                        sx={{ minWidth: 200 }}
                                        label={globalize.translate(
                                            'LabelServerImportSourceAccount'
                                        )}
                                        value={sourceUserId}
                                        onChange={(e) => {
                                            setSourceUserId(e.target.value);
                                            setPage(0);
                                        }}
                                    >
                                        <MenuItem value=''>
                                            {globalize.translate('All')}
                                        </MenuItem>
                                        {accounts.map((a) => (
                                            <MenuItem
                                                key={a.SourceUserId}
                                                value={a.SourceUserId}
                                            >
                                                {a.SourceName}
                                            </MenuItem>
                                        ))}
                                    </TextField>
                                    <TextField
                                        select
                                        size='small'
                                        sx={{ minWidth: 200 }}
                                        label={globalize.translate(
                                            'LabelServerImportCategory'
                                        )}
                                        value={category}
                                        onChange={(e) => {
                                            setCategory(
                                                e.target.value as
                                                    | AdoptionRecordCategory
                                                    | ''
                                            );
                                            setPage(0);
                                        }}
                                    >
                                        <MenuItem value=''>
                                            {globalize.translate('All')}
                                        </MenuItem>
                                        {ALL_CATEGORIES.map((c) => (
                                            <MenuItem key={c} value={c}>
                                                {globalize.translate(
                                                    categoryKey(c)
                                                )}
                                            </MenuItem>
                                        ))}
                                    </TextField>
                                </Stack>
                                <Table
                                    size='small'
                                    aria-label={globalize.translate(
                                        'HeaderServerImportRecords'
                                    )}
                                >
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>
                                                {globalize.translate(
                                                    'LabelServerImportItem'
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                {globalize.translate(
                                                    'LabelServerImportSourceAccount'
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                {globalize.translate(
                                                    'LabelServerImportStatus'
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                {sourceText(
                                                    session?.Source,
                                                    'LabelServerImportSourceState'
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                {globalize.translate(
                                                    'LabelServerImportTesserafinState'
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {(records.data?.Items ?? []).map(
                                            (r) => (
                                                <TableRow
                                                    key={`${r.SourceUserId}/${r.SourceItemId}`}
                                                    data-record-status={
                                                        r.Status
                                                    }
                                                >
                                                    <TableCell>
                                                        {r.SourceItemName}
                                                        {r.MappedPath && (
                                                            <Typography
                                                                variant='body2'
                                                                color='text.secondary'
                                                                sx={{
                                                                    wordBreak:
                                                                        'break-all'
                                                                }}
                                                            >
                                                                {r.MappedPath}
                                                            </Typography>
                                                        )}
                                                    </TableCell>
                                                    <TableCell>
                                                        {
                                                            accounts.find(
                                                                (a) =>
                                                                    a.SourceUserId ===
                                                                    r.SourceUserId
                                                            )?.SourceName
                                                        }
                                                    </TableCell>
                                                    <TableCell
                                                        data-apply-outcome={
                                                            r.ApplyOutcome ??
                                                            undefined
                                                        }
                                                    >
                                                        {r.Status &&
                                                            sourceText(
                                                                session?.Source,
                                                                statusKey(
                                                                    r.Status
                                                                )
                                                            )}
                                                        {r.ApplyOutcome && (
                                                            <Typography
                                                                variant='body2'
                                                                color='text.secondary'
                                                            >
                                                                {globalize.translate(
                                                                    applyOutcomeKey(
                                                                        r.ApplyOutcome
                                                                    )
                                                                )}
                                                                {r.RollbackOutcome &&
                                                                    ` · ${globalize.translate(rollbackOutcomeKey(r.RollbackOutcome))}`}
                                                            </Typography>
                                                        )}
                                                    </TableCell>
                                                    <TableCell>
                                                        {describeState(
                                                            r.SourceState
                                                        )}
                                                    </TableCell>
                                                    <TableCell>
                                                        {describeState(
                                                            r.TargetState
                                                        )}
                                                    </TableCell>
                                                </TableRow>
                                            )
                                        )}
                                    </TableBody>
                                </Table>
                                <TablePagination
                                    component='div'
                                    count={records.data?.TotalRecordCount ?? 0}
                                    page={page}
                                    onPageChange={(_, p) => setPage(p)}
                                    rowsPerPage={PAGE_SIZE}
                                    rowsPerPageOptions={[PAGE_SIZE]}
                                />
                            </Box>
                        </>
                    )}
                    {plan && sessionId && canApply && (
                        <ApplyPanel
                            sessionId={sessionId}
                            source={session?.Source}
                            plan={plan}
                            alreadyCreated={alreadyCreated}
                            onStarted={() =>
                                navigate(
                                    `/dashboard/server-import/${sessionId}/report`
                                )
                            }
                        />
                    )}
                    {session?.State === AdoptionSessionState.Planned && (
                        <Box>
                            <Button
                                variant='text'
                                onClick={() =>
                                    navigate(
                                        `/dashboard/server-import/${sessionId}`
                                    )
                                }
                            >
                                {globalize.translate(
                                    'ButtonServerImportEditMapping'
                                )}
                            </Button>
                        </Box>
                    )}
                </Stack>
            </Box>
        </Page>
    );
};

Component.displayName = 'ServerImportReviewPage';
