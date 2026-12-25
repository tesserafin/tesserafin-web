import Tooltip, { type TooltipProps } from '@mui/material/Tooltip';
import React, { type FC, type HTMLAttributes } from 'react';
import { Link } from 'react-router-dom';

import type { Destination } from './destinations';

export interface NavItemProps
    extends Omit<HTMLAttributes<HTMLElement>, 'id'>,
        Omit<Destination, 'id' | 'within'> {
    /** On which side its name shows when one points at it, where the theme does not write it. */
    tip?: TooltipProps['placement'];
}

/** The way to a place: a link, or a button where there is no address. Drawn by `ui/components/Nav`. */
export const NavItem: FC<NavItemProps> = ({
    name,
    icon,
    to,
    href,
    current,
    tip,
    ...rest
}) => {
    const props = {
        ...rest,
        'data-rf-slot': 'nav-item',
        'data-rf-current': current ? '' : undefined
    };
    const content = (
        <>
            {icon && (
                <span data-rf-slot='nav-icon' aria-hidden='true'>
                    {icon}
                </span>
            )}
            <span data-rf-slot='nav-name'>{name}</span>
        </>
    );

    let item = (
        <button type='button' {...props}>
            {content}
        </button>
    );
    if (to) {
        item = (
            <Link
                to={to}
                aria-current={current ? 'page' : undefined}
                {...props}
            >
                {content}
            </Link>
        );
    } else if (href) {
        item = (
            <a href={href} target='_blank' rel='noopener noreferrer' {...props}>
                {content}
            </a>
        );
    }

    return tip ? (
        <Tooltip title={name} placement={tip}>
            {item}
        </Tooltip>
    ) : (
        item
    );
};

export default NavItem;
