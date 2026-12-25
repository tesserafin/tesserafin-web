import React, {
    type FC,
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useSyncExternalStore
} from 'react';

import PlayerPanels from 'apps/modern/features/playerPanels/PlayerPanels';
import TrackMenus from 'apps/modern/features/playerTracks/TrackMenus';
import { setTrackMenuHost } from 'apps/modern/features/playerTracks/playerTracks';
import Page from 'components/Page';
import mediaInfo from 'components/mediainfo/mediainfo';
import globalize from 'lib/globalize';
import { Loading } from 'ui/components/Loading/Loading';
import { usePresentation } from 'ui/presentation/PresentationContext';

import { useProgram } from '../useProgram';
import { useShortcuts } from '../useShortcuts';
import { type ShownControls, useShownControls } from '../useShownControls';
import {
    controls,
    getVideo,
    openVideo,
    subscribeVideo,
    type VideoPlayback
} from '../videoPlayback';
import { videoTitle } from '../videoTitle';
import { Caption } from './Caption';
import { Extras } from './Extras';
import { Level } from './Level';
import { Line } from './Line';
import { SkipSegment } from './SkipSegment';
import { Stage } from './Stage';
import { TopBar } from './TopBar';
import { Transport } from './Transport';
import { UpNext } from './UpNext';

import './videoPlayer.scss';

const endOf = ({ item, position, duration, rate }: VideoPlayback): string =>
    item.RunTimeTicks && duration && item.Type !== 'Recording'
        ? mediaInfo.getEndsAtFromPosition(duration, position, rate, true)
        : '';

const Player: FC<{ video: VideoPlayback }> = ({ video }) => {
    const { player: choices } = usePresentation();
    const program = useProgram(video.item);
    const title = videoTitle(program ?? video.item);

    const root = useRef<HTMLDivElement>(null);
    const foot = useRef<HTMLElement>(null);
    const main = useRef<HTMLButtonElement>(null);
    const line = useRef<HTMLInputElement>(null);
    const record = useRef<HTMLButtonElement>(null);
    const tracks = useRef<HTMLSpanElement>(null);
    const settings = useRef<HTMLSpanElement>(null);
    const isMenuOpen = useRef(false);

    const shown: ShownControls = useShownControls(
        { root, foot, main },
        isMenuOpen
    );
    const { isShown, show } = shown;
    useShortcuts(shown, { main, line, record });
    const keep = useCallback(() => show(), [show]);

    useEffect(() => {
        if (!tracks.current || !settings.current) return;
        setTrackMenuHost({
            slot: tracks.current,
            settingsSlot: settings.current,
            onMenuOpenChange: (isOpen) => {
                isMenuOpen.current = isOpen;
            }
        });
        return () => setTrackMenuHost(null);
    }, []);

    const isAtFoot = choices.title === 'foot';
    const isCentred = choices.play === 'centre';
    const channel = program
        ? [video.item.ChannelNumber, video.item.Name].filter(Boolean).join(' ')
        : undefined;
    const transport = <Transport video={video} mainRef={main} />;

    return (
        <div
            ref={root}
            className='rf-player'
            data-rf-away={isShown ? undefined : ''}
            data-rf-paused={video.isPaused ? '' : undefined}
        >
            <Stage shown={shown} />
            <TopBar title={isAtFoot ? null : title} isShown={isShown} />
            <Level player={video.player} />
            <SkipSegment video={video} isShown={isShown} main={main} />
            <UpNext key={video.item.Id} video={video} />
            {isCentred && (
                <div
                    className='rf-player__centre'
                    inert={!isShown}
                    onPointerDown={keep}
                >
                    {transport}
                </div>
            )}
            <section
                ref={foot}
                className='rf-player__controls'
                data-rf-slot='player-controls'
                aria-label={title.name}
                inert={!isShown}
                onPointerDown={keep}
            >
                {isAtFoot && <Caption title={title} channel={channel} />}
                {video.isFetching && (
                    <p className='rf-player__status' role='status'>
                        <Loading />
                        {globalize.translate('FetchingData')}
                    </p>
                )}
                <Line
                    key={video.item.Id}
                    video={video}
                    program={program}
                    ref={line}
                    onSearch={keep}
                />
                {!isCentred && transport}
                <span className='rf-player__end'>{endOf(video)}</span>
                <Extras
                    video={video}
                    program={program}
                    recordRef={record}
                    tracksRef={tracks}
                    settingsRef={settings}
                />
            </section>
        </div>
    );
};

/** The film has the whole window; its controls lie over it, where the theme puts them. */
export const VideoPlayer: FC = () => {
    const video = useSyncExternalStore(subscribeVideo, getVideo);
    useLayoutEffect(() => openVideo(), []);

    return (
        <>
            <Page
                id='videoOsdPage'
                title={video && videoTitle(video.item).whole}
                isThemeMediaSupported
            >
                {video && <Player video={video} />}
            </Page>
            <TrackMenus />
            <PlayerPanels />
        </>
    );
};
