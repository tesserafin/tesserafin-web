import Alert from '@mui/material/Alert';
import React, { type FC } from 'react';

import globalize from 'lib/globalize';

import { refusalCode, refusalKey } from '../utils/messages';

/** Shows a server refusal in words; the code itself stays visible for support. */
const RefusalAlert: FC<{ error: unknown }> = ({ error }) => {
    if (!error) return null;
    const code = refusalCode(error);

    return (
        <Alert severity='error' data-refusal-code={code ?? ''}>
            {globalize.translate(refusalKey(code))}
            {code ? ` (${code})` : ''}
        </Alert>
    );
};

export default RefusalAlert;
