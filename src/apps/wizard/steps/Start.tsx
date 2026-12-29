import TextField from '@mui/material/TextField';
import React, { useState } from 'react';

import globalize from 'lib/globalize';
import { normalizeLocaleName } from 'lib/globalize/resolveLocale';
import { getLocalizationApi, getSystemApi } from 'lib/tesserafin-sdk';
import type { CountryInfo } from 'lib/tesserafin-sdk/generated/models/country-info';
import type { CultureDto } from 'lib/tesserafin-sdk/generated/models/culture-dto';
import type { LocalizationOption } from 'lib/tesserafin-sdk/generated/models/localization-option';
import type { StartupConfigurationDto } from 'lib/tesserafin-sdk/generated/models/startup-configuration-dto';

import { getStartupApi, useAnswer, wizardApi } from '../api';
import { WizardStep } from '../components/WizardStep';
import { deriveMetadataCountry } from '../utils/metadataCountry';
import {
    browserLocales,
    deriveMetadataLanguage
} from '../utils/metadataLocale';

const codes = (all: (string | null | undefined)[]) =>
    all.filter((code): code is string => !!code);

/** The language that the server writes its tasks and its activity in: the one of this page, if it has it. */
const serverLanguage = (offered: LocalizationOption[]) =>
    offered.find(
        ({ Value }) =>
            normalizeLocaleName(Value ?? '') === globalize.getCurrentLocale()
    )?.Value;

/**
 * The language and the country of the descriptions, which nobody is asked for. A country that cannot
 * be told from the language leaves the one the server has.
 */
const metadataLocale = (
    config: StartupConfigurationDto,
    cultures: CultureDto[],
    countries: CountryInfo[]
): StartupConfigurationDto => {
    const language = deriveMetadataLanguage(
        browserLocales(),
        codes(cultures.map((culture) => culture.TwoLetterISOLanguageName)),
        config.PreferredMetadataLanguage
    );
    const country = deriveMetadataCountry(
        language,
        codes(countries.map((each) => each.TwoLetterISORegionName))
    );
    return {
        PreferredMetadataLanguage: language,
        MetadataCountryCode: country ?? config.MetadataCountryCode
    };
};

/** What the server is called. */
const Start = () => {
    const [typed, setTyped] = useState<string>();
    const { data: current = '' } = useAnswer(['Name'], async (api) => {
        const [startup, system] = await Promise.all([
            getStartupApi(api).getStartupConfiguration(),
            getSystemApi(api).getPublicSystemInfo()
        ]);
        return startup.data.ServerName || system.data.ServerName || '';
    });
    const name = typed ?? current;

    const submit = async () => {
        const api = wizardApi();
        const startup = getStartupApi(api);
        const localization = getLocalizationApi(api);
        const [{ data: config }, cultures, countries, offered] =
            await Promise.all([
                startup.getStartupConfiguration(),
                localization.getCultures(),
                localization.getCountries(),
                localization.getLocalizationOptions()
            ]);
        await startup.updateInitialConfiguration({
            startupConfigurationDto: {
                ...config,
                ...metadataLocale(config, cultures.data, countries.data),
                UICulture: serverLanguage(offered.data) ?? config.UICulture,
                ServerName: name
            }
        });
    };

    return (
        <WizardStep
            step='start'
            title={globalize.translate('WelcomeToProject')}
            submit={submit}
        >
            <p>{globalize.translate('ThisWizardWillGuideYou')}</p>
            <TextField
                id='txtServerName'
                label={globalize.translate('LabelServerName')}
                helperText={globalize.translate('LabelServerNameHelp')}
                value={name}
                onChange={(event) => setTyped(event.target.value)}
                required
                fullWidth
            />
        </WizardStep>
    );
};

export default Start;
