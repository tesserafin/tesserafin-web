import icon from 'assets/branding/mark.svg';
import React, { FC } from 'react';
import visuallyHidden from '@mui/utils/visuallyHidden';
import { Link } from 'react-router-dom';

import type { HeaderRecipe } from 'themes/platform/contract';

import './HeaderBrand.scss';

export type Brand = HeaderRecipe['brand'];

/**
 * The brand link, drawn from data (THEME-B1): the header renders it with the server's name, the
 * Theme Studio preview with a sample one. `brand` absent is the mark and the name.
 */
export const HeaderBrand: FC<{
    name: string;
    brand?: Brand;
    /** `false` in the Theme Studio preview: drawn as the bar draws it, but going nowhere. */
    routed?: boolean;
}> = ({ name, brand, routed = true }) => {
    const show = brand?.show ?? 'markAndName';
    const content = (
        <>
            {show !== 'name' && <img src={icon} alt='' aria-hidden />}
            {show === 'mark' ? (
                <span style={visuallyHidden}>{name}</span>
            ) : (
                <span className='rf-brand-name'>{name}</span>
            )}
        </>
    );
    const look = {
        'data-rf-slot': 'brand',
        'data-rf-size': brand?.size,
        'data-rf-header-brand': brand && show
    };
    return routed ? (
        <Link to='/' {...look}>
            {content}
        </Link>
    ) : (
        <a href='#' {...look}>
            {content}
        </a>
    );
};

export default HeaderBrand;
