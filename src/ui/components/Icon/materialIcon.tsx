import Box from '@mui/material/Box';
import type { SvgIconProps } from '@mui/material/SvgIcon';
import React, { type ComponentType } from 'react';

import type { IconName } from './Icon';

const SIZES: Partial<Record<string, string>> = {
    inherit: 'inherit',
    small: '1.25rem'
};

/** One of ours where Material asks for one of its own. It says more than a `span` should know. */
export const materialIcon = (name: IconName) =>
    (({ className, fontSize = 'medium', onClick, style, sx }: SvgIconProps) => (
        <Box
            component='span'
            aria-hidden='true'
            data-rf-slot='icon'
            data-rf-icon={name}
            className={className}
            style={style}
            sx={[
                { fontSize: SIZES[fontSize] },
                ...(Array.isArray(sx) ? sx : [sx])
            ]}
            onClick={onClick as never}
        />
    )) as ComponentType<SvgIconProps>;
