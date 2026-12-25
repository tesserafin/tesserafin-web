import FastForward from '@mui/icons-material/FastForward';
import FastRewind from '@mui/icons-material/FastRewind';
import FirstPage from '@mui/icons-material/FirstPage';
import LastPage from '@mui/icons-material/LastPage';
import Pause from '@mui/icons-material/Pause';
import PlayArrow from '@mui/icons-material/PlayArrow';
import SkipNext from '@mui/icons-material/SkipNext';
import SkipPrevious from '@mui/icons-material/SkipPrevious';
import React, { type FC, type Ref } from 'react';

import globalize from 'lib/globalize';

import { controls, type VideoPlayback } from '../videoPlayback';
import { Control } from './Control';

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
                    <SkipPrevious />
                </Control>
            )}
            {hasChapters && (
                <Control
                    label={globalize.translate('PreviousChapter')}
                    shortcut='PageDown'
                    part='spare'
                    onClick={controls.previousChapter}
                >
                    <FirstPage />
                </Control>
            )}
            <Control
                label={globalize.translate('Rewind')}
                shortcut='J'
                disabled={!canSeek}
                onClick={controls.rewind}
            >
                <FastRewind />
            </Control>
            <Control
                ref={mainRef}
                label={globalize.translate(isPaused ? 'Play' : 'ButtonPause')}
                shortcut='K'
                kind='main'
                onClick={controls.playPause}
            >
                {isPaused ? <PlayArrow /> : <Pause />}
            </Control>
            <Control
                label={globalize.translate('FastForward')}
                shortcut='L'
                disabled={!canSeek}
                onClick={controls.fastForward}
            >
                <FastForward />
            </Control>
            {hasChapters && (
                <Control
                    label={globalize.translate('NextChapter')}
                    shortcut='PageUp'
                    part='spare'
                    onClick={controls.nextChapter}
                >
                    <LastPage />
                </Control>
            )}
            {isInQueue && (
                <Control
                    label={globalize.translate('NextTrack')}
                    shortcut='Shift+N'
                    onClick={controls.nextTrack}
                >
                    <SkipNext />
                </Control>
            )}
        </div>
    );
};
