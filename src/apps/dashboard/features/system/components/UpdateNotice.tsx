import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import MuiLink from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import React from 'react';
import { Link as RouterLink } from 'react-router-dom';

import globalize from 'lib/globalize';
import { UpdateState } from 'lib/tesserafin-sdk/generated/models/update-state';

import useServerUpdate from '../api/useServerUpdate';

/** Says that a newer version of the server is published. Without one, it shows nothing. */
const UpdateNotice = () => {
    const { data: update } = useServerUpdate();

    if (update?.State !== UpdateState.Available) return null;

    return (
        <Alert severity='info' sx={{ marginBottom: 3 }}>
            <AlertTitle>
                {globalize.translate('ServerUpdateAvailable', update.Version)}
            </AlertTitle>
            {globalize.translate('ServerUpdateAvailableHelp')}
            <Stack direction='row' spacing={2} sx={{ marginTop: 1 }}>
                <MuiLink
                    href={update.NotesUrl ?? undefined}
                    target='_blank'
                    rel='noopener noreferrer'
                >
                    {globalize.translate('ServerUpdateNotes')}
                </MuiLink>
                <MuiLink component={RouterLink} to='/dashboard/backups'>
                    {globalize.translate('HeaderBackups')}
                </MuiLink>
            </Stack>
        </Alert>
    );
};

export default UpdateNotice;
