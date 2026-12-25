import Checkbox from '@mui/material/Checkbox';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import React from 'react';

import globalize from 'lib/globalize';

import type { DisplaySettingsValues } from '../types/displaySettingsValues';
import { PreferenceSection } from './PreferenceSection';

interface ItemDetailPreferencesProps {
    onChange: (event: React.SyntheticEvent) => void;
    values: DisplaySettingsValues;
}

export function ItemDetailPreferences({
    onChange,
    values
}: Readonly<ItemDetailPreferencesProps>) {
    return (
        <PreferenceSection title={globalize.translate('ItemDetails')}>
            <FormControl fullWidth>
                <FormControlLabel
                    aria-describedby='display-settings-item-details-banner-description'
                    control={
                        <Checkbox
                            checked={values.enableItemDetailsBanner}
                            onChange={onChange}
                        />
                    }
                    label={globalize.translate('EnableDetailsBanner')}
                    name='enableItemDetailsBanner'
                />
                <FormHelperText id='display-settings-item-details-banner-description'>
                    {globalize.translate('EnableDetailsBannerHelp')}
                </FormHelperText>
            </FormControl>
        </PreferenceSection>
    );
}
