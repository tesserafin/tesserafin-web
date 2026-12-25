import Airplay from '@mui/icons-material/Airplay';
import Fullscreen from '@mui/icons-material/Fullscreen';
import FullscreenExit from '@mui/icons-material/FullscreenExit';
import PictureInPictureAlt from '@mui/icons-material/PictureInPictureAlt';
import VolumeOff from '@mui/icons-material/VolumeOff';
import VolumeUp from '@mui/icons-material/VolumeUp';
import React, { type CSSProperties, type FC, type Ref } from 'react';

import { appHost } from 'components/apphost';
import itemHelper from 'components/itemHelper';
import layoutManager from 'components/layoutManager';
import { AppFeature } from 'constants/appFeature';
import FavoriteButton from 'elements/emby-ratingbutton/FavoriteButton';
import { useApi } from 'hooks/useApi';
import { getItemQuery, useItem } from 'hooks/useItem';
import globalize from 'lib/globalize';
import type { ItemDto } from 'types/base/models/item-dto';

import { controls, setVolume, type VideoPlayback } from '../videoPlayback';
import { Control } from './Control';
import { RecordButton } from './RecordButton';

const Favorite: FC<{ id: string }> = ({ id }) => {
    const { api, user } = useApi();
    const { data: item } = useItem(id);
    return item && user ? (
        <span data-rf-part='extra'>
            <FavoriteButton
                isFavorite={item.UserData?.IsFavorite}
                itemId={id}
                queryKey={getItemQuery(api, id, user.Id).queryKey}
            />
        </span>
    ) : null;
};

const Volume: FC<{ video: VideoPlayback }> = ({ video }) => {
    const { player, isMuted, volume, can } = video;
    if (
        player.isLocalPlayer &&
        appHost.supports(AppFeature.PhysicalVolumeControl)
    )
        return null;
    return (
        <>
            {can('Mute') && (
                <Control
                    label={globalize.translate(isMuted ? 'Unmute' : 'Mute')}
                    shortcut='M'
                    part='extra'
                    onClick={controls.toggleMute}
                >
                    {isMuted ? <VolumeOff /> : <VolumeUp />}
                </Control>
            )}
            {can('SetVolume') && (
                <input
                    type='range'
                    className='rf-player__volume'
                    data-rf-slot='slider'
                    data-rf-part='extra'
                    style={{ '--rf-slider-at': volume / 100 } as CSSProperties}
                    min={0}
                    max={100}
                    value={volume}
                    aria-label={globalize.translate('LabelVolumeLevel')}
                    onChange={(event) => setVolume(event.target.valueAsNumber)}
                />
            )}
        </>
    );
};

interface ExtrasProps {
    video: VideoPlayback;
    program: ItemDto | null;
    recordRef: Ref<HTMLButtonElement>;
    /** Where the menus of the tracks and of the settings put their buttons. */
    tracksRef: Ref<HTMLSpanElement>;
    settingsRef: Ref<HTMLSpanElement>;
}

/** What one does beside watching. */
export const Extras: FC<ExtrasProps> = ({
    video,
    program,
    recordRef,
    tracksRef,
    settingsRef
}) => {
    const { item, player, isFullscreen, can } = video;
    // A TV has nothing around the film to come back to.
    const isAlwaysFull =
        player.isLocalPlayer && layoutManager.tv && isFullscreen;
    return (
        <div className='rf-player__extras' data-rf-slot='player-extras'>
            {program?.Id && (
                <RecordButton programId={program.Id} ref={recordRef} />
            )}
            {item.Id && itemHelper.canRate(item) && <Favorite id={item.Id} />}
            <span className='rf-player__slot' ref={tracksRef} />
            <span className='rf-player__slot' ref={settingsRef} />
            <Volume video={video} />
            {can('AirPlay') && (
                <Control
                    label={globalize.translate('AirPlay')}
                    onClick={controls.toggleAirPlay}
                >
                    <Airplay />
                </Control>
            )}
            {can('PictureInPicture') && (
                <Control
                    label={globalize.translate('PictureInPicture')}
                    part='extra'
                    onClick={controls.togglePictureInPicture}
                >
                    <PictureInPictureAlt />
                </Control>
            )}
            {can('ToggleFullscreen') && !isAlwaysFull && (
                <Control
                    label={globalize.translate(
                        isFullscreen ? 'ExitFullscreen' : 'Fullscreen'
                    )}
                    shortcut='F'
                    onClick={controls.toggleFullscreen}
                >
                    {isFullscreen ? <FullscreenExit /> : <Fullscreen />}
                </Control>
            )}
        </div>
    );
};
