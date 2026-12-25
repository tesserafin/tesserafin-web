import React, {
    type ComponentPropsWithRef,
    type CSSProperties,
    type FC
} from 'react';

import { progressStyle } from './progressStyle';

export interface ProgressProps extends ComponentPropsWithRef<'span'> {
    /** What moves on: a bar alone says nothing. */
    label: string;
    /** From 0 to 100; without it, nobody knows how long it takes. */
    value?: number;
    /** From 0 to 100: what is ready beyond the value. */
    buffer?: number;
    tone?: 'main' | 'success' | 'warning' | 'danger';
    /** A ring around its children instead of a bar. */
    kind?: 'bar' | 'ring';
}

/** How far something is, drawn by `Progress.scss` from what the theme chose. */
export const Progress: FC<ProgressProps> = ({
    label,
    value,
    buffer,
    tone = 'main',
    kind = 'bar',
    style,
    ...rest
}) => (
    <span
        {...rest}
        data-rf-slot='progress'
        data-rf-progress={kind}
        data-rf-tone={tone === 'main' ? undefined : tone}
        data-rf-busy={value === undefined ? '' : undefined}
        role='progressbar'
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value === undefined ? undefined : Math.round(value)}
        style={{ ...style, ...(progressStyle(value, buffer) as CSSProperties) }}
    />
);

export default Progress;
