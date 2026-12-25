import Alert from '@mui/material/Alert';
import Button from 'ui/components/Button/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type FC, useState } from 'react';

import type {
    ThemeAssetRole,
    ThemeFont,
    ThemeManifest
} from 'themes/platform/contract';
import {
    BOUND_ASSET_ROLES,
    PACKAGE_LIMITS,
    type ThemePackageFile,
    assetProperty,
    describeFont,
    toPackageFile
} from 'themes/platform/themePackage';

import type { FontUpload } from '../draftState';
import { GoogleFontPicker } from './GoogleFontPicker';
import { t } from '../words';

const ROLE_LABELS: Record<ThemeAssetRole, string> = {
    logo: 'Logo',
    wordmark: 'Wordmark',
    monogram: 'Monogram',
    favicon: 'Favicon',
    backdrop: 'Page backdrop',
    loginBackdrop: 'Sign-in backdrop',
    placeholderPoster: 'Placeholder poster',
    placeholderBackdrop: 'Placeholder backdrop'
};

const FAMILY_PATTERN = /^[A-Za-z][A-Za-z0-9 -]{0,39}$/;
const WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900];

/** Reads a picked file into a checked package file. Its type comes from its bytes, never its name. */
async function readPicked(
    input: HTMLInputElement,
    path: string
): Promise<ThemePackageFile | string> {
    const picked = input.files?.[0];
    input.value = '';
    if (!picked) return t('No file was picked.');
    const checked = toPackageFile(
        path,
        new Uint8Array(await picked.arrayBuffer())
    );
    return 'message' in checked ? checked.message : checked;
}

/**
 * The theme package's files (RFC-0007 §7.3): an image per asset role, a WOFF2 per font. Each file
 * is checked on the way in by the same validator the importer and the renderer use.
 */
export const PackageEditor: FC<{
    manifest: ThemeManifest;
    onAsset: (role: ThemeAssetRole, file: ThemePackageFile | null) => void;
    onAddFonts: (fonts: readonly FontUpload[]) => void;
    onRemoveFont: (index: number) => void;
}> = ({ manifest, onAsset, onAddFonts, onRemoveFont }) => {
    const [error, setError] = useState<string | null>(null);
    const [family, setFamily] = useState('');
    const [weight, setWeight] = useState(400);
    const [style, setStyle] = useState<'normal' | 'italic'>('normal');
    const fonts = manifest.fonts ?? [];
    // One row per face: its subset files are added and removed together.
    const faces = fonts
        .map((font, index) => ({ font, index }))
        .filter(
            ({ font, index }) =>
                fonts.findIndex(
                    (other) => describeFont(other) === describeFont(font)
                ) === index
        );
    const familyValid = FAMILY_PATTERN.test(family);

    return (
        <Stack spacing={2} data-testid='theme-studio-package'>
            <Typography variant='h6' component='h3'>
                {t('Images and fonts')}
            </Typography>
            <Typography variant='body2' color='text.secondary'>
                {t(
                    'PNG, JPEG, WebP or AVIF images up to {images} MB, WOFF2 fonts up to {fonts} KB. They stay on this device and travel inside an exported draft; the copy saved to your account keeps neither. They never appear on sign-in, passkeys, the dashboard or the Studio itself.',
                    {
                        images: PACKAGE_LIMITS.imageBytes / 1024 / 1024,
                        fonts: PACKAGE_LIMITS.fontBytes / 1024
                    }
                )}
            </Typography>
            {error && (
                <Alert severity='error' onClose={() => setError(null)}>
                    {error}
                </Alert>
            )}

            {BOUND_ASSET_ROLES.map((role) => {
                const path = manifest.assets?.[role];
                return (
                    <Stack
                        key={role}
                        direction='row'
                        spacing={1}
                        sx={{ alignItems: 'center' }}
                        data-testid={`theme-studio-asset-${role}`}
                    >
                        <Typography sx={{ minWidth: '12rem' }}>
                            {t(ROLE_LABELS[role])}
                        </Typography>
                        <Typography
                            variant='body2'
                            color='text.secondary'
                            sx={{ flex: 1, fontFamily: 'monospace' }}
                        >
                            {path ? `var(${assetProperty(role)})` : t('None')}
                        </Typography>
                        <Button
                            component='label'
                            size='small'
                            variant='outlined'
                        >
                            {path ? t('Replace') : t('Choose')}
                            <input
                                hidden
                                type='file'
                                accept='image/png,image/jpeg,image/webp,image/avif'
                                onChange={async (event) => {
                                    const file = await readPicked(
                                        event.currentTarget,
                                        `assets/${role}`
                                    );
                                    if (typeof file === 'string')
                                        return setError(file);
                                    if (!file.mime.startsWith('image/')) {
                                        return setError(
                                            t(
                                                'This role takes an image, not a font.'
                                            )
                                        );
                                    }
                                    setError(null);
                                    onAsset(role, file);
                                }}
                            />
                        </Button>
                        {path && (
                            <Button
                                size='small'
                                onClick={() => onAsset(role, null)}
                            >
                                {t('Remove')}
                            </Button>
                        )}
                    </Stack>
                );
            })}

            <Typography variant='subtitle1' component='h4'>
                {t('Fonts')}
            </Typography>
            <Typography variant='body2' color='text.secondary'>
                {t(
                    'Name a family here, then use that name in a typography token or in the theme CSS. Keep a fallback after it: where the theme font does not apply, the next family in the stack does.'
                )}
            </Typography>
            {faces.map(({ font, index }) => (
                <Stack
                    key={font.file}
                    direction='row'
                    spacing={1}
                    sx={{ alignItems: 'center' }}
                >
                    <Typography sx={{ flex: 1 }}>
                        {describeFont(font)}
                    </Typography>
                    <Button size='small' onClick={() => onRemoveFont(index)}>
                        {t('Remove')}
                    </Button>
                </Stack>
            ))}
            {fonts.length < PACKAGE_LIMITS.fonts && (
                <Stack
                    direction='row'
                    useFlexGap
                    spacing={1}
                    sx={{ alignItems: 'flex-start', flexWrap: 'wrap' }}
                >
                    <TextField
                        size='small'
                        label={t('Family')}
                        value={family}
                        error={family !== '' && !familyValid}
                        helperText={
                            family !== '' && !familyValid
                                ? t(
                                      'Letters, digits, spaces and hyphens, starting with a letter.'
                                  )
                                : ' '
                        }
                        onChange={(event) => setFamily(event.target.value)}
                    />
                    <TextField
                        select
                        size='small'
                        label={t('Weight')}
                        sx={{ minWidth: '6rem' }}
                        value={weight}
                        onChange={(event) =>
                            setWeight(Number(event.target.value))
                        }
                    >
                        {WEIGHTS.map((w) => (
                            <MenuItem key={w} value={w}>
                                {w}
                            </MenuItem>
                        ))}
                    </TextField>
                    <TextField
                        select
                        size='small'
                        label={t('Style')}
                        sx={{ minWidth: '7rem' }}
                        value={style}
                        onChange={(event) =>
                            setStyle(event.target.value as 'normal' | 'italic')
                        }
                    >
                        <MenuItem value='normal'>{t('Normal')}</MenuItem>
                        <MenuItem value='italic'>{t('Italic')}</MenuItem>
                    </TextField>
                    <Button
                        component='label'
                        variant='outlined'
                        disabled={!familyValid}
                    >
                        {t('Add WOFF2')}
                        <input
                            hidden
                            type='file'
                            accept='.woff2,font/woff2'
                            onChange={async (event) => {
                                const file = await readPicked(
                                    event.currentTarget,
                                    'fonts/font'
                                );
                                if (typeof file === 'string')
                                    return setError(file);
                                if (file.mime !== 'font/woff2') {
                                    return setError(
                                        t('A font must be a WOFF2 file.')
                                    );
                                }
                                setError(null);
                                onAddFonts([
                                    { font: { family, weight, style }, file }
                                ]);
                                setFamily('');
                            }}
                        />
                    </Button>
                </Stack>
            )}
            {fonts.length < PACKAGE_LIMITS.fonts && (
                <GoogleFontPicker onAddFonts={onAddFonts} onError={setError} />
            )}
        </Stack>
    );
};
