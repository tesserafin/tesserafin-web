import Link from '@mui/material/Link';
import TextField from '@mui/material/TextField';
import React, { useState } from 'react';

import {
    fetchProviderKeyStates,
    KEYED_PROVIDERS,
    saveProviderKeys
} from 'apps/dashboard/features/libraries/api/providerKeys';
import globalize from 'lib/globalize';
import { getMetadataProvidersApi } from 'lib/tesserafin-sdk';
import { ProviderKeyState } from 'lib/tesserafin-sdk/generated/models/provider-key-state';

import { useAnswer, wizardApi } from '../api';
import { StepError, WizardStep } from '../components/WizardStep';

const { name, setting, site } = KEYED_PROVIDERS[0];

/** The key that the posters need. It is tried before it is stored, and one can go on without it. */
const Posters = () => {
    const [typed, setTyped] = useState('');
    const { data: stored } = useAnswer(['Keys'], fetchProviderKeyStates);
    const key = typed.trim();

    const submit = async () => {
        if (!key) return;
        const api = wizardApi();
        const { data } = await getMetadataProvidersApi(api).checkTmdbKey({
            providerKeyCheckDto: { ApiKey: key }
        });
        if (data.State !== ProviderKeyState.Accepted)
            throw new StepError(
                globalize.translate(
                    data.State === ProviderKeyState.Unreachable
                        ? 'WizardPostersUnreachable'
                        : 'WizardPostersRefused'
                )
            );

        const form = new FormData();
        form.set(setting, key);
        await saveProviderKeys(api, form);
    };

    const nothingToTest = stored?.[setting]
        ? 'ButtonContinue'
        : 'WizardPostersSkip';

    return (
        <WizardStep
            step='posters'
            title={globalize.translate('WizardPostersTitle')}
            submit={submit}
            submitLabel={globalize.translate(
                key ? 'WizardPostersTest' : nothingToTest
            )}
        >
            <p>{globalize.translate('WizardPostersIntro')}</p>
            <Link href={site} target='_blank' rel='noopener noreferrer'>
                {globalize.translate('GetProviderApiKey', name)}
            </Link>
            <TextField
                id='txtTmdbKey'
                label={globalize.translate('LabelProviderApiKey', name)}
                helperText={globalize.translate(
                    stored?.[setting]
                        ? 'ProviderApiKeyStored'
                        : 'WizardPostersWhichKey'
                )}
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                fullWidth
                slotProps={{
                    htmlInput: {
                        autoComplete: 'off',
                        autoCapitalize: 'off',
                        spellCheck: false
                    }
                }}
            />
            <p>{globalize.translate('WizardPostersWithout')}</p>
        </WizardStep>
    );
};

export default Posters;
