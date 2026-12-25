import React, { type FC } from 'react';
import classNames from 'classnames';
import Box from '@mui/material/Box';
import type {} from '@mui/material/themeCssVarsAugmentation';
import { Icon } from 'ui/components/Icon/Icon';

interface StarIconsProps {
    className?: string;
    communityRating: number;
}

const StarIcons: FC<StarIconsProps> = ({ className, communityRating }) => {
    const cssClass = classNames(
        'mediaInfoItem',
        'starRatingContainer',
        className
    );

    return (
        <Box className={cssClass}>
            <Icon
                name='star'
                size='small'
                style={{ color: 'var(--rf-color-rating)' }}
            />
            {communityRating.toFixed(1)}
        </Box>
    );
};

export default StarIcons;
