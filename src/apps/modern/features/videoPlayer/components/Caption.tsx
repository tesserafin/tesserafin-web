import React, { type FC } from 'react';

import type { VideoTitle } from '../videoTitle';

export const Caption: FC<{ title: VideoTitle; channel?: string }> = ({
    title: { parent, name },
    channel
}) => (
    <div className='rf-player__caption' data-rf-slot='player-title'>
        {(channel || parent) && (
            <p className='rf-player__parent'>
                {[channel, parent].filter(Boolean).join(' · ')}
            </p>
        )}
        <h1 className='rf-player__name'>{name}</h1>
    </div>
);
