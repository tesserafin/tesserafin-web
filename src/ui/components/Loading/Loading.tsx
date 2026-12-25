import React, { type CSSProperties, type FC } from 'react';

import globalize from 'lib/globalize';

interface LoadingProps {
    /** What is awaited, when the page does not say it. */
    label?: string;
    /** Any CSS length. */
    size?: string;
}

/** Something is on its way, drawn by `Loading.scss` from what the theme chose. */
export const Loading: FC<LoadingProps> = ({
    label = globalize.translate('Loading'),
    size
}) => (
    <span
        data-rf-slot='loading'
        role='progressbar'
        aria-label={label}
        style={
            size ? ({ '--rf-loading-size': size } as CSSProperties) : undefined
        }
    />
);

export default Loading;
