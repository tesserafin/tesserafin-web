import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import React, { useCallback, useState } from 'react';

import UserAvatar from 'components/UserAvatar';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';

import AppUserMenu, { ID } from './AppUserMenu';

const UserMenuButton = () => {
    const { user } = useApi();

    const [userMenuAnchorEl, setUserMenuAnchorEl] =
        useState<null | HTMLElement>(null);
    const isUserMenuOpen = Boolean(userMenuAnchorEl);

    const onUserButtonClick = useCallback(
        (event: React.MouseEvent<HTMLElement>) => {
            setUserMenuAnchorEl(event.currentTarget);
        },
        [setUserMenuAnchorEl]
    );

    const onUserMenuClose = useCallback(() => {
        setUserMenuAnchorEl(null);
    }, [setUserMenuAnchorEl]);

    return (
        <>
            <Tooltip
                slotProps={{ popper: { disablePortal: true } }}
                title={globalize.translate('UserMenu')}
            >
                <IconButton
                    data-rf-slot='avatar-button'
                    aria-label={globalize.translate('UserMenu')}
                    aria-controls={ID}
                    aria-haspopup='true'
                    onClick={onUserButtonClick}
                    className='rf-user-menu-button'
                >
                    <UserAvatar user={user} />
                </IconButton>
            </Tooltip>

            <AppUserMenu
                open={isUserMenuOpen}
                anchorEl={userMenuAnchorEl}
                onMenuClose={onUserMenuClose}
            />
        </>
    );
};

export default UserMenuButton;
