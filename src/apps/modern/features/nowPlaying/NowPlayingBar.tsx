import Airplay from '@mui/icons-material/Airplay';
import Lyrics from '@mui/icons-material/Lyrics';
import MoreVert from '@mui/icons-material/MoreVert';
import Pause from '@mui/icons-material/Pause';
import PlayArrow from '@mui/icons-material/PlayArrow';
import Repeat from '@mui/icons-material/Repeat';
import RepeatOne from '@mui/icons-material/RepeatOne';
import Shuffle from '@mui/icons-material/Shuffle';
import SkipNext from '@mui/icons-material/SkipNext';
import SkipPrevious from '@mui/icons-material/SkipPrevious';
import Stop from '@mui/icons-material/Stop';
import VolumeOff from '@mui/icons-material/VolumeOff';
import VolumeUp from '@mui/icons-material/VolumeUp';
import React, {
    type CSSProperties,
    type FC,
    type MouseEvent,
    type ReactNode,
    useCallback,
    useEffectEvent,
    useState,
    useSyncExternalStore
} from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import { appHost } from 'components/apphost';
import itemContextMenu from 'components/itemContextMenu';
import { PUBLIC_PATHS } from 'components/router/appRouter';
import { AppFeature } from 'constants/appFeature';
import FavoriteButton from 'elements/emby-ratingbutton/FavoriteButton';
import { useApi } from 'hooks/useApi';
import { getItemQuery, useItem } from 'hooks/useItem';
import globalize from 'lib/globalize';
import datetime from 'scripts/datetime';

import {
    controls,
    getNowPlaying,
    type NowPlaying,
    subscribeNowPlaying
} from './nowPlaying';

import './nowPlaying.scss';

const TICKS_PER_SECOND = 1e7;

/** The pages that show what plays themselves, or have nobody to show it to. */
const isWithoutBar = (path: string) =>
    path === '/video' || path === '/queue' || PUBLIC_PATHS.includes(path);

const timeOf = (seconds: number): string =>
    datetime.getDisplayRunningTime(seconds * TICKS_PER_SECOND);

interface ControlProps {
    label: string;
    /** For a control that stays on or off. */
    isOn?: boolean;
    kind?: 'main';
    /** Which of them go first when there is little room. */
    part?: 'extra' | 'spare';
    onClick: (event: MouseEvent<HTMLButtonElement>) => void;
    children: ReactNode;
}

const Control: FC<ControlProps> = ({
    label,
    isOn,
    kind,
    part,
    onClick,
    children
}) => (
    <button
        type='button'
        data-rf-slot='icon-button'
        data-rf-button={kind}
        data-rf-part={part}
        title={label}
        aria-label={label}
        aria-pressed={isOn}
        onClick={onClick}
    >
        {children}
    </button>
);

/** Where the track is. It follows the hand, and the track follows once it is let go. */
const Progress: FC<{ playing: NowPlaying }> = ({ playing }) => {
    const [held, setHeld] = useState<number | null>(null);
    const duration = playing.duration / TICKS_PER_SECOND;
    const second = held ?? playing.position / TICKS_PER_SECOND;
    const at = duration ? Math.min(1, second / duration) : 0;

    // React's `onChange` is every move; the browser's `change` is the last one.
    const letGo = useEffectEvent((value: number) => {
        controls.seek(value);
        setHeld(null);
    });
    const slider = useCallback((input: HTMLInputElement) => {
        const onChange = () => letGo(input.valueAsNumber);
        input.addEventListener('change', onChange);
        return () => input.removeEventListener('change', onChange);
    }, []);

    return (
        <div
            className='rf-now-playing__progress'
            style={
                {
                    '--rf-slider-at': at,
                    '--rf-slider-from': playing.loaded.from,
                    '--rf-slider-to': playing.loaded.to
                } as CSSProperties
            }
        >
            <span className='rf-now-playing__time'>{timeOf(second)}</span>
            <input
                ref={slider}
                type='range'
                data-rf-slot='slider'
                data-rf-unknown={duration ? undefined : ''}
                min={0}
                max={Math.max(1, Math.floor(duration))}
                step={1}
                value={Math.floor(second)}
                disabled={!playing.canSeek}
                aria-label={globalize.translate('LabelPlaybackPosition')}
                aria-valuetext={timeOf(second)}
                onChange={(event) => setHeld(event.target.valueAsNumber)}
            />
            <span className='rf-now-playing__time'>
                {duration ? timeOf(duration) : ''}
            </span>
            {held !== null && (
                <output className='rf-now-playing__held' aria-hidden>
                    {timeOf(held)}
                </output>
            )}
        </div>
    );
};

const Volume: FC<{ playing: NowPlaying }> = ({ playing }) => {
    if (playing.isLocal && appHost.supports(AppFeature.PhysicalVolumeControl))
        return null;
    const { isMuted, volume, can } = playing;
    return (
        <>
            {can('ToggleMute') && (
                <Control
                    label={globalize.translate(isMuted ? 'Unmute' : 'Mute')}
                    part='extra'
                    onClick={controls.toggleMute}
                >
                    {isMuted ? <VolumeOff /> : <VolumeUp />}
                </Control>
            )}
            {can('SetVolume') && (
                <input
                    type='range'
                    className='rf-now-playing__volume'
                    data-rf-slot='slider'
                    data-rf-part='spare'
                    style={{ '--rf-slider-at': volume / 100 } as CSSProperties}
                    min={0}
                    max={100}
                    value={volume}
                    aria-label={globalize.translate('LabelVolumeLevel')}
                    onChange={(event) =>
                        controls.setVolume(event.target.valueAsNumber)
                    }
                />
            )}
        </>
    );
};

/** What one does with the track itself. */
const ItemActions: FC<{ id: string }> = ({ id }) => {
    const { api, user } = useApi();
    const { data: item } = useItem(id);
    if (!item || !user) return null;

    const openMenu = (event: MouseEvent<HTMLButtonElement>) => {
        itemContextMenu
            .show({
                item,
                user,
                play: false,
                queue: false,
                stopPlayback: true,
                clearQueue: true,
                positionTo: event.currentTarget
            })
            .catch(() => {
                // Closed without a choice.
            });
    };

    return (
        <>
            <span data-rf-part='spare'>
                <FavoriteButton
                    isFavorite={item.UserData?.IsFavorite}
                    itemId={id}
                    queryKey={getItemQuery(api, id, user.Id).queryKey}
                />
            </span>
            <Control
                label={globalize.translate('ButtonMore')}
                part='extra'
                onClick={openMenu}
            >
                <MoreVert />
            </Control>
        </>
    );
};

const LyricsControl: FC = () => {
    const navigate = useNavigate();
    const isOpen = useLocation().pathname === '/lyrics';
    return (
        <Control
            label={globalize.translate('Lyrics')}
            isOn={isOpen}
            part='extra'
            onClick={() => void (isOpen ? navigate(-1) : navigate('/lyrics'))}
        >
            <Lyrics />
        </Control>
    );
};

const Bar: FC<{ playing: NowPlaying; isShown: boolean }> = ({
    playing,
    isShown
}) => {
    const { item, title, subtitle, image, isPaused, repeat, can } = playing;
    return (
        <aside
            className='rf-now-playing'
            data-rf-slot='now-playing'
            data-rf-away={isShown ? undefined : ''}
            data-rf-paused={isPaused ? '' : undefined}
            aria-label={title}
            inert={!isShown}
        >
            <div className='rf-now-playing__inside'>
                {image && (
                    <span className='rf-now-playing__veil' aria-hidden>
                        <img src={image} alt='' />
                    </span>
                )}
                <Progress key={item.Id} playing={playing} />
                <Link className='rf-now-playing__item' to='/queue'>
                    {image && (
                        <img
                            className='rf-now-playing__artwork'
                            data-rf-slot='now-playing-artwork'
                            src={image}
                            alt=''
                        />
                    )}
                    <span className='rf-now-playing__words'>
                        <span className='rf-now-playing__title'>{title}</span>
                        {subtitle && (
                            <span className='rf-now-playing__subtitle'>
                                {subtitle}
                            </span>
                        )}
                    </span>
                </Link>
                <div className='rf-now-playing__controls' dir='ltr'>
                    <Control
                        label={globalize.translate('Shuffle')}
                        isOn={playing.isShuffled}
                        part='spare'
                        onClick={controls.toggleShuffle}
                    >
                        <Shuffle />
                    </Control>
                    <Control
                        label={globalize.translate('ButtonPreviousTrack')}
                        part='extra'
                        onClick={controls.previous}
                    >
                        <SkipPrevious />
                    </Control>
                    <Control
                        label={globalize.translate(
                            isPaused ? 'Play' : 'ButtonPause'
                        )}
                        kind='main'
                        onClick={controls.playPause}
                    >
                        {isPaused ? <PlayArrow /> : <Pause />}
                    </Control>
                    <Control
                        label={globalize.translate('ButtonNextTrack')}
                        onClick={controls.next}
                    >
                        <SkipNext />
                    </Control>
                    {can('SetRepeatMode') && (
                        <Control
                            label={globalize.translate('Repeat')}
                            isOn={repeat !== 'RepeatNone'}
                            part='spare'
                            onClick={controls.cycleRepeat}
                        >
                            {repeat === 'RepeatOne' ? (
                                <RepeatOne />
                            ) : (
                                <Repeat />
                            )}
                        </Control>
                    )}
                </div>
                <div className='rf-now-playing__extras'>
                    <Control
                        label={globalize.translate('ButtonStop')}
                        part='spare'
                        onClick={controls.stop}
                    >
                        <Stop />
                    </Control>
                    <Volume playing={playing} />
                    {can('AirPlay') && (
                        <Control
                            label={globalize.translate('AirPlay')}
                            part='extra'
                            onClick={controls.toggleAirPlay}
                        >
                            <Airplay />
                        </Control>
                    )}
                    {item.Type === 'Audio' && item.HasLyrics && (
                        <LyricsControl />
                    )}
                    {item.Id && <ItemActions id={item.Id} />}
                </div>
            </div>
        </aside>
    );
};

/** What plays, under every page. It keeps its last track while it leaves. */
const NowPlayingBar: FC = () => {
    const playing = useSyncExternalStore(subscribeNowPlaying, getNowPlaying);
    const [last, setLast] = useState(playing);
    const { pathname } = useLocation();

    if (playing && playing !== last) setLast(playing);

    const shown = playing ?? last;
    if (!shown) return null;
    return (
        <Bar
            playing={shown}
            isShown={playing !== null && !isWithoutBar(pathname)}
        />
    );
};

export default NowPlayingBar;
