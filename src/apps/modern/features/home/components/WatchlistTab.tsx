import React from 'react';

import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { MediaCard, MediaShelf } from 'ui';

import {
    usePersonalLibraryUpdate,
    useWatchlist
} from '../api/usePersonalLibrary';
import { toMediaCardProps } from '../utils/mediaCardProps';
import HomeSection from './HomeSection';

export default function WatchlistTab() {
    const { client } = useApi();
    const list = useWatchlist();
    const update = usePersonalLibraryUpdate();
    const items = list.data?.pages.flatMap((page) => page.Items ?? []) ?? [];
    const title = globalize.translate('Watchlist');

    return (
        <HomeSection
            title={title}
            isLoading={list.isPending}
            isError={list.isError && !items.length}
            onRetry={() => void list.refetch()}
            isEmpty={!items.length}
            emptyLabel={globalize.translate('WatchlistEmpty')}
        >
            <MediaShelf id='home-watchlist' title={title}>
                {items.map((item) => {
                    const card = toMediaCardProps(item, client, {
                        imageAspect: 'poster'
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
            </MediaShelf>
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
        </HomeSection>
    );
}
