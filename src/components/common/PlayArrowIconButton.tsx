import React, { type FC } from 'react';
import IconButton from '@mui/material/IconButton';

import { ItemAction } from 'constants/itemAction';
import globalize from 'lib/globalize';
import { Icon } from 'ui/components/Icon/Icon';

interface PlayArrowIconButtonProps {
    className: string;
    action: ItemAction;
    title: string;
    iconClassName?: string;
}

const PlayArrowIconButton: FC<PlayArrowIconButtonProps> = ({
    className,
    action,
    title,
    iconClassName
}) => {
    return (
        <IconButton
            className={className}
            data-action={action}
            title={globalize.translate(title)}
        >
            <Icon name='play_arrow' className={iconClassName} />
        </IconButton>
    );
};

export default PlayArrowIconButton;
