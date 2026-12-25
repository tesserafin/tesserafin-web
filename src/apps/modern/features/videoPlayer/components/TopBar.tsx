import React, { type FC } from 'react';

import RemotePlayButton from 'apps/modern/components/AppToolbar/RemotePlayButton';
import { appRouter } from 'components/router/appRouter';
import globalize from 'lib/globalize';

import type { VideoTitle } from '../videoTitle';
import { Caption } from './Caption';
import { Control } from './Control';
import { Icon } from 'ui/components/Icon/Icon';

const goBack = () => {
    appRouter.back().catch((error: unknown) => {
        console.error('[videoPlayer] could not go back', error);
    });
};

/** The way out, what plays if the theme wants it there, and where else it could. */
export const TopBar: FC<{ title: VideoTitle | null; isShown: boolean }> = ({
    title,
    isShown
}) => (
    <header
        className='rf-player__top'
        data-rf-slot='player-top'
        inert={!isShown}
    >
        <div className='rf-player__heading'>
            <Control label={globalize.translate('ButtonBack')} onClick={goBack}>
                <Icon name='arrow_back' />
            </Control>
            {title && <Caption title={title} />}
        </div>
        <div className='rf-player__cast'>
            <RemotePlayButton />
        </div>
    </header>
);
