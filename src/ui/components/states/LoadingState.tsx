import React, { type FC } from 'react';

import type { ShelfRecipe } from 'themes/platform/contract';

import { usePresentation } from '../../presentation/PresentationContext';
import { cardLook, type MediaCardImageAspect } from '../MediaCard/MediaCard';
import { MediaGrid, type MediaGridProps } from '../MediaGrid/MediaGrid';
import type { MediaShelfDensity } from '../MediaShelf/MediaShelf';

import '../MediaShelf/MediaShelf.scss';
import './states.scss';

export type LoadingStateVariant = 'shelf' | 'grid' | 'block';

/** The cards that are on their way: said as they will be, their places are where they will be. */
export interface ComingCards
    extends Partial<ShelfRecipe>,
        Pick<MediaGridProps, 'context' | 'minItemWidth'> {
    aspect?: MediaCardImageAspect;
    density?: MediaShelfDensity;
}

export interface LoadingStateProps extends ComingCards {
    /** A shelf of cards, a page of them, or one region such as a form. */
    variant?: LoadingStateVariant;
    /** How many cards. */
    itemCount?: number;
    /** Screen-reader text for the busy region; callers own translation. */
    label?: string;
    className?: string;
}

/**
 * Something is on its way: `data-rf-slot="state-loading"`, one busy `role="status"`. Shown only when it
 * takes time (`states.scss`): what comes at once must not flash.
 */
export const LoadingState: FC<LoadingStateProps> = ({
    variant = 'shelf',
    itemCount = 12,
    label = 'Loading…',
    className,
    aspect = 'poster',
    density = 'comfortable',
    layout = 'row',
    shape,
    context,
    minItemWidth
}) => {
    const look = cardLook(usePresentation(), aspect, shape);
    const cards = Array.from({ length: itemCount }, (_, index) => (
        <div
            key={index}
            className={`rf-media-card rf-media-card--${aspect} rf-loading-state__skeleton`}
            {...look}
        >
            <span className='rf-media-card__image-wrap'>
                <span className='rf-media-card__placeholder' />
            </span>
            <span className='rf-media-card__text'>
                <span className='rf-media-card__title'>&nbsp;</span>
                <span className='rf-media-card__subtitle'>&nbsp;</span>
            </span>
        </div>
    ));

    return (
        <div
            className={['rf-loading-state', className]
                .filter(Boolean)
                .join(' ')}
            data-rf-slot='state-loading'
            role='status'
            aria-busy='true'
            aria-live='polite'
        >
            <span className='rf-loading-state__sr-label'>{label}</span>
            <div aria-hidden='true'>
                {variant === 'block' && (
                    <div className='rf-loading-state__skeleton rf-loading-state__block' />
                )}
                {variant === 'shelf' && (
                    <div
                        className='rf-media-shelf'
                        data-rf-shelf-layout={layout}
                    >
                        <div
                            className={`rf-media-shelf__scroller rf-media-shelf__scroller--${density}`}
                        >
                            {cards}
                        </div>
                    </div>
                )}
                {variant === 'grid' && (
                    <MediaGrid
                        density={density === 'compact' ? density : undefined}
                        context={context}
                        minItemWidth={minItemWidth}
                    >
                        {cards}
                    </MediaGrid>
                )}
            </div>
        </div>
    );
};

export default LoadingState;
