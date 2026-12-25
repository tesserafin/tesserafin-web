import React, { type FC } from 'react';
import classNames from 'classnames';
import Box from '@mui/material/Box';
import { Icon } from 'ui/components/Icon/Icon';

interface CaptionMediaInfoProps {
    className?: string;
}

const CaptionMediaInfo: FC<CaptionMediaInfoProps> = ({ className }) => {
    const cssClass = classNames(
        'mediaInfoItem',
        'closedCaptionMediaInfoText',
        className
    );

    return (
        <Box className={cssClass}>
            <Icon name='closed_caption' />
        </Box>
    );
};

export default CaptionMediaInfo;
