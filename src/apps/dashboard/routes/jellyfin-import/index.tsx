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
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import DeleteIcon from '@mui/icons-material/Delete';
import React, { useCallback, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';

import { useDeleteImportSession } from 'apps/dashboard/features/jellyfinImport/api/useDeleteImportSession';
import { useImportSessions } from 'apps/dashboard/features/jellyfinImport/api/useImportSessions';
import { useStartImport } from 'apps/dashboard/features/jellyfinImport/api/useStartImport';
import RefusalAlert from 'apps/dashboard/features/jellyfinImport/components/RefusalAlert';
import Page from 'components/Page';
import Loading from 'components/loading/LoadingComponent';
import globalize from 'lib/globalize';

export const Component = () => {
    const navigate = useNavigate();
    const { data: sessions, isPending, isError } = useImportSessions();
    const startImport = useStartImport();
    const deleteSession = useDeleteImportSession();
    const [serverUrl, setServerUrl] = useState('');
    const [apiKey, setApiKey] = useState('');

    const onSubmit = useCallback(
        (e: FormEvent) => {
            e.preventDefault();
            startImport.mutate(
                { ServerUrl: serverUrl.trim(), ApiKey: apiKey },
                {
                    onSuccess: (session) => {
                        // The key is not kept anywhere in the page once the server has it.
                        setApiKey('');
                        if (session.Id)
                            navigate(
                                `/dashboard/jellyfin-import/${session.Id}`
                            );
                    }
                }
            );
        },
        [apiKey, navigate, serverUrl, startImport]
    );

    if (isPending) return <Loading />;

    return (
        <Page
            id='jellyfinImportPage'
            title={globalize.translate('HeaderJellyfinImport')}
            className='mainAnimatedPage type-interior'
        >
            <Box className='content-primary'>
                <Stack spacing={3}>
                    <Typography variant='h1'>
                        {globalize.translate('HeaderJellyfinImport')}
                    </Typography>
                    <Typography>
                        {globalize.translate('JellyfinImportIntro')}
                    </Typography>
                    <Box component='form' onSubmit={onSubmit}>
                        <Stack spacing={2}>
                            <TextField
                                id='jellyfinImportServerUrl'
                                label={globalize.translate(
                                    'LabelJellyfinImportServerUrl'
                                )}
                                helperText={globalize.translate(
                                    'JellyfinImportServerUrlHelp'
                                )}
                                value={serverUrl}
                                onChange={(e) => setServerUrl(e.target.value)}
                                required
                                type='url'
                                autoComplete='off'
                            />
                            <TextField
                                id='jellyfinImportApiKey'
                                label={globalize.translate(
                                    'LabelJellyfinImportApiKey'
                                )}
                                helperText={globalize.translate(
                                    'JellyfinImportApiKeyHelp'
                                )}
                                value={apiKey}
                                onChange={(e) => setApiKey(e.target.value)}
                                required
                                type='password'
                                autoComplete='off'
                            />
                            <RefusalAlert error={startImport.error} />
                            <Box>
                                <Button
                                    type='submit'
                                    disabled={startImport.isPending}
                                >
                                    {globalize.translate(
                                        'ButtonJellyfinImportConnect'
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
                                    'HeaderJellyfinImportSessions'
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
                                                    <DeleteIcon />
                                                </IconButton>
                                            </Tooltip>
                                        }
                                    >
                                        <ListItemButton
                                            onClick={() =>
                                                navigate(
                                                    `/dashboard/jellyfin-import/${session.Id}`
                                                )
                                            }
                                        >
                                            <ListItemText
                                                primary={
                                                    session.SourceServerName ||
                                                    session.SourceUrl
                                                }
                                                secondary={[
                                                    session.SourceVersion,
                                                    session.State &&
                                                        globalize.translate(
                                                            `JellyfinImportState${session.State}`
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

Component.displayName = 'JellyfinImportPage';
