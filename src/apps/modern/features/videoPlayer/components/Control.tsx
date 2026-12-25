import React, { type ComponentPropsWithRef, type FC } from 'react';

interface ControlProps extends ComponentPropsWithRef<'button'> {
    label: string;
    /** The key that does the same. */
    shortcut?: string;
    kind?: 'main';
    /** Which of them go first when there is little room. */
    part?: 'extra' | 'spare';
}

export const Control: FC<ControlProps> = ({
    label,
    shortcut,
    kind,
    part,
    ...rest
}) => (
    <button
        type='button'
        data-rf-slot='icon-button'
        data-rf-button={kind}
        data-rf-part={part}
        title={shortcut ? `${label} (${shortcut})` : label}
        aria-label={label}
        {...rest}
    />
);
