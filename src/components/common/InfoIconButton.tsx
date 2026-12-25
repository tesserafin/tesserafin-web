import React, { type FC } from 'react';
import IconButton from '@mui/material/IconButton';

import { ItemAction } from 'constants/itemAction';
import globalize from 'lib/globalize';
import { Icon } from 'ui/components/Icon/Icon';

interface InfoIconButtonProps {
    className?: string;
}

const InfoIconButton: FC<InfoIconButtonProps> = ({ className }) => {
    return (
        <IconButton
            className={className}
            data-action={ItemAction.Link}
            title={globalize.translate('ButtonInfo')}
        >
            <Icon name='info' />
        </IconButton>
    );
};

export default InfoIconButton;
