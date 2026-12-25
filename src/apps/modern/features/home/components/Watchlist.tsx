import React, { type FC } from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import {
    EmptyState,
    ErrorState,
    LoadingState,
    MediaCard,
    MediaGrid,
    usePresentation
} from 'ui';

import {
    usePersonalLibraryUpdate,
    useWatchlist
} from '../api/usePersonalLibrary';
import { toMediaCardProps } from '../utils/mediaCardProps';

/** What the viewer put aside to watch, the latest first. */
const Watchlist: FC = () => {
    const { client } = useApi();
    const list = useWatchlist();
    const update = usePersonalLibraryUpdate();
    const imageAspect = usePresentation().page.library.cardAspect;
    const items = list.data?.pages.flatMap((page) => page.Items ?? []) ?? [];

    if (list.isPending) {
        return (
            <LoadingState
                variant='grid'
                aspect={imageAspect}
                context='library'
                label={globalize.translate('Loading')}
            />
        );
    }
    if (!items.length) {
        return list.isError ? (
            <ErrorState
                title={globalize.translate('HeaderError')}
                message={globalize.translate('ErrorDefault')}
                retryLabel={globalize.translate('Retry')}
                onRetry={() => void list.refetch()}
            />
        ) : (
            <EmptyState title={globalize.translate('WatchlistEmpty')} />
        );
    }

    return (
        <>
            <MediaGrid
                id='watchlist'
                context='library'
                aria-label={globalize.translate('Watchlist')}
            >
                {items.map((item) => {
                    const card = toMediaCardProps(item, client, {
                        imageAspect
                    });
                    if (!card || !item.Id) return null;
                    const itemId = item.Id;
                    return (
                        <MediaCard
                            key={itemId}
                            {...card}
                            actions={[
                                ...(card.actions ?? []),
                                {
                                    id: 'remove-watchlist',
                                    label: globalize.translate(
                                        'RemoveFromWatchlist'
                                    ),
                                    icon: (
                                        <span
                                            className='material-icons'
                                            aria-hidden
                                        >
                                            bookmark_remove
                                        </span>
                                    ),
                                    onClick: () => {
                                        if (!update.isPending)
                                            update.mutate({
                                                itemId,
                                                patch: { IsInWatchlist: false }
                                            });
                                    }
                                }
                            ]}
                        />
                    );
                })}
            </MediaGrid>
            {list.hasNextPage && (
                <button
                    type='button'
                    data-rf-slot='button'
                    data-rf-button='second'
                    disabled={list.isFetchingNextPage}
                    onClick={() => void list.fetchNextPage()}
                >
                    {globalize.translate(
                        list.isFetchNextPageError
                            ? 'Retry'
                            : 'WatchlistLoadMore'
                    )}
                </button>
            )}
        </>
    );
};

export default Watchlist;
