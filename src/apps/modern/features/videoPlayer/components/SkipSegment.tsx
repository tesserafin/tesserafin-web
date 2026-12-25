import React, {
    type FC,
    type RefObject,
    useEffect,
    useRef,
    useState,
    useSyncExternalStore
} from 'react';

import focusManager from 'components/focusManager';
import layoutManager from 'components/layoutManager';
import { playbackManager } from 'components/playback/playbackmanager';
import {
    getOfferedSegment,
    subscribeOfferedSegment
} from 'components/playback/skipsegment';
import globalize from 'lib/globalize';
import type { MediaSegmentDto } from 'lib/tesserafin-sdk/generated/models/media-segment-dto';
import { enableNextVideoInfoOverlay } from 'scripts/settings/userSettings';
import Button from 'ui/components/Button/Button';

import { seek, type VideoPlayback } from '../videoPlayback';
import { Icon } from 'ui/components/Icon/Icon';

/** Long enough to read it; then it comes and goes with the controls. */
const ALONE = 8000;

/** Nothing is left after it, and something follows: `UpNext` says so. */
const isTheEnd = ({ EndTicks }: MediaSegmentDto, { item }: VideoPlayback) =>
    (EndTicks ?? 0) >= (item.RunTimeTicks ?? Number.POSITIVE_INFINITY) &&
    enableNextVideoInfoOverlay() &&
    Boolean(playbackManager.getNextItem());

const Skip: FC<{
    segment: MediaSegmentDto;
    isShown: boolean;
    main: RefObject<HTMLElement | null>;
}> = ({ segment, isShown, main }) => {
    const button = useRef<HTMLButtonElement>(null);
    const [isAlone, setIsAlone] = useState(true);

    useEffect(() => {
        const timer = setTimeout(() => setIsAlone(false), ALONE);
        if (layoutManager.tv) focusManager.focus(button.current);
        const target = main.current;
        const skip = button.current;
        return () => {
            clearTimeout(timer);
            // A remote is somewhere, always.
            if (skip === document.activeElement) focusManager.focus(target);
        };
    }, [main]);

    return (
        <div
            className='rf-player-skip'
            data-rf-slot='player-skip'
            data-rf-away={isAlone || isShown ? undefined : ''}
            inert={!isAlone && !isShown}
        >
            <Button
                ref={button}
                endIcon={<Icon name='skip_next' />}
                onClick={() => segment.EndTicks && seek(segment.EndTicks)}
            >
                {globalize.translate(
                    'MediaSegmentSkipPrompt',
                    globalize.translate(`MediaSegmentType.${segment.Type}`)
                )}
            </Button>
        </div>
    );
};

/** The introduction, the recap, the credits: one may go to what comes after. */
export const SkipSegment: FC<{
    video: VideoPlayback;
    isShown: boolean;
    main: RefObject<HTMLElement | null>;
}> = ({ video, ...rest }) => {
    const segment = useSyncExternalStore(
        subscribeOfferedSegment,
        getOfferedSegment
    );
    return segment && !isTheEnd(segment, video) ? (
        <Skip key={segment.Id} segment={segment} {...rest} />
    ) : null;
};
