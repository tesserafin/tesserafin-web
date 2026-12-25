import React, { type FC, type Ref } from 'react';

import globalize from 'lib/globalize';

import { controls, type VideoPlayback } from '../videoPlayback';
import { Control } from './Control';
import { Icon } from 'ui/components/Icon/Icon';

/** What moves the film: the same in the row of controls and in the middle of the picture. */
export const Transport: FC<{
    video: VideoPlayback;
    mainRef: Ref<HTMLButtonElement>;
}> = ({ video: { item, isPaused, isInQueue, canSeek }, mainRef }) => {
    const hasChapters = (item.Chapters?.length ?? 0) > 1;
    return (
        <div
            className='rf-player__transport'
            data-rf-slot='player-transport'
            dir='ltr'
        >
            {isInQueue && (
                <Control
                    label={globalize.translate('PreviousTrack')}
                    shortcut='Shift+P'
                    onClick={controls.previousTrack}
                >
                    <Icon name='skip_previous' />
                </Control>
            )}
            {hasChapters && (
                <Control
                    label={globalize.translate('PreviousChapter')}
                    shortcut='PageDown'
                    part='spare'
                    onClick={controls.previousChapter}
                >
                    <Icon name='first_page' />
                </Control>
            )}
            <Control
                label={globalize.translate('Rewind')}
                shortcut='J'
                disabled={!canSeek}
                onClick={controls.rewind}
            >
                <Icon name='fast_rewind' />
            </Control>
            <Control
                ref={mainRef}
                label={globalize.translate(isPaused ? 'Play' : 'ButtonPause')}
                shortcut='K'
                kind='main'
                onClick={controls.playPause}
            >
                {isPaused ? <Icon name='play_arrow' /> : <Icon name='pause' />}
            </Control>
            <Control
                label={globalize.translate('FastForward')}
                shortcut='L'
                disabled={!canSeek}
                onClick={controls.fastForward}
            >
                <Icon name='fast_forward' />
            </Control>
            {hasChapters && (
                <Control
                    label={globalize.translate('NextChapter')}
                    shortcut='PageUp'
                    part='spare'
                    onClick={controls.nextChapter}
                >
                    <Icon name='last_page' />
                </Control>
            )}
            {isInQueue && (
                <Control
                    label={globalize.translate('NextTrack')}
                    shortcut='Shift+N'
                    onClick={controls.nextTrack}
                >
                    <Icon name='skip_next' />
                </Control>
            )}
        </div>
    );
};
