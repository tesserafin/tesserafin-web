import React, {
    type CSSProperties,
    type FC,
    type PropsWithChildren
} from 'react';

import globalize from 'lib/globalize';

interface SideNavProps {
    /** `menu` is a whole list with its names, whatever a theme chooses for a column. */
    kind: 'side' | 'menu';
    /** The height of what stays above it. */
    top: number;
}

/** A column of destinations that stays in place while the page scrolls beside it. */
export const SideNav: FC<PropsWithChildren<SideNavProps>> = ({
    kind,
    top,
    children
}) => (
    <div
        className='rf-side'
        style={{ '--rf-side-top': `${top}px` } as CSSProperties}
    >
        <nav
            data-rf-slot='nav'
            data-rf-nav={kind}
            aria-label={globalize.translate('HeaderNavigation')}
        >
            {children}
        </nav>
    </div>
);

export default SideNav;
