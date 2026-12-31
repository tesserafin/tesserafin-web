import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from 'ui/components/Button/Button';
import { Loading as Busy } from 'ui/components/Loading/Loading';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
    type AdoptionMappingDto,
    AdoptionSessionState,
    AdoptionUserAction
} from 'lib/tesserafin-sdk';
import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { useBuildPlan } from 'apps/dashboard/features/serverImport/api/useBuildPlan';
import { useImportSession } from 'apps/dashboard/features/serverImport/api/useImportSession';
import RefusalAlert from 'apps/dashboard/features/serverImport/components/RefusalAlert';
import {
    replaceUser,
    startingMapping
} from 'apps/dashboard/features/serverImport/utils/mapping';
import { failureKey } from 'apps/dashboard/features/serverImport/utils/messages';
import { sourceText } from 'apps/dashboard/features/serverImport/utils/sources';
import Page from 'components/Page';
import Loading from 'components/loading/LoadingComponent';
import { useUsers } from 'hooks/useUsers';
import globalize from 'lib/globalize';
import { Icon } from 'ui/components/Icon/Icon';

const BACK = '/dashboard/server-import';

export const Component = () => {
    const { sessionId } = useParams();
    const navigate = useNavigate();
    const { data: session, isPending, isError } = useImportSession(sessionId);
    const { data: users } = useUsers();
    const buildPlan = useBuildPlan(sessionId ?? '');
    const [mapping, setMapping] = useState<AdoptionMappingDto | null>(null);

    const ready =
        session?.State === AdoptionSessionState.Captured ||
        session?.State === AdoptionSessionState.Planned;

    // The page stays when the address goes to another import: its choices are not those of this one.
    useEffect(() => setMapping(null), [sessionId]);

    useEffect(() => {
        if (ready && session && !mapping) setMapping(startingMapping(session));
    }, [mapping, ready, session]);

    const onBuild = useCallback(() => {
        if (!mapping) return;
        buildPlan.mutate(mapping, {
            onSuccess: () => navigate(`${BACK}/${sessionId}/review`)
        });
    }, [buildPlan, mapping, navigate, sessionId]);

    const setPath = useCallback(
        (index: number, field: 'Source' | 'Target', value: string) =>
            setMapping(
                (m) =>
                    m && {
                        ...m,
                        Paths: (m.Paths ?? []).map((p, i) =>
                            i === index ? { ...p, [field]: value } : p
                        )
                    }
            ),
        []
    );

    if (isPending) return <Loading />;

    return (
        <Page
            id='serverImportSessionPage'
            title={globalize.translate('HeaderServerImport')}
            className='type-interior'
        >
            <Box className='content-primary'>
                <Stack spacing={3}>
                    <Typography variant='h1'>
                        {session?.SourceServerName ||
                            session?.SourceUrl ||
                            globalize.translate('HeaderServerImport')}
                    </Typography>
                    {isError && (
                        <Alert severity='error'>
                            {globalize.translate('UnknownError')}
                        </Alert>
                    )}
                    {session?.SourceVersion && (
                        <Typography color='text.secondary'>
                            {sourceText(
                                session.Source,
                                'ServerImportSourceSummary',
                                session.SourceVersion,
                                session.SourceUsers?.length ?? 0,
                                session.ItemCount ?? 0
                            )}
                        </Typography>
                    )}

                    {session?.State === AdoptionSessionState.Capturing && (
                        <Stack
                            direction='row'
                            spacing={2}
                            sx={{ alignItems: 'center' }}
                            role='status'
                        >
                            <Busy size='1.5rem' />
                            <Typography>
                                {sourceText(
                                    session.Source,
                                    'ServerImportCapturing'
                                )}
                            </Typography>
                        </Stack>
                    )}

                    {session?.State === AdoptionSessionState.Failed && (
                        <Alert
                            severity='error'
                            data-failure={session.Failure ?? ''}
                        >
                            {sourceText(
                                session.Source,
                                failureKey(session.Failure)
                            )}
                        </Alert>
                    )}

                    {ready && mapping && session && (
                        <>
                            <Box>
                                <Typography variant='h2'>
                                    {globalize.translate(
                                        'HeaderServerImportAccounts'
                                    )}
                                </Typography>
                                <Typography color='text.secondary'>
                                    {sourceText(
                                        session.Source,
                                        'ServerImportAccountsHelp'
                                    )}
                                </Typography>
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
                                                    session.Source,
                                                    'LabelServerImportSourceAccount'
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                {globalize.translate(
                                                    'LabelServerImportAction'
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                {globalize.translate(
                                                    'LabelServerImportTargetAccount'
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {(session.SourceUsers ?? []).map(
                                            (source) => {
                                                const entry =
                                                    mapping.Users?.find(
                                                        (u) =>
                                                            u.SourceUserId ===
                                                            source.Id
                                                    ) ?? {
                                                        SourceUserId: source.Id,
                                                        Action: AdoptionUserAction.Skip
                                                    };
                                                return (
                                                    <TableRow
                                                        key={source.Id}
                                                        data-source-user={
                                                            source.Name
                                                        }
                                                    >
                                                        <TableCell>
                                                            {source.Name}
                                                            <Typography
                                                                variant='body2'
                                                                color='text.secondary'
                                                            >
                                                                {globalize.translate(
                                                                    'ServerImportStateCount',
                                                                    source.StateCount ??
                                                                        0
                                                                )}
                                                            </Typography>
                                                        </TableCell>
                                                        <TableCell>
                                                            <TextField
                                                                select
                                                                size='small'
                                                                label={globalize.translate(
                                                                    'LabelServerImportAction'
                                                                )}
                                                                value={
                                                                    entry.Action ??
                                                                    AdoptionUserAction.Skip
                                                                }
                                                                onChange={(e) =>
                                                                    setMapping(
                                                                        (m) =>
                                                                            m &&
                                                                            replaceUser(
                                                                                m,
                                                                                {
                                                                                    SourceUserId:
                                                                                        source.Id,
                                                                                    Action: e
                                                                                        .target
                                                                                        .value as AdoptionUserAction,
                                                                                    TargetUserId:
                                                                                        e
                                                                                            .target
                                                                                            .value ===
                                                                                        AdoptionUserAction.Map
                                                                                            ? entry.TargetUserId
                                                                                            : null,
                                                                                    NewAccountName:
                                                                                        e
                                                                                            .target
                                                                                            .value ===
                                                                                        AdoptionUserAction.Create
                                                                                            ? (entry.NewAccountName ??
                                                                                              source.Name)
                                                                                            : null
                                                                                }
                                                                            )
                                                                    )
                                                                }
                                                            >
                                                                {Object.values(
                                                                    AdoptionUserAction
                                                                ).map(
                                                                    (
                                                                        action
                                                                    ) => (
                                                                        <MenuItem
                                                                            key={
                                                                                action
                                                                            }
                                                                            value={
                                                                                action
                                                                            }
                                                                        >
                                                                            {globalize.translate(
                                                                                `ServerImportAction${action}`
                                                                            )}
                                                                        </MenuItem>
                                                                    )
                                                                )}
                                                            </TextField>
                                                        </TableCell>
                                                        <TableCell>
                                                            {entry.Action ===
                                                                AdoptionUserAction.Map && (
                                                                <TextField
                                                                    select
                                                                    size='small'
                                                                    fullWidth
                                                                    label={globalize.translate(
                                                                        'LabelServerImportTargetAccount'
                                                                    )}
                                                                    value={
                                                                        entry.TargetUserId ??
                                                                        ''
                                                                    }
                                                                    onChange={(
                                                                        e
                                                                    ) =>
                                                                        setMapping(
                                                                            (
                                                                                m
                                                                            ) =>
                                                                                m &&
                                                                                replaceUser(
                                                                                    m,
                                                                                    {
                                                                                        ...entry,
                                                                                        TargetUserId:
                                                                                            e
                                                                                                .target
                                                                                                .value
                                                                                    }
                                                                                )
                                                                        )
                                                                    }
                                                                >
                                                                    {(
                                                                        users ??
                                                                        []
                                                                    ).map(
                                                                        (
                                                                            user
                                                                        ) => (
                                                                            <MenuItem
                                                                                key={
                                                                                    user.Id
                                                                                }
                                                                                value={
                                                                                    user.Id
                                                                                }
                                                                            >
                                                                                {
                                                                                    user.Name
                                                                                }
                                                                            </MenuItem>
                                                                        )
                                                                    )}
                                                                </TextField>
                                                            )}
                                                            {entry.Action ===
                                                                AdoptionUserAction.Create && (
                                                                <TextField
                                                                    size='small'
                                                                    fullWidth
                                                                    label={globalize.translate(
                                                                        'LabelServerImportNewAccountName'
                                                                    )}
                                                                    value={
                                                                        entry.NewAccountName ??
                                                                        ''
                                                                    }
                                                                    onChange={(
                                                                        e
                                                                    ) =>
                                                                        setMapping(
                                                                            (
                                                                                m
                                                                            ) =>
                                                                                m &&
                                                                                replaceUser(
                                                                                    m,
                                                                                    {
                                                                                        ...entry,
                                                                                        NewAccountName:
                                                                                            e
                                                                                                .target
                                                                                                .value
                                                                                    }
                                                                                )
                                                                        )
                                                                    }
                                                                />
                                                            )}
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            }
                                        )}
                                    </TableBody>
                                </Table>
                            </Box>

                            <Box>
                                <Typography variant='h2'>
                                    {globalize.translate(
                                        'HeaderServerImportFolders'
                                    )}
                                </Typography>
                                <Typography color='text.secondary'>
                                    {sourceText(
                                        session.Source,
                                        'ServerImportFoldersHelp'
                                    )}
                                </Typography>
                                {!!session.SourceLibraries?.length && (
                                    <Typography
                                        variant='body2'
                                        color='text.secondary'
                                        sx={{ mt: 1 }}
                                    >
                                        {session.SourceLibraries.map(
                                            (l) =>
                                                `${l.Name}: ${(l.Locations ?? []).join(', ')}`
                                        ).join(' · ')}
                                    </Typography>
                                )}
                                <Stack spacing={1} sx={{ mt: 2 }}>
                                    {(mapping.Paths ?? []).map(
                                        (path, index) => (
                                            <Stack
                                                key={index}
                                                direction='row'
                                                spacing={1}
                                                sx={{ alignItems: 'center' }}
                                                data-path-row
                                            >
                                                <TextField
                                                    size='small'
                                                    fullWidth
                                                    label={sourceText(
                                                        session.Source,
                                                        'LabelServerImportSourceFolder'
                                                    )}
                                                    value={path.Source}
                                                    onChange={(e) =>
                                                        setPath(
                                                            index,
                                                            'Source',
                                                            e.target.value
                                                        )
                                                    }
                                                />
                                                <TextField
                                                    size='small'
                                                    fullWidth
                                                    label={globalize.translate(
                                                        'LabelServerImportTargetFolder'
                                                    )}
                                                    value={path.Target}
                                                    onChange={(e) =>
                                                        setPath(
                                                            index,
                                                            'Target',
                                                            e.target.value
                                                        )
                                                    }
                                                />
                                                <IconButton
                                                    aria-label={globalize.translate(
                                                        'Delete'
                                                    )}
                                                    onClick={() =>
                                                        setMapping(
                                                            (m) =>
                                                                m && {
                                                                    ...m,
                                                                    Paths: (
                                                                        m.Paths ??
                                                                        []
                                                                    ).filter(
                                                                        (
                                                                            _,
                                                                            i
                                                                        ) =>
                                                                            i !==
                                                                            index
                                                                    )
                                                                }
                                                        )
                                                    }
                                                >
                                                    <Icon name='delete' />
                                                </IconButton>
                                            </Stack>
                                        )
                                    )}
                                    <Box>
                                        <Button
                                            startIcon={<Icon name='add' />}
                                            variant='text'
                                            onClick={() =>
                                                setMapping(
                                                    (m) =>
                                                        m && {
                                                            ...m,
                                                            Paths: [
                                                                ...(m.Paths ??
                                                                    []),
                                                                {
                                                                    Source: '',
                                                                    Target: ''
                                                                }
                                                            ]
                                                        }
                                                )
                                            }
                                        >
                                            {globalize.translate(
                                                'ButtonServerImportAddFolder'
                                            )}
                                        </Button>
                                    </Box>
                                </Stack>
                            </Box>

                            <RefusalAlert
                                error={buildPlan.error}
                                source={session.Source}
                            />
                            <Stack direction='row' spacing={2}>
                                <Button
                                    onClick={onBuild}
                                    disabled={buildPlan.isPending}
                                >
                                    {globalize.translate(
                                        'ButtonServerImportBuildPlan'
                                    )}
                                </Button>
                                {session.State ===
                                    AdoptionSessionState.Planned && (
                                    <Button
                                        variant='outlined'
                                        onClick={() =>
                                            navigate(
                                                `${BACK}/${sessionId}/review`
                                            )
                                        }
                                    >
                                        {globalize.translate(
                                            'ButtonServerImportReview'
                                        )}
                                    </Button>
                                )}
                            </Stack>
                        </>
                    )}

                    <Box>
                        <Button variant='text' onClick={() => navigate(BACK)}>
                            {globalize.translate('ButtonBack')}
                        </Button>
                    </Box>
                </Stack>
            </Box>
        </Page>
    );
};

Component.displayName = 'ServerImportSessionPage';
