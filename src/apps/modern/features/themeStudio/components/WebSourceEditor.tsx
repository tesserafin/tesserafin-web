import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import React, { type FC, useEffect, useMemo, useRef, useState } from 'react';

import {
    PUBLISHED_SLOTS,
    WEB_SOURCE_MAX_LENGTH,
    validateWebSource
} from 'themes/platform/webSource';

/** How long typing may pause before the CSS becomes a draft change (one undo step, not one per key). */
const COMMIT_DELAY_MS = 400;

const SLOT_LIST = [...PUBLISHED_SLOTS].sort().join(', ');

/**
 * The Web source layer's editor (RFC-0007 §7): the theme's own CSS, checked as it is typed by the
 * same compiler the importer and the renderer use, so what the Studio accepts is what applies.
 */
export const WebSourceEditor: FC<{
    css: string;
    onChange: (css: string) => void;
}> = ({ css, onChange }) => {
    const [value, setValue] = useState(css);
    const pending = useRef<ReturnType<typeof setTimeout>>(undefined);

    // An undo, a redo or an import replaces the draft: follow it.
    useEffect(() => setValue(css), [css]);
    useEffect(() => () => clearTimeout(pending.current), []);

    const issues = useMemo(
        () =>
            value.trim() === ''
                ? []
                : validateWebSource({ kind: 'css', css: value }),
        [value]
    );

    const update = (next: string) => {
        setValue(next);
        clearTimeout(pending.current);
        pending.current = setTimeout(() => onChange(next), COMMIT_DELAY_MS);
    };

    return (
        <Stack spacing={1.5}>
            <Typography variant='h3' component='h3'>
                Theme CSS
            </Typography>
            <Typography variant='body2' color='text.secondary'>
                Style published slots with your own CSS. Every rule names a
                slot, such as <code>[data-rf-slot=&quot;media-card&quot;]</code>
                , or is <code>:root</code>. Images, fonts, classes, ids,{' '}
                <code>!important</code> and focus outlines are not accepted, and
                animations only play for people who have not asked for reduced
                motion. Sign-in, passkeys, administration and this Studio never
                receive theme CSS.
            </Typography>
            <TextField
                label='CSS'
                value={value}
                onChange={(event) => update(event.target.value)}
                onBlur={() => {
                    clearTimeout(pending.current);
                    if (value !== css) onChange(value);
                }}
                multiline
                minRows={6}
                maxRows={24}
                fullWidth
                error={issues.length > 0}
                slotProps={{
                    htmlInput: {
                        maxLength: WEB_SOURCE_MAX_LENGTH,
                        spellCheck: false,
                        'aria-describedby': 'rf-web-source-slots',
                        style: {
                            fontFamily: 'ui-monospace, monospace',
                            fontSize: '0.85rem'
                        }
                    }
                }}
            />
            <Typography
                id='rf-web-source-slots'
                variant='caption'
                color='text.secondary'
            >
                Published slots: {SLOT_LIST}.
            </Typography>
            {issues.length > 0 && (
                <Alert severity='error' role='status'>
                    <AlertTitle>This CSS is not accepted yet</AlertTitle>
                    <ul>
                        {issues.map((issue) => (
                            <li key={issue.message}>{issue.message}</li>
                        ))}
                    </ul>
                </Alert>
            )}
        </Stack>
    );
};
