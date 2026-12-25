import React, { type FC, type PointerEvent, useEffect, useRef } from 'react';

import type { ShownControls } from '../useShownControls';
import { controls } from '../videoPlayback';

/** Two clicks this close are one double click, two touches one touch. */
const DOUBLE = 300;

/** The picture itself: a click pauses the film, two fill the screen, a touch calls the controls. */
export const Stage: FC<{ shown: ShownControls }> = ({
    shown: { isShown, show, hide }
}) => {
    const pausing = useRef<ReturnType<typeof setTimeout>>(undefined);
    const lastTouch = useRef(0);
    useEffect(() => () => clearTimeout(pausing.current), []);

    const pause = () => {
        pausing.current = undefined;
        controls.playPause();
        show();
    };

    const onPointerDown = ({
        pointerType,
        button,
        timeStamp
    }: PointerEvent) => {
        if (pointerType === 'touch') {
            if (timeStamp - lastTouch.current <= DOUBLE) return;
            lastTouch.current = timeStamp;
            if (isShown) hide();
            else show();
        } else if (pointerType !== 'mouse') pause();
        else if (button === 0) {
            clearTimeout(pausing.current);
            pausing.current = pausing.current
                ? undefined
                : setTimeout(pause, DOUBLE);
        }
    };

    return (
        // biome-ignore-start lint/a11y/noNoninteractiveElementInteractions: the keys do the same, whatever has the focus (`useShortcuts`).
        // biome-ignore-start lint/a11y/noStaticElementInteractions: as above.
        <div
            className='rf-player__stage'
            onPointerDown={onPointerDown}
            onDoubleClick={controls.toggleFullscreen}
        />
    );
};
