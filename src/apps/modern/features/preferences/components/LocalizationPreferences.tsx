import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import InputLabel from '@mui/material/InputLabel';
import Link from '@mui/material/Link';
import MenuItem from '@mui/material/MenuItem';
import Select, { SelectChangeEvent } from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import React from 'react';

import { DATE_LOCALE_OPTIONS } from 'apps/modern/features/preferences/constants/locales';
import { appHost } from 'components/apphost';
import { AppFeature } from 'constants/appFeature';
import globalize from 'lib/globalize';
import locales from 'lib/globalize/locales';
import datetime from 'scripts/datetime';

import type { DisplaySettingsValues } from '../types/displaySettingsValues';
import { PreferenceSection } from './PreferenceSection';

interface LocalizationPreferencesProps {
    onChange: (event: SelectChangeEvent) => void;
    values: DisplaySettingsValues;
}

export function LocalizationPreferences({
    onChange,
    values
}: Readonly<LocalizationPreferencesProps>) {
    if (
        !appHost.supports(AppFeature.DisplayLanguage) &&
        !datetime.supportsLocalization()
    ) {
        return null;
    }
    return (
        <PreferenceSection title={globalize.translate('Localization')}>
            {appHost.supports(AppFeature.DisplayLanguage) && (
                <FormControl fullWidth>
                    <InputLabel id='display-settings-language-label'>
                        {globalize.translate('LabelDisplayLanguage')}
                    </InputLabel>
                    <Select
                        aria-describedby='display-settings-language-description'
                        inputProps={{
                            name: 'language'
                        }}
                        labelId='display-settings-language-label'
                        onChange={onChange}
                        value={values.language}
                    >
                        <MenuItem value='auto'>
                            {globalize.translate('Auto')}
                        </MenuItem>
                        {locales.map(({ lang, name }) => (
                            <MenuItem key={lang} value={lang}>
                                {name}
                            </MenuItem>
                        ))}
                    </Select>
                    <FormHelperText
                        component={Stack}
                        sx={{ alignItems: 'flex-start' }}
                        id='display-settings-language-description'
                    >
                        <span>
                            {globalize.translate('LabelDisplayLanguageHelp')}
                        </span>
                        {appHost.supports(AppFeature.ExternalLinks) && (
                            <Link
                                href='https://github.com/tesserafin/tesserafin-web'
                                rel='noopener noreferrer'
                                target='_blank'
                            >
                                {globalize.translate(
                                    'LearnHowYouCanContribute'
                                )}
                            </Link>
                        )}
                    </FormHelperText>
                </FormControl>
            )}

            {datetime.supportsLocalization() && (
                <FormControl fullWidth>
                    <InputLabel id='display-settings-locale-label'>
                        {globalize.translate('LabelDateTimeLocale')}
                    </InputLabel>
                    <Select
                        inputProps={{
                            name: 'dateTimeLocale'
                        }}
                        labelId='display-settings-locale-label'
                        onChange={onChange}
                        value={values.dateTimeLocale}
                    >
                        <MenuItem value='auto'>
                            {globalize.translate('Auto')}
                        </MenuItem>
                        {DATE_LOCALE_OPTIONS.map(({ value, label }) => (
                            <MenuItem key={value} value={value}>
                                {label}
                            </MenuItem>
                        ))}
                    </Select>
                </FormControl>
            )}
        </PreferenceSection>
    );
}
