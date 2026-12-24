import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from 'ui/components/Button/Button';
import CircularProgress from '@mui/material/CircularProgress';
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
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import {
    type AdoptionMappingDto,
    AdoptionSessionState,
    AdoptionUserAction
} from 'lib/tesserafin-sdk';
import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { useBuildPlan } from 'apps/dashboard/features/jellyfinImport/api/useBuildPlan';
import { useImportSession } from 'apps/dashboard/features/jellyfinImport/api/useImportSession';
import RefusalAlert from 'apps/dashboard/features/jellyfinImport/components/RefusalAlert';
import {
    replaceUser,
    startingMapping
} from 'apps/dashboard/features/jellyfinImport/utils/mapping';
import { failureKey } from 'apps/dashboard/features/jellyfinImport/utils/messages';
import Page from 'components/Page';
import Loading from 'components/loading/LoadingComponent';
import { useUsers } from 'hooks/useUsers';
import globalize from 'lib/globalize';

const BACK = '/dashboard/jellyfin-import';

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
            id='jellyfinImportSessionPage'
            title={globalize.translate('HeaderJellyfinImport')}
            className='mainAnimatedPage type-interior'
        >
            <Box className='content-primary'>
                <Stack spacing={3}>
                    <Typography variant='h1'>
                        {session?.SourceServerName ||
                            session?.SourceUrl ||
                            globalize.translate('HeaderJellyfinImport')}
                    </Typography>
                    {isError && (
                        <Alert severity='error'>
                            {globalize.translate('UnknownError')}
                        </Alert>
                    )}
                    {session?.SourceVersion && (
                        <Typography color='text.secondary'>
                            {globalize.translate(
                                'JellyfinImportSourceSummary',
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
                            <CircularProgress size={24} />
                            <Typography>
                                {globalize.translate('JellyfinImportCapturing')}
                            </Typography>
                        </Stack>
                    )}

                    {session?.State === AdoptionSessionState.Failed && (
                        <Alert
                            severity='error'
                            data-failure={session.Failure ?? ''}
                        >
                            {globalize.translate(failureKey(session.Failure))}
                        </Alert>
                    )}

                    {ready && mapping && session && (
                        <>
                            <Box>
                                <Typography variant='h2'>
                                    {globalize.translate(
                                        'HeaderJellyfinImportAccounts'
                                    )}
                                </Typography>
                                <Typography color='text.secondary'>
                                    {globalize.translate(
                                        'JellyfinImportAccountsHelp'
                                    )}
                                </Typography>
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
                                                    'LabelJellyfinImportAction'
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                {globalize.translate(
                                                    'LabelJellyfinImportTargetAccount'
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
                                                                    'JellyfinImportStateCount',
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
                                                                    'LabelJellyfinImportAction'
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
                                                                                `JellyfinImportAction${action}`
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
                                                                        'LabelJellyfinImportTargetAccount'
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
                                                                        'LabelJellyfinImportNewAccountName'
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
                                        'HeaderJellyfinImportFolders'
                                    )}
                                </Typography>
                                <Typography color='text.secondary'>
                                    {globalize.translate(
                                        'JellyfinImportFoldersHelp'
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
                                                    label={globalize.translate(
                                                        'LabelJellyfinImportSourceFolder'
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
                                                        'LabelJellyfinImportTargetFolder'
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
                                                    <DeleteIcon />
                                                </IconButton>
                                            </Stack>
                                        )
                                    )}
                                    <Box>
                                        <Button
                                            startIcon={<AddIcon />}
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
                                                'ButtonJellyfinImportAddFolder'
                                            )}
                                        </Button>
                                    </Box>
                                </Stack>
                            </Box>

                            <RefusalAlert error={buildPlan.error} />
                            <Stack direction='row' spacing={2}>
                                <Button
                                    onClick={onBuild}
                                    disabled={buildPlan.isPending}
                                >
                                    {globalize.translate(
                                        'ButtonJellyfinImportBuildPlan'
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
                                            'ButtonJellyfinImportReview'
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

Component.displayName = 'JellyfinImportSessionPage';
