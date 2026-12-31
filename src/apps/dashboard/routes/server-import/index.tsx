import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from 'ui/components/Button/Button';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import React, { useCallback, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import { useDeleteImportSession } from 'apps/dashboard/features/serverImport/api/useDeleteImportSession';
import { useImportSessions } from 'apps/dashboard/features/serverImport/api/useImportSessions';
import { useStartImport } from 'apps/dashboard/features/serverImport/api/useStartImport';
import RefusalAlert from 'apps/dashboard/features/serverImport/components/RefusalAlert';
import {
    DEFAULT_PORT,
    sourceText
} from 'apps/dashboard/features/serverImport/utils/sources';
import Page from 'components/Page';
import Loading from 'components/loading/LoadingComponent';
import globalize from 'lib/globalize';
import { AdoptionSource } from 'lib/tesserafin-sdk';
import { Icon } from 'ui/components/Icon/Icon';

export const Component = () => {
    const navigate = useNavigate();
    const { data: sessions, isPending, isError } = useImportSessions();
    const startImport = useStartImport();
    const deleteSession = useDeleteImportSession();
    const [source, setSource] = useState<AdoptionSource>(
        AdoptionSource.Jellyfin
    );
    const [serverUrl, setServerUrl] = useState('');
    const [apiKey, setApiKey] = useState('');

    const onSubmit = useCallback(
        (e: FormEvent) => {
            e.preventDefault();
            startImport.mutate(
                {
                    Source: source,
                    ServerUrl: serverUrl.trim(),
                    ApiKey: apiKey
                },
                {
                    onSuccess: (session) => {
                        // The key is not kept anywhere in the page once the server has it.
                        setApiKey('');
                        if (session.Id)
                            navigate(`/dashboard/server-import/${session.Id}`);
                    }
                }
            );
        },
        [apiKey, navigate, serverUrl, source, startImport]
    );

    if (isPending) return <Loading />;

    return (
        <Page
            id='serverImportPage'
            title={globalize.translate('HeaderServerImport')}
            className='type-interior'
        >
            <Box className='content-primary'>
                <Stack spacing={3}>
                    <Typography variant='h1'>
                        {globalize.translate('HeaderServerImport')}
                    </Typography>
                    <Typography>
                        {globalize.translate('ServerImportIntro')}
                    </Typography>
                    <Box component='form' onSubmit={onSubmit}>
                        <Stack spacing={2}>
                            <ToggleButtonGroup
                                exclusive
                                value={source}
                                onChange={(_, value: AdoptionSource | null) =>
                                    value && setSource(value)
                                }
                                aria-label={globalize.translate(
                                    'LabelServerImportSource'
                                )}
                            >
                                {Object.values(AdoptionSource).map((name) => (
                                    <ToggleButton key={name} value={name}>
                                        {name}
                                    </ToggleButton>
                                ))}
                            </ToggleButtonGroup>
                            <TextField
                                id='serverImportServerUrl'
                                label={sourceText(
                                    source,
                                    'LabelServerImportServerUrl'
                                )}
                                helperText={globalize.translate(
                                    'ServerImportServerUrlHelp',
                                    DEFAULT_PORT[source]
                                )}
                                value={serverUrl}
                                onChange={(e) => setServerUrl(e.target.value)}
                                required
                                type='url'
                                autoComplete='off'
                            />
                            <TextField
                                id='serverImportApiKey'
                                label={sourceText(
                                    source,
                                    'LabelServerImportKey'
                                )}
                                helperText={sourceText(
                                    source,
                                    'ServerImportKeyHelp'
                                )}
                                value={apiKey}
                                onChange={(e) => setApiKey(e.target.value)}
                                required
                                type='password'
                                autoComplete='off'
                            />
                            <RefusalAlert
                                error={startImport.error}
                                source={source}
                            />
                            <Box>
                                <Button
                                    type='submit'
                                    disabled={startImport.isPending}
                                >
                                    {sourceText(
                                        source,
                                        'ButtonServerImportConnect'
                                    )}
                                </Button>
                            </Box>
                        </Stack>
                    </Box>

                    {isError && (
                        <Alert severity='error'>
                            {globalize.translate('UnknownError')}
                        </Alert>
                    )}
                    {!!sessions?.length && (
                        <Box>
                            <Typography variant='h2'>
                                {globalize.translate(
                                    'HeaderServerImportSessions'
                                )}
                            </Typography>
                            <List>
                                {sessions.map((session) => (
                                    <ListItem
                                        key={session.Id}
                                        disablePadding
                                        secondaryAction={
                                            <Tooltip
                                                title={globalize.translate(
                                                    'Delete'
                                                )}
                                            >
                                                <IconButton
                                                    edge='end'
                                                    color='error'
                                                    aria-label={globalize.translate(
                                                        'Delete'
                                                    )}
                                                    disabled={
                                                        deleteSession.isPending
                                                    }
                                                    onClick={() =>
                                                        session.Id &&
                                                        deleteSession.mutate(
                                                            session.Id
                                                        )
                                                    }
                                                >
                                                    <Icon name='delete' />
                                                </IconButton>
                                            </Tooltip>
                                        }
                                    >
                                        <ListItemButton
                                            onClick={() =>
                                                navigate(
                                                    `/dashboard/server-import/${session.Id}`
                                                )
                                            }
                                        >
                                            <ListItemText
                                                primary={
                                                    session.SourceServerName ||
                                                    session.SourceUrl
                                                }
                                                secondary={[
                                                    session.SourceVersion &&
                                                        `${session.Source} ${session.SourceVersion}`,
                                                    session.State &&
                                                        sourceText(
                                                            session.Source,
                                                            `ServerImportState${session.State}`
                                                        ),
                                                    session.CreatedAt &&
                                                        new Date(
                                                            session.CreatedAt
                                                        ).toLocaleString()
                                                ]
                                                    .filter(Boolean)
                                                    .join(' · ')}
                                            />
                                        </ListItemButton>
                                    </ListItem>
                                ))}
                            </List>
                        </Box>
                    )}
                </Stack>
            </Box>
        </Page>
    );
};

Component.displayName = 'ServerImportPage';
