import React, { type FC } from 'react';
import IconButton from '@mui/material/IconButton';

import { ItemAction } from 'constants/itemAction';
import globalize from 'lib/globalize';
import { Icon } from 'ui/components/Icon/Icon';

interface MoreVertIconButtonProps {
    className?: string;
    iconClassName?: string;
}

const MoreVertIconButton: FC<MoreVertIconButtonProps> = ({
    className,
    iconClassName
}) => {
    return (
        <IconButton
            className={className}
            data-action={ItemAction.Menu}
            title={globalize.translate('ButtonMore')}
        >
            <Icon name='more_vert' className={iconClassName} />
        </IconButton>
    );
};

export default MoreVertIconButton;
