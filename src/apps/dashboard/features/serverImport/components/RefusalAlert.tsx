import Alert from '@mui/material/Alert';
import React, { type FC } from 'react';

import type { AdoptionSource } from 'lib/tesserafin-sdk';

import { refusalCode, refusalKey } from '../utils/messages';
import { sourceText } from '../utils/sources';

/** Shows a server refusal in words; the code itself stays visible for support. */
const RefusalAlert: FC<{
    error: unknown;
    source: AdoptionSource | undefined;
}> = ({ error, source }) => {
    if (!error) return null;
    const code = refusalCode(error);

    return (
        <Alert severity='error' data-refusal-code={code ?? ''}>
            {sourceText(source, refusalKey(code))}
            {code ? ` (${code})` : ''}
        </Alert>
    );
};

export default RefusalAlert;
