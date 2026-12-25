import Divider from '@mui/material/Divider';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu, { MenuProps } from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import React, { FC, useCallback } from 'react';
import { Link } from 'react-router-dom';

import { appHost } from 'components/apphost';
import { AppFeature } from 'constants/appFeature';
import { useApi } from 'hooks/useApi';
import { usePasskeySupport } from 'hooks/usePasskeySupport';
import { useQuickConnectEnabled } from 'hooks/useQuickConnect';
import globalize from 'lib/globalize';
import shell from 'scripts/shell';
import Dashboard from 'utils/dashboard';
import { Icon } from 'ui/components/Icon/Icon';

export const ID = 'app-user-menu';

interface AppUserMenuProps extends MenuProps {
    onMenuClose: () => void;
}

const AppUserMenu: FC<AppUserMenuProps> = ({ anchorEl, open, onMenuClose }) => {
    const { api, user } = useApi();
    const passkeySupport = usePasskeySupport(api);
    const { data: isQuickConnectEnabled } = useQuickConnectEnabled();

    const onDownloadManagerClick = useCallback(() => {
        shell.openDownloadManager();
        onMenuClose();
    }, [onMenuClose]);

    const onClientSettingsClick = useCallback(() => {
        shell.openClientSettings();
        onMenuClose();
    }, [onMenuClose]);

    const onExitAppClick = useCallback(() => {
        appHost.exit();
        onMenuClose();
    }, [onMenuClose]);

    const onLogoutClick = useCallback(() => {
        Dashboard.logout();
        onMenuClose();
    }, [onMenuClose]);

    const onSelectServerClick = useCallback(() => {
        Dashboard.selectServer();
        onMenuClose();
    }, [onMenuClose]);

    return (
        <Menu
            anchorEl={anchorEl}
            anchorOrigin={{
                vertical: 'bottom',
                horizontal: 'right'
            }}
            transformOrigin={{
                vertical: 'top',
                horizontal: 'right'
            }}
            id={ID}
            keepMounted
            open={open}
            onClose={onMenuClose}
        >
            <MenuItem
                component={Link}
                to={`/userprofile?userId=${user?.Id}`}
                onClick={onMenuClose}
            >
                <ListItemIcon>
                    <Icon name='account_circle' />
                </ListItemIcon>
                <ListItemText>{globalize.translate('Profile')}</ListItemText>
            </MenuItem>
            <MenuItem
                component={Link}
                to='/mypreferencesmenu'
                onClick={onMenuClose}
            >
                <ListItemIcon>
                    <Icon name='settings' />
                </ListItemIcon>
                <ListItemText>{globalize.translate('Settings')}</ListItemText>
            </MenuItem>
            {passkeySupport && passkeySupport.kind !== 'off' && (
                <MenuItem
                    component={Link}
                    to='/mypreferencespasskeys'
                    onClick={onMenuClose}
                >
                    <ListItemIcon>
                        <Icon name='fingerprint' />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('Passkeys')}
                    </ListItemText>
                </MenuItem>
            )}

            {(appHost.supports(AppFeature.DownloadManagement) ||
                appHost.supports(AppFeature.ClientSettings)) && <Divider />}

            {appHost.supports(AppFeature.DownloadManagement) && (
                <MenuItem onClick={onDownloadManagerClick}>
                    <ListItemIcon>
                        <Icon name='download' />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('DownloadManager')}
                    </ListItemText>
                </MenuItem>
            )}

            {appHost.supports(AppFeature.ClientSettings) && (
                <MenuItem onClick={onClientSettingsClick}>
                    <ListItemIcon>
                        <Icon name='app_settings_alt' />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('ClientSettings')}
                    </ListItemText>
                </MenuItem>
            )}

            {/* ADMIN LINKS */}
            {user?.Policy?.IsAdministrator && [
                <Divider key='admin-links-divider' />,
                <MenuItem
                    key='admin-dashboard-link'
                    component={Link}
                    to='/dashboard'
                    onClick={onMenuClose}
                >
                    <ListItemIcon>
                        <Icon name='dashboard' />
                    </ListItemIcon>
                    <ListItemText
                        primary={globalize.translate('TabDashboard')}
                    />
                </MenuItem>,
                <MenuItem
                    key='admin-metadata-link'
                    component={Link}
                    to='/metadata'
                    onClick={onMenuClose}
                >
                    <ListItemIcon>
                        <Icon name='edit' />
                    </ListItemIcon>
                    <ListItemText
                        primary={globalize.translate('MetadataManager')}
                    />
                </MenuItem>
            ]}

            <Divider />
            {isQuickConnectEnabled && (
                <MenuItem
                    component={Link}
                    to='/quickconnect'
                    onClick={onMenuClose}
                >
                    <ListItemIcon>
                        <Icon name='phonelink_lock' />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('QuickConnect')}
                    </ListItemText>
                </MenuItem>
            )}

            {appHost.supports(AppFeature.MultiServer) && (
                <MenuItem onClick={onSelectServerClick}>
                    <ListItemIcon>
                        <Icon name='storage' />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('SelectServer')}
                    </ListItemText>
                </MenuItem>
            )}

            <MenuItem onClick={onLogoutClick}>
                <ListItemIcon>
                    <Icon name='logout' />
                </ListItemIcon>
                <ListItemText>
                    {globalize.translate('ButtonSignOut')}
                </ListItemText>
            </MenuItem>

            {appHost.supports(AppFeature.ExitMenu) && [
                <Divider key='exit-menu-divider' />,
                <MenuItem key='exit-menu-button' onClick={onExitAppClick}>
                    <ListItemIcon>
                        <Icon name='close' />
                    </ListItemIcon>
                    <ListItemText>
                        {globalize.translate('ButtonExitApp')}
                    </ListItemText>
                </MenuItem>
            ]}
        </Menu>
    );
};

export default AppUserMenu;
