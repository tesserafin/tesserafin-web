import React, { type ComponentPropsWithRef, type FC } from 'react';

export interface BadgeProps extends ComponentPropsWithRef<'span'> {
    /** What it says: something neutral unless told otherwise. */
    tone?: 'main' | 'success' | 'warning' | 'danger' | 'info';
}

/** A number or a word about what it stands on, drawn by `Badge.scss` from what the theme chose. */
export const Badge: FC<BadgeProps> = ({ tone, ...rest }) => (
    <span {...rest} data-rf-slot='badge' data-rf-tone={tone} />
);

export default Badge;
