import React, { type FC, useCallback } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';

import { useApi } from 'hooks/useApi';
import { useItem } from 'hooks/useItem';
import globalize from 'lib/globalize';
import { ContentPackGrouping } from 'lib/tesserafin-sdk/generated/models/content-pack-grouping';
import type { MediaCardImageAspect, TabItem } from 'ui';
import {
    EmptyState,
    ErrorState,
    LoadingState,
    MediaCard,
    MediaGrid,
    Pagination,
    Surface,
    Tabs,
    Title,
    usePresentation
} from 'ui';

import type { ImageApiClient } from '../../home/utils/mediaCardProps';
import { toMediaCardPropsArray } from '../../home/utils/mediaCardProps';
import { isNotFoundError } from '../api/contentPackErrors';
import {
    useContentPack,
    useContentPackItems
} from '../api/useContentPackQueries';
import { packMediaOf } from '../constants/packMedia';
import { usePackView } from '../hooks/usePackView';
import ContentPackDetailActions from './ContentPackDetailActions';
import { PackPhotos } from './PackPhotos';

/** One page of a pack. Matches the paging convention the library grid already uses. */
export const CONTENT_PACK_PAGE_SIZE = 50;

const pageLabel = (page: number, totalPages: number): string =>
    globalize.translate('PaginationPageLabel', page, totalPages);

const parsePage = (raw: string | null): number => {
    const parsed = Number.parseInt(raw ?? '1', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
};

interface ContentPackItemsProps {
    itemsQuery: ReturnType<typeof useContentPackItems>;
    apiClient: ImageApiClient | undefined;
    imageAspect: MediaCardImageAspect;
    label: string;
    /** Where the card of a genre leads: to its items in this pack. */
    genreHref?: (genreId: string) => string;
    page: number;
    totalPages: number;
    onRetry: () => void;
    onPreviousPage: () => void;
    onNextPage: () => void;
}

/**
 * The items region: loading, transport error, empty pack, or a page of cards.
 *
 * Its own component with four early returns rather than four nested ternaries inside the route —
 * the same four-state contract `features/library/components/LibraryItemsGrid.tsx` follows, and for
 * the same reason: each state is a distinct thing the viewer is being told, and a ternary chain
 * makes it very easy to accidentally tell them two of them at once.
 */
const ContentPackItems: FC<ContentPackItemsProps> = ({
    itemsQuery,
    apiClient,
    imageAspect,
    label,
    genreHref,
    page,
    totalPages,
    onRetry,
    onPreviousPage,
    onNextPage
}) => {
    if (itemsQuery.isPending) {
        return (
            <LoadingState
                variant='grid'
                label={globalize.translate('Loading')}
            />
        );
    }

    if (itemsQuery.isError) {
        return (
            <ErrorState
                title={globalize.translate('HeaderError')}
                message={globalize.translate('ErrorDefault')}
                retryLabel={globalize.translate('Retry')}
                onRetry={onRetry}
            />
        );
    }

    const items = itemsQuery.data?.items ?? [];
    if (items.length === 0) {
        return (
            <EmptyState
                title={globalize.translate('MessageContentPackEmpty')}
            />
        );
    }

    return (
        <>
            <MediaGrid
                context='library'
                density='comfortable'
                aria-label={label}
            >
                {toMediaCardPropsArray(items, apiClient, {
                    imageAspect,
                    preferThumb: false
                }).map((cardProps, index) => (
                    <MediaCard
                        key={items[index].Id}
                        {...cardProps}
                        href={
                            genreHref?.(items[index].Id ?? '') ?? cardProps.href
                        }
                    />
                ))}
            </MediaGrid>

            {totalPages > 1 && (
                <Pagination
                    page={page}
                    totalPages={totalPages}
                    previousLabel={globalize.translate('Previous')}
                    nextLabel={globalize.translate('Next')}
                    pageLabel={pageLabel}
                    aria-label={globalize.translate('Pagination')}
                    onPreviousPage={onPreviousPage}
                    onNextPage={onNextPage}
                />
            )}
        </>
    );
};

/**
 * `/contentpacks/:packId` — one pack's mixed-media browse (#138 §6).
 *
 * ## Why Home's card adapter and not the library one
 *
 * A pack holds whatever its owner put in it: a film, a series, an episode, an album, a book, a
 * recording. `features/library/utils/mediaCardProps.ts` documents itself as covering Movie/Series
 * leaf items only, so it would mis-route half of that. `features/home/utils/mediaCardProps.ts`
 * already mirrors `appRouter.getRouteUrl()`'s branches — folders, Live TV, home videos, mixed
 * libraries, and everything else to `/details` — and already selects artwork per item (own thumb,
 * series-inherited thumb, own primary, series-inherited primary, backdrop). That is the whole of
 * the mixed-media behaviour this route needs, and reusing it is what keeps the two surfaces from
 * disagreeing about where an item lives.
 *
 * ## Aspect
 *
 * One aspect for the grid: that of the media the pack is for, or, for a pack that is for anything, the
 * resolved `presentation.mediaCard.imageAspect` — the contract names that value as "the DEFAULT a
 * consuming route may read". A per-family aspect would
 * need a new media-family classifier, and adding a third one is exactly what this milestone is
 * forbidden to do. Artwork selection and destination still differ per item, through the Home
 * adapter, which is where the family differences actually live.
 *
 * ## What this surface must not hint at
 *
 * `TotalRecordCount` is the paging total for the items this caller may see. It is used for paging
 * and for nothing else — in particular it is never compared against the pack's `VisibleItemCount`
 * to suggest that other members exist. A pack that shows this caller nothing is simply empty.
 */
const ContentPackBrowse: FC = () => {
    const { packId } = useParams<{ packId: string }>();
    const [searchParams, setSearchParams] = useSearchParams();
    const { client: apiClient } = useApi();
    const presentation = usePresentation();

    const page = parsePage(searchParams.get('page'));
    const packQuery = useContentPack(packId);
    const view = usePackView(packId, packQuery.data);
    const { data: genre } = useItem(view.genreId);
    const itemsQuery = useContentPackItems(
        packId,
        {
            startIndex: (page - 1) * CONTENT_PACK_PAGE_SIZE,
            limit: CONTENT_PACK_PAGE_SIZE,
            by: view.by,
            genreId: view.genreId
        },
        { enabled: (!view.needsPack || packQuery.isSuccess) && !view.wall }
    );
    const onViewChange = useCallback(
        (_: number, { id }: TabItem) => view.choose(id),
        [view.choose]
    );

    const goToPage = useCallback(
        (next: number) => {
            searchParams.set('page', String(next));
            setSearchParams(searchParams);
        },
        [searchParams, setSearchParams]
    );
    const goToPrevious = useCallback(
        () => goToPage(page - 1),
        [goToPage, page]
    );
    const goToNext = useCallback(() => goToPage(page + 1), [goToPage, page]);

    const onRetry = useCallback(() => {
        void packQuery.refetch();
        void itemsQuery.refetch();
    }, [packQuery, itemsQuery]);

    if (packQuery.isPending) {
        return (
            <LoadingState
                variant='block'
                label={globalize.translate('Loading')}
            />
        );
    }

    /*
     * A 404 is "absent OR wholly inaccessible", and the contract makes those indistinguishable on
     * purpose. The surface says the one thing it is entitled to say and offers no retry, because a
     * retry cannot change the answer.
     */
    if (packQuery.isError && isNotFoundError(packQuery.error)) {
        return (
            <EmptyState
                title={globalize.translate('MessageContentPackUnavailable')}
            />
        );
    }

    if (packQuery.isError) {
        return (
            <ErrorState
                title={globalize.translate('HeaderError')}
                message={globalize.translate('ErrorDefault')}
                retryLabel={globalize.translate('Retry')}
                onRetry={onRetry}
            />
        );
    }

    const pack = packQuery.data;
    const totalPages = Math.max(
        1,
        Math.ceil(
            (itemsQuery.data?.totalRecordCount ?? 0) / CONTENT_PACK_PAGE_SIZE
        )
    );

    const choice = view.views.length > 0 && (
        <Tabs
            items={view.views.map(({ id, label }) => ({
                id,
                label: globalize.translate(label)
            }))}
            value={view.index}
            onChange={onViewChange}
            aria-label={pack?.Name ?? ''}
        />
    );

    return (
        <Surface className='rf-content-pack'>
            <Title kind='page' data-content-packs='pack-name'>
                {pack?.Name}
            </Title>
            {pack?.Description ? (
                <p data-content-packs='pack-description'>{pack.Description}</p>
            ) : null}
            <p data-content-packs='pack-count'>
                {globalize.translate('ItemCount', pack?.VisibleItemCount ?? 0)}
            </p>

            {/*
             * Rename and delete for THIS pack, from the route that is showing it. Same dialogs,
             * same copy, same mutations as the mosaic's manager bar — see
             * ContentPackDetailActions. Rendered only once the pack is loaded, because both
             * actions name it.
             */}
            {pack ? <ContentPackDetailActions pack={pack} /> : null}

            {choice}
            {genre && <Title kind='section'>{genre.Name}</Title>}

            {view.wall ? (
                <PackPhotos
                    packId={packId}
                    name={pack?.Name ?? ''}
                    arrangement={view.wall}
                    choice={choice}
                />
            ) : (
                <ContentPackItems
                    itemsQuery={itemsQuery}
                    apiClient={apiClient}
                    imageAspect={
                        packMediaOf(pack).imageAspect ??
                        presentation.mediaCard.imageAspect
                    }
                    label={pack?.Name ?? ''}
                    genreHref={
                        view.by === ContentPackGrouping.Genre
                            ? (id) =>
                                  `#/contentpacks/${encodeURIComponent(packId ?? '')}?genre=${id}`
                            : undefined
                    }
                    page={page}
                    totalPages={totalPages}
                    onRetry={onRetry}
                    onPreviousPage={goToPrevious}
                    onNextPage={goToNext}
                />
            )}
        </Surface>
    );
};

export default ContentPackBrowse;
