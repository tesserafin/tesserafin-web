import React, {
    type CSSProperties,
    type FC,
    type KeyboardEvent,
    type PointerEvent,
    type Ref,
    useEffect,
    useEffectEvent,
    useImperativeHandle,
    useRef,
    useState
} from 'react';

import layoutManager from 'components/layoutManager';
import { TICKS_PER_MILLISECOND } from 'constants/time';
import globalize from 'lib/globalize';
import { getKeyName } from 'scripts/keyboardNavigation';
import {
    enableVideoRemainingTime,
    skipBackLength,
    skipForwardLength
} from 'scripts/settings/userSettings';
import type { ItemDto } from 'types/base/models/item-dto';

import { loadedOf, placeOf, positionAt, spanOf, timeAt } from '../timeline';
import { controls, seek, type VideoPlayback } from '../videoPlayback';
import { Preview } from './Preview';

/** One presses an arrow several times, then the film goes there. */
const KEYBOARD_WAIT = 1000;

interface LineProps {
    video: VideoPlayback;
    program: ItemDto | null;
    ref: Ref<HTMLInputElement>;
    /** Somebody looks for a place: the controls stay. */
    onSearch: () => void;
}

/** Where the film is, and where one could go. It follows the hand, and the film follows once let go. */
export const Line: FC<LineProps> = ({ video, program, ref, onSearch }) => {
    const { item, position, startedAt, canSeek } = video;
    const input = useRef<HTMLInputElement>(null);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const [held, setHeld] = useState<number | null>(null);
    const [pointed, setPointed] = useState<number | null>(null);
    const [isLeftShown, setIsLeftShown] = useState(() =>
        enableVideoRemainingTime(undefined)
    );
    useImperativeHandle(ref, () => input.current!);

    const span = spanOf(video, program);
    const at = held ?? placeOf(span, position);
    const loaded = loadedOf(span, video);
    const looked = held ?? pointed;
    const there = positionAt(span, at);
    const start = span.isClock
        ? timeAt(span, span.from, startedAt)
        : timeAt(span, there, startedAt);
    const isCountdown = isLeftShown && !span.isClock && span.length > 0;
    const end = isCountdown
        ? `-${timeAt(span, span.length - there, startedAt)}`
        : timeAt(span, span.from + span.length, startedAt);

    const letGo = (place: number) => {
        clearTimeout(timer.current);
        setHeld(null);
        seek(positionAt(span, place));
    };

    // React's `onChange` is every move; the browser's `change` is the last one.
    const onChanged = useEffectEvent((place: number) => letGo(place));
    useEffect(() => {
        const slider = input.current;
        const onLetGo = () => onChanged(slider?.valueAsNumber ?? 0);
        slider?.addEventListener('change', onLetGo);
        return () => {
            clearTimeout(timer.current);
            slider?.removeEventListener('change', onLetGo);
        };
    }, []);

    const step = (ticks: number) => {
        if (!canSeek || !span.length) return;
        const next = Math.min(1, Math.max(0, at + ticks / span.length));
        setHeld(next);
        onSearch();
        clearTimeout(timer.current);
        timer.current = setTimeout(() => letGo(next), KEYBOARD_WAIT);
    };

    const onKeyDown = (event: KeyboardEvent) => {
        if (event.shiftKey || event.ctrlKey || event.altKey || event.metaKey)
            return;
        const key = getKeyName(event.nativeEvent);
        if (key === 'ArrowLeft')
            step(-skipBackLength(undefined) * TICKS_PER_MILLISECOND);
        else if (key === 'ArrowRight')
            step(skipForwardLength(undefined) * TICKS_PER_MILLISECOND);
        else if (key === 'Enter' && held !== null) letGo(held);
        else if (key === 'Enter' && layoutManager.tv) controls.playPause();
        else return;
        event.preventDefault();
        event.stopPropagation();
    };

    const onPointerMove = (event: PointerEvent<HTMLElement>) => {
        if (event.pointerType !== 'mouse' || !span.length) return;
        const { left, width } = event.currentTarget.getBoundingClientRect();
        setPointed(Math.min(1, Math.max(0, (event.clientX - left) / width)));
        onSearch();
    };

    const toggleEnd = () => {
        enableVideoRemainingTime(!isLeftShown);
        setIsLeftShown(!isLeftShown);
    };

    return (
        <div className='rf-player-line' dir='ltr'>
            <span className='rf-player-line__time'>{start}</span>
            <span
                className='rf-player-line__track'
                onPointerMove={onPointerMove}
                onPointerLeave={() => setPointed(null)}
            >
                {looked !== null && span.length > 0 && (
                    <Preview
                        item={item}
                        mediaSourceId={video.mediaSourceId}
                        place={looked}
                        position={
                            span.isClock ? null : positionAt(span, looked)
                        }
                        time={timeAt(span, positionAt(span, looked), startedAt)}
                    />
                )}
                <input
                    ref={input}
                    type='range'
                    className='focusable'
                    data-rf-slot='slider'
                    data-rf-unknown={span.length ? undefined : ''}
                    style={
                        {
                            '--rf-slider-at': at,
                            '--rf-slider-from': loaded.from,
                            '--rf-slider-to': loaded.to
                        } as CSSProperties
                    }
                    min={0}
                    max={1}
                    step='any'
                    value={at}
                    disabled={!canSeek}
                    aria-label={globalize.translate('LabelPlaybackPosition')}
                    aria-valuetext={timeAt(span, there, startedAt)}
                    onChange={(event) => {
                        setHeld(event.target.valueAsNumber);
                        onSearch();
                    }}
                    onKeyDown={onKeyDown}
                />
                {!span.isClock &&
                    span.length > 0 &&
                    item.Chapters?.map(({ StartPositionTicks = 0 }) => {
                        const mark = placeOf(span, StartPositionTicks);
                        return (
                            mark > 0 && (
                                <span
                                    key={StartPositionTicks}
                                    className='rf-player-line__chapter'
                                    data-rf-slot='player-chapter'
                                    data-rf-done={mark <= at ? '' : undefined}
                                    style={{
                                        insetInlineStart: `${mark * 100}%`
                                    }}
                                />
                            )
                        );
                    })}
            </span>
            {span.isClock || !span.length ? (
                <span className='rf-player-line__time'>{end}</span>
            ) : (
                <button
                    type='button'
                    className='rf-player-line__time'
                    title={globalize.translate('Runtime')}
                    onClick={toggleEnd}
                >
                    {end}
                </button>
            )}
        </div>
    );
};
