import React, {
    type FC,
    useEffect,
    useEffectEvent,
    useRef,
    useState
} from 'react';

import { PlayerEvent } from 'apps/legacy/features/playback/constants/playerEvent';
import { getImageUrl } from 'apps/legacy/features/playback/utils/image';
import focusManager from 'components/focusManager';
import layoutManager from 'components/layoutManager';
import { playbackManager } from 'components/playback/playbackmanager';
import { TICKS_PER_SECOND } from 'constants/time';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import type { MediaSegmentDto } from 'lib/tesserafin-sdk/generated/models/media-segment-dto';
import { enableNextVideoInfoOverlay } from 'scripts/settings/userSettings';
import type { ItemDto } from 'types/base/models/item-dto';
import Button from 'ui/components/Button/Button';
import Events, { type Event } from 'utils/events';

import { isNearEnd, isToTheEnd } from '../timeline';
import { videoTitle } from '../videoTitle';
import { controls, type VideoPlayback } from '../videoPlayback';

const PICTURE_HEIGHT = 240;

/** What follows, once the credits have come, until it is refused. */
function useNext(video: VideoPlayback) {
    const { player, item } = video;
    const [next, setNext] = useState<ItemDto | null>(null);
    const isOffered = useRef(false);

    const offer = useEffectEvent(() => {
        // Once is enough.
        if (isOffered.current || !enableNextVideoInfoOverlay()) return;
        isOffered.current = true;
        playbackManager
            .nextItem(player)
            .then((found?: ItemDto) => setNext(found ?? null))
            .catch(() => {
                // Nothing follows.
            });
    });

    const isDue = isNearEnd(item, video);
    useEffect(() => {
        if (isDue) offer();
    }, [isDue]);

    // The credits are a segment one may skip; nothing is left after them but what follows.
    const onSkip = useEffectEvent((segment?: MediaSegmentDto) => {
        if (
            segment &&
            isToTheEnd(segment, video) &&
            playbackManager.getNextItem()
        )
            offer();
    });
    useEffect(() => {
        const prompt = (_event: Event, segment?: MediaSegmentDto) =>
            onSkip(segment);
        Events.on(player, PlayerEvent.PromptSkip, prompt);
        return () => Events.off(player, PlayerEvent.PromptSkip, prompt);
    }, [player]);

    return [next, () => setNext(null)] as const;
}

/** One for each film: `key` is its id. */
export const UpNext: FC<{ video: VideoPlayback }> = ({ video }) => {
    const { user } = useApi();
    const [next, dismiss] = useNext(video);
    const start = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (next && layoutManager.tv) focusManager.focus(start.current);
    }, [next]);

    if (!next) return null;

    const isEpisode = next.Type === 'Episode';
    const seconds = Math.max(
        0,
        Math.round((video.duration - video.position) / TICKS_PER_SECOND)
    );
    const isAutomatic =
        (user?.Configuration?.EnableNextEpisodeAutoPlay ?? true) &&
        !playbackManager.getNextItem()?.item.isOfSaga;
    const image = getImageUrl(next, { height: PICTURE_HEIGHT });
    const heading = isAutomatic
        ? globalize.translate(
              isEpisode
                  ? 'HeaderNextEpisodePlayingInValue'
                  : 'HeaderNextVideoPlayingInValue',
              globalize.translate('HeaderSecondsValue', seconds)
          )
        : globalize.translate(
              isEpisode ? 'HeaderNextEpisode' : 'HeaderNextVideo'
          );
    const { parent, name } = videoTitle(next);

    return (
        <section
            className='rf-player-next'
            data-rf-slot='player-next'
            aria-label={globalize.translate(
                isEpisode ? 'HeaderNextEpisode' : 'HeaderNextVideo'
            )}
        >
            {image && (
                <img className='rf-player-next__picture' src={image} alt='' />
            )}
            <div className='rf-player-next__words'>
                <p className='rf-player-next__when'>{heading}</p>
                <h2 className='rf-player-next__name'>{name}</h2>
                {parent && <p className='rf-player-next__parent'>{parent}</p>}
            </div>
            <div className='rf-player-next__actions'>
                <Button
                    ref={start}
                    onClick={() => {
                        dismiss();
                        controls.nextTrack();
                    }}
                >
                    {globalize.translate('HeaderStartNow')}
                </Button>
                <Button variant='text' color='inherit' onClick={dismiss}>
                    {globalize.translate('Hide')}
                </Button>
            </div>
        </section>
    );
};
