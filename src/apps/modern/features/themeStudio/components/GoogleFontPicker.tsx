import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type FC, useState } from 'react';

import type { FontUpload } from '../draftState';
import { downloadGoogleFont, GOOGLE_FONTS } from '../googleFonts';

const faceValue = (weight: number, italic: boolean) =>
    `${weight}${italic ? ' italic' : ''}`;

/** Downloads a Google Fonts face into the draft's package, on an explicit click. */
export const GoogleFontPicker: FC<{
    onAddFonts: (fonts: readonly FontUpload[]) => void;
    onError: (message: string | null) => void;
}> = ({ onAddFonts, onError }) => {
    const [family, setFamily] = useState(GOOGLE_FONTS[0].family);
    const [face, setFace] = useState('400');
    const [busy, setBusy] = useState(false);

    const font =
        GOOGLE_FONTS.find((candidate) => candidate.family === family) ??
        GOOGLE_FONTS[0];
    const faces = [
        ...font.weights.map((weight) => faceValue(weight, false)),
        ...font.italics.map((weight) => faceValue(weight, true))
    ];
    // A family without the chosen face falls back to its first one.
    const chosen = faces.includes(face) ? face : faces[0];

    const download = async () => {
        setBusy(true);
        const result = await downloadGoogleFont({
            family: font.family,
            weight: Number.parseInt(chosen, 10),
            style: chosen.endsWith('italic') ? 'italic' : 'normal'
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
                Or take one from Google Fonts. Downloading contacts Google,
                which sees your IP address. The files are then kept in the
                theme: using it never contacts Google. All these families are
                under the SIL Open Font License.
            </Typography>
            <Stack
                direction='row'
                useFlexGap
                spacing={1}
                sx={{ alignItems: 'center', flexWrap: 'wrap' }}
            >
                <TextField
                    select
                    size='small'
                    label='Google font'
                    value={font.family}
                    onChange={(event) => setFamily(event.target.value)}
                    sx={{ minWidth: '14rem' }}
                >
                    {GOOGLE_FONTS.map((candidate) => (
                        <MenuItem
                            key={candidate.family}
                            value={candidate.family}
                        >
                            {candidate.family}
                        </MenuItem>
                    ))}
                </TextField>
                <TextField
                    select
                    size='small'
                    label='Weight and style'
                    value={chosen}
                    onChange={(event) => setFace(event.target.value)}
                    sx={{ minWidth: '9rem' }}
                >
                    {faces.map((value) => (
                        <MenuItem key={value} value={value}>
                            {value}
                        </MenuItem>
                    ))}
                </TextField>
                <Button
                    variant='outlined'
                    disabled={busy}
                    onClick={() => void download()}
                >
                    {busy ? 'Downloading…' : 'Download from Google'}
                </Button>
            </Stack>
        </Stack>
    );
};
