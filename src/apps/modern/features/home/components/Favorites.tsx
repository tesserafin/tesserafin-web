import React, { type FC } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { BaseItemKind } from 'lib/tesserafin-sdk';
import { EmptyState, MediaCard, MediaShelf } from 'ui';

import { useFavoriteItems } from '../api/useFavoriteItems';
import { toMediaCardPropsArray } from '../utils/mediaCardProps';
import HomeSection from './HomeSection';

const PORTRAIT_FAVORITE_OPTIONS = { imageAspect: 'poster' as const };
const EPISODE_OPTIONS = { imageAspect: 'backdrop' as const, preferThumb: true };

/**
 * Favourite movies, shows and episodes. An empty section is hidden; one message stands in when all
 * of them are empty.
 */
const Favorites: FC = () => {
    const { client } = useApi();

    const moviesQuery = useFavoriteItems([BaseItemKind.Movie]);
    const seriesQuery = useFavoriteItems([BaseItemKind.Series]);
    const episodesQuery = useFavoriteItems([BaseItemKind.Episode]);

    const isMoviesEmpty = !moviesQuery.data?.Items?.length;
    const isSeriesEmpty = !seriesQuery.data?.Items?.length;
    const isEpisodesEmpty = !episodesQuery.data?.Items?.length;

    const isAllEmpty =
        !moviesQuery.isPending &&
        !moviesQuery.isError &&
        isMoviesEmpty &&
        !seriesQuery.isPending &&
        !seriesQuery.isError &&
        isSeriesEmpty &&
        !episodesQuery.isPending &&
        !episodesQuery.isError &&
        isEpisodesEmpty;

    const moviesTitle = globalize.translate('Movies');
    const showsTitle = globalize.translate('Shows');
    const episodesTitle = globalize.translate('Episodes');

    return (
        <>
            <HomeSection
                title={moviesTitle}
                isLoading={moviesQuery.isPending}
                coming={{ aspect: PORTRAIT_FAVORITE_OPTIONS.imageAspect }}
                isError={moviesQuery.isError}
                onRetry={() => void moviesQuery.refetch()}
                isEmpty={isMoviesEmpty}
            >
                <MediaShelf id='home-favorites-movies' title={moviesTitle}>
                    {toMediaCardPropsArray(
                        moviesQuery.data?.Items,
                        client,
                        PORTRAIT_FAVORITE_OPTIONS
                    ).map((cardProps) => (
                        <MediaCard key={cardProps.href} {...cardProps} />
                    ))}
                </MediaShelf>
            </HomeSection>

            <HomeSection
                title={showsTitle}
                isLoading={seriesQuery.isPending}
                coming={{ aspect: PORTRAIT_FAVORITE_OPTIONS.imageAspect }}
                isError={seriesQuery.isError}
                onRetry={() => void seriesQuery.refetch()}
                isEmpty={isSeriesEmpty}
            >
                <MediaShelf id='home-favorites-shows' title={showsTitle}>
                    {toMediaCardPropsArray(
                        seriesQuery.data?.Items,
                        client,
                        PORTRAIT_FAVORITE_OPTIONS
                    ).map((cardProps) => (
                        <MediaCard key={cardProps.href} {...cardProps} />
                    ))}
                </MediaShelf>
            </HomeSection>

            <HomeSection
                title={episodesTitle}
                isLoading={episodesQuery.isPending}
                coming={{ aspect: EPISODE_OPTIONS.imageAspect }}
                isError={episodesQuery.isError}
                onRetry={() => void episodesQuery.refetch()}
                isEmpty={isEpisodesEmpty}
            >
                <MediaShelf id='home-favorites-episodes' title={episodesTitle}>
                    {toMediaCardPropsArray(
                        episodesQuery.data?.Items,
                        client,
                        EPISODE_OPTIONS
                    ).map((cardProps) => (
                        <MediaCard key={cardProps.href} {...cardProps} />
                    ))}
                </MediaShelf>
            </HomeSection>

            {isAllEmpty && (
                <EmptyState title={globalize.translate('MessageNothingHere')} />
            )}
        </>
    );
};

export default Favorites;
