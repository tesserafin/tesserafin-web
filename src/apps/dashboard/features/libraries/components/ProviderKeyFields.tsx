import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React from 'react';

import { KEYED_PROVIDERS, type ProviderKeyStates } from '../api/providerKeys';
import globalize from 'lib/globalize';

interface ProviderKeyFieldsProps {
    stored: ProviderKeyStates;
}

/** The keys of the sources that ask for one. A stored key is never shown: it is replaced or removed. */
export const ProviderKeyFields = ({ stored }: ProviderKeyFieldsProps) => (
    <>
        <Typography variant='h2'>
            {globalize.translate('HeaderMetadataProviders')}
        </Typography>
        <Typography>{globalize.translate('MetadataProvidersHelp')}</Typography>

        {KEYED_PROVIDERS.map(({ name, setting, site }) => (
            <Stack key={setting} spacing={1}>
                <TextField
                    name={setting}
                    type='password'
                    autoComplete='off'
                    label={globalize.translate('LabelProviderApiKey', name)}
                    helperText={globalize.translate(
                        stored[setting]
                            ? 'ProviderApiKeyStored'
                            : 'ProviderApiKeyMissing'
                    )}
                />
                {stored[setting] ? (
                    <FormControlLabel
                        control={<Checkbox name={`Remove${setting}`} />}
                        label={globalize.translate(
                            'RemoveProviderApiKey',
                            name
                        )}
                    />
                ) : (
                    <Link href={site} target='_blank' rel='noopener noreferrer'>
                        {globalize.translate('GetProviderApiKey', name)}
                    </Link>
                )}
            </Stack>
        ))}
    </>
);
