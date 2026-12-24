import React, { type FC, useCallback, useEffect, useState } from 'react';
import CastConnected from '@mui/icons-material/CastConnected';
import Box from '@mui/material/Box';
import Button from 'ui/components/Button/Button';
import Cast from '@mui/icons-material/Cast';
import type {} from '@mui/material/themeCssVarsAugmentation';
import Tooltip from '@mui/material/Tooltip';

import { playbackManager } from 'components/playback/playbackmanager';
import HeaderActionButton from 'components/toolbar/HeaderActionButton';
import globalize from 'lib/globalize';
import Events from 'utils/events';

import RemotePlayMenu, { ID } from './menus/RemotePlayMenu';
import RemotePlayActiveMenu, {
    ID as ACTIVE_ID
} from './menus/RemotePlayActiveMenu';

const usePlayerInfo = () => {
    const [playerInfo, setPlayerInfo] = useState(
        playbackManager.getPlayerInfo()
    );

    const updatePlayerInfo = useCallback(() => {
        setPlayerInfo(playbackManager.getPlayerInfo());
    }, [setPlayerInfo]);

    useEffect(() => {
        Events.on(playbackManager, 'playerchange', updatePlayerInfo);

        return () => {
            Events.off(playbackManager, 'playerchange', updatePlayerInfo);
        };
    }, [updatePlayerInfo]);

    return playerInfo;
};

/**
 * Cast. While a remote session is active it is the session's indicator, the device's name in the
 * bar, whatever `labelled` says.
 */
const RemotePlayButton: FC<{ labelled?: boolean }> = ({ labelled }) => {
    const playerInfo = usePlayerInfo();

    const [remotePlayMenuAnchorEl, setRemotePlayMenuAnchorEl] =
        useState<null | HTMLElement>(null);
    const isRemotePlayMenuOpen = Boolean(remotePlayMenuAnchorEl);

    const onRemotePlayButtonClick = useCallback(
        (event: React.MouseEvent<HTMLElement>) => {
            setRemotePlayMenuAnchorEl(event.currentTarget);
        },
        [setRemotePlayMenuAnchorEl]
    );

    const onRemotePlayMenuClose = useCallback(() => {
        setRemotePlayMenuAnchorEl(null);
    }, [setRemotePlayMenuAnchorEl]);

    const [remotePlayActiveMenuAnchorEl, setRemotePlayActiveMenuAnchorEl] =
        useState<null | HTMLElement>(null);
    const isRemotePlayActiveMenuOpen = Boolean(remotePlayActiveMenuAnchorEl);

    const onRemotePlayActiveButtonClick = useCallback(
        (event: React.MouseEvent<HTMLElement>) => {
            setRemotePlayActiveMenuAnchorEl(event.currentTarget);
        },
        [setRemotePlayActiveMenuAnchorEl]
    );

    const onRemotePlayActiveMenuClose = useCallback(() => {
        setRemotePlayActiveMenuAnchorEl(null);
    }, [setRemotePlayActiveMenuAnchorEl]);

    return (
        <>
            {playerInfo && !playerInfo.isLocalPlayer ? (
                <Box
                    sx={{
                        alignSelf: 'center'
                    }}
                >
                    <Tooltip
                        slotProps={{ popper: { disablePortal: true } }}
                        title={globalize.translate('ButtonCast')}
                    >
                        <Button
                            variant='text'
                            size='large'
                            className='rf-header-remote-session'
                            startIcon={<CastConnected />}
                            aria-label={globalize.translate('ButtonCast')}
                            aria-controls={ACTIVE_ID}
                            aria-haspopup='true'
                            onClick={onRemotePlayActiveButtonClick}
                            color='inherit'
                            sx={(theme) => ({
                                color: theme.vars.palette.primary.main
                            })}
                        >
                            {playerInfo.deviceName || playerInfo.name}
                        </Button>
                    </Tooltip>
                </Box>
            ) : (
                <HeaderActionButton
                    label={globalize.translate('ButtonCast')}
                    labelled={labelled}
                    aria-controls={ID}
                    aria-haspopup='true'
                    onClick={onRemotePlayButtonClick}
                    icon={<Cast />}
                />
            )}

            <RemotePlayMenu
                open={isRemotePlayMenuOpen}
                anchorEl={remotePlayMenuAnchorEl}
                onMenuClose={onRemotePlayMenuClose}
            />

            <RemotePlayActiveMenu
                open={isRemotePlayActiveMenuOpen}
                anchorEl={remotePlayActiveMenuAnchorEl}
                onMenuClose={onRemotePlayActiveMenuClose}
                playerInfo={playerInfo}
            />
        </>
    );
};

export default RemotePlayButton;
