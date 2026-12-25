import React, { type FC } from 'react';

import { playbackManager } from 'components/playback/playbackmanager';
import globalize from 'lib/globalize';
import datetime from 'scripts/datetime';
import type { BaseItemDto } from 'lib/tesserafin-sdk';
import type { Presentation } from 'themes/platform/contract';
import { Ambient, Title } from 'ui';

import { toMediaCardProps, type ImageApiClient } from '../utils/mediaCardProps';

import './HomeHero.scss';
import { Icon } from 'ui/components/Icon/Icon';

export interface HomeHeroProps {
    /** Already-fetched Continue Watching items. Never fetched here. */
    resumeItems: BaseItemDto[] | null | undefined;
    /** Already-fetched Next Up items. Never fetched here. */
    nextUpItems: BaseItemDto[] | null | undefined;
    featuredMovie?: BaseItemDto;
    /** A shelf that comes before the ones that are here may still have the item to show. */
    isLoading?: boolean;
    apiClient: ImageApiClient | undefined;
    /** The recipe's `backdrop: 'ambient'`: the artwork also stands, blurred, behind the page. */
    ambient?: boolean;
    /** `presentation.page.home.featured`. */
    recipe?: Presentation['page']['home']['featured'];
}

/**
 * The `hero` section of the Home recipe (RFC-0007 §4.7).
 *
 * Reuse the resume, next-up and latest shelves, in that order. The viewer can still
 * reach every item in its original shelf. The hero never starts a separate library query.
 * The title opens the details page. Play uses the saved position when one exists.
 */
export const HomeHero: FC<HomeHeroProps> = ({
    resumeItems,
    nextUpItems,
    featuredMovie,
    isLoading,
    apiClient,
    ambient,
    recipe
}) => {
    // Its place is kept: the shelves under it stay where they are.
    if (isLoading) {
        return (
            <section
                className='rf-home-hero rf-home-hero--coming'
                data-rf-slot='home-hero'
                data-rf-words={recipe?.words}
                data-rf-height={recipe?.height}
                aria-hidden='true'
            >
                <span className='rf-home-hero__image' />
                <div className='rf-home-hero__body' />
            </section>
        );
    }
    const item = resumeItems?.[0] ?? nextUpItems?.[0] ?? featuredMovie;
    if (!item) return null;

    const position = item.UserData?.PlaybackPositionTicks ?? 0;

    const { title, subtitle, imageUrl, href } = toMediaCardProps(
        item,
        apiClient,
        { imageAspect: 'backdrop', preferBackdrop: true, preferThumb: true }
    );

    return (
        <section
            className='rf-home-hero'
            data-rf-slot='home-hero'
            data-rf-words={recipe?.words}
            data-rf-height={recipe?.height}
            aria-labelledby='rf-home-hero-title'
        >
            {/* The same URL as the artwork below, so the browser fetches it once. */}
            {imageUrl && ambient && <Ambient src={imageUrl} />}
            {imageUrl && (
                // Decorative: the title beside it is the accessible name of the region, so
                // announcing the artwork again would only repeat it (WCAG 1.1.1, decorative).
                // Not lazy: the hero is the first thing on the page, and lazy loading held its
                // largest paint back.
                <img className='rf-home-hero__image' src={imageUrl} alt='' />
            )}
            <div className='rf-home-hero__body'>
                <Title kind='hero' id='rf-home-hero-title'>
                    <a href={href}>{title}</a>
                </Title>
                {subtitle && (
                    <p className='rf-home-hero__subtitle'>{subtitle}</p>
                )}
                <button
                    type='button'
                    className='rf-home-hero__action'
                    data-rf-slot='button'
                    data-rf-button='main'
                    onClick={() => {
                        void playbackManager.play({
                            items: [item],
                            startPositionTicks: position
                        });
                    }}
                >
                    <span data-rf-slot='button-icon'>
                        <Icon name='play_arrow' />
                    </span>
                    {position > 0
                        ? globalize.translate(
                              'ResumeAt',
                              datetime.getDisplayRunningTime(position)
                          )
                        : globalize.translate('Play')}
                </button>
            </div>
        </section>
    );
};

export default HomeHero;
