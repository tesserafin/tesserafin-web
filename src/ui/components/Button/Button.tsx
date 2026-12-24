// biome-ignore lint/style/noRestrictedImports: the one place that wraps it.
import MuiButton, { type ButtonProps } from '@mui/material/Button';
import React, { forwardRef } from 'react';

import './Button.scss';

/** One thing to do here, another thing one can do, or a link and the buttons of a bar. */
const ROLE = { contained: 'main', outlined: 'second', text: 'quiet' } as const;

const TONE: Partial<Record<string, string>> = {
    error: 'danger',
    warning: 'warning',
    inherit: 'inherit'
};

/**
 * The button of the app. `Button.scss` and the theme draw it, from the role and the tone it says:
 * Material gives it its behaviour only.
 */
const Button = forwardRef<HTMLButtonElement, ButtonProps>(
    (
        {
            variant = 'contained',
            color = 'primary',
            size,
            startIcon,
            endIcon,
            ...props
        },
        ref
    ) => (
        <MuiButton
            ref={ref}
            data-rf-slot='button'
            data-rf-button={ROLE[variant as keyof typeof ROLE]}
            data-rf-tone={TONE[color]}
            data-rf-size={size}
            variant={variant}
            color={color}
            startIcon={
                startIcon && <span data-rf-slot='button-icon'>{startIcon}</span>
            }
            endIcon={
                endIcon && <span data-rf-slot='button-icon'>{endIcon}</span>
            }
            {...props}
        />
    )
) as typeof MuiButton;

export default Button;
