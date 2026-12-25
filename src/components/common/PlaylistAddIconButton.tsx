import React, { type FC } from 'react';
import IconButton from '@mui/material/IconButton';

import { ItemAction } from 'constants/itemAction';
import globalize from 'lib/globalize';
import { Icon } from 'ui/components/Icon/Icon';

interface PlaylistAddIconButtonProps {
    className?: string;
}

const PlaylistAddIconButton: FC<PlaylistAddIconButtonProps> = ({
    className
}) => {
    return (
        <IconButton
            className={className}
            data-action={ItemAction.AddToPlaylist}
            title={globalize.translate('AddToPlaylist')}
        >
            <Icon name='playlist_add' />
        </IconButton>
    );
};

export default PlaylistAddIconButton;
