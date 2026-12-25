import Autocomplete, { createFilterOptions } from '@mui/material/Autocomplete';
import Button from 'ui/components/Button/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type FC, useEffect, useState } from 'react';

import type { FontUpload } from '../draftState';
import {
    downloadGoogleFont,
    type GoogleFont,
    loadGoogleFonts
} from '../googleFonts';
import { t } from '../words';

/** The list is about two thousand long; typing reaches the rest. */
const filterOptions = createFilterOptions<GoogleFont>({ limit: 100 });

const LATIN_ONLY = 'none';

/** Downloads a Google Fonts face into the draft's package, on an explicit click. */
export const GoogleFontPicker: FC<{
    onAddFonts: (fonts: readonly FontUpload[]) => void;
    onError: (message: string | null) => void;
}> = ({ onAddFonts, onError }) => {
    const [fonts, setFonts] = useState<readonly GoogleFont[]>([]);
    const [font, setFont] = useState<GoogleFont | null>(null);
    const [face, setFace] = useState('400');
    const [script, setScript] = useState(LATIN_ONLY);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        let mounted = true;
        loadGoogleFonts()
            .then((loaded) => {
                if (mounted) setFonts(loaded);
            })
            .catch(() => {
                if (mounted)
                    onError(t('The list of Google Fonts could not be loaded.'));
            });
        return () => {
            mounted = false;
        };
    }, [onError]);

    // A family without the chosen face or script falls back to its first one.
    const faces = font?.faces ?? [];
    const chosenFace = faces.includes(face) ? face : faces[0];
    const scripts = font
        ? [...(font.hasLatin ? [LATIN_ONLY] : []), ...font.scripts]
        : [];
    const chosenScript = scripts.includes(script) ? script : scripts[0];

    const download = async () => {
        if (!font) return;
        setBusy(true);
        const result = await downloadGoogleFont({
            family: font.family,
            weight: Number.parseInt(chosenFace, 10),
            style: chosenFace.endsWith('italic') ? 'italic' : 'normal',
            script: chosenScript === LATIN_ONLY ? undefined : chosenScript
        });
        setBusy(false);
        if (typeof result === 'string') {
            onError(result);
            return;
        }
        onError(null);
        onAddFonts(result);
    };

    return (
        <Stack spacing={1} data-testid='theme-studio-google-fonts'>
            <Typography variant='body2' color='text.secondary'>
                {t(
                    'Or take one from Google Fonts. Downloading contacts Google, which sees your IP address. The files are then kept in the theme: using it never contacts Google.'
                )}
            </Typography>
            <Stack
                direction='row'
                useFlexGap
                spacing={1}
                sx={{ alignItems: 'center', flexWrap: 'wrap' }}
            >
                <Autocomplete
                    size='small'
                    options={fonts}
                    loading={fonts.length === 0}
                    value={font}
                    onChange={(_event, value) => setFont(value)}
                    getOptionLabel={({ family }) => family}
                    getOptionKey={({ family }) => family}
                    filterOptions={filterOptions}
                    sx={{ minWidth: '16rem' }}
                    renderInput={(params) => (
                        <TextField {...params} label={t('Google font')} />
                    )}
                />
                {font && (
                    <TextField
                        select
                        size='small'
                        label={t('Weight and style')}
                        value={chosenFace}
                        onChange={(event) => setFace(event.target.value)}
                        sx={{ minWidth: '9rem' }}
                    >
                        {faces.map((value) => (
                            <MenuItem key={value} value={value}>
                                {value}
                            </MenuItem>
                        ))}
                    </TextField>
                )}
                {scripts.length > 1 && (
                    <TextField
                        select
                        size='small'
                        label={t('Also cover')}
                        value={chosenScript}
                        onChange={(event) => setScript(event.target.value)}
                        sx={{ minWidth: '9rem' }}
                    >
                        {scripts.map((value) => (
                            <MenuItem key={value} value={value}>
                                {value === LATIN_ONLY ? t('Latin only') : value}
                            </MenuItem>
                        ))}
                    </TextField>
                )}
                <Button
                    variant='outlined'
                    disabled={busy || !font}
                    onClick={() => void download()}
                >
                    {busy ? t('Downloading…') : t('Download from Google')}
                </Button>
            </Stack>
            {font && (
                <Typography variant='caption' color='text.secondary'>
                    {t('Licence: {name}.', { name: font.licence })}
                    {font.hasCjk &&
                        ` ${t('Its Chinese, Japanese or Korean characters are too large for a theme and are not downloaded.')}`}
                </Typography>
            )}
        </Stack>
    );
};
