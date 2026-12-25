import React, { type ComponentPropsWithRef, type FC } from 'react';

import type icons from './icons.json';

/** Another one: see `scripts/generate-icons.mjs`. */
export type IconName = keyof typeof icons;

const SIZES = { small: '1.25rem', large: '2.2rem', inherit: 'inherit' };

export interface IconProps extends ComponentPropsWithRef<'span'> {
    name: IconName;
    /** What it says is so, or is not. Left out, the theme draws it its own way. */
    filled?: boolean;
    size?: keyof typeof SIZES | number;
}

/** A sign, drawn by `Icon.scss` from what the theme chose. The control it is in has the words. */
export const Icon: FC<IconProps> = ({ name, filled, size, style, ...rest }) => (
    <span
        aria-hidden='true'
        {...rest}
        data-rf-slot='icon'
        data-rf-icon={name}
        data-rf-filled={filled}
        style={
            size === undefined
                ? style
                : {
                      ...style,
                      fontSize: typeof size === 'number' ? size : SIZES[size]
                  }
        }
    />
);
