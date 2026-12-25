import { useQueryClient } from '@tanstack/react-query';
import React, { type FC, useSyncExternalStore } from 'react';

import {
    getNowPlaying,
    subscribeNowPlaying
} from 'apps/modern/features/nowPlaying/nowPlaying';
import itemContextMenu from 'components/itemContextMenu';
import layoutManager from 'components/layoutManager';
import { playbackManager } from 'components/playback/playbackmanager';
import FavoriteButton from 'elements/emby-ratingbutton/FavoriteButton';
import globalize from 'lib/globalize';
import datetime from 'scripts/datetime';
import { MediaList, MediaRow, Title } from 'ui';
import { getWatchState } from 'utils/watchState';

import type { DetailItem, DetailUser } from '../adapters/itemDetailsApi';
import { itemHref, primaryImageUrl } from '../utils/links';
import { Icon } from 'ui/components/Icon/Icon';

interface ItemRowsProps {
    /** What they are in. */
    parent: DetailItem;
    items: DetailItem[];
    user: DetailUser;
    label: string;
}

const isTrack = ({ MediaType }: DetailItem) => MediaType === 'Audio';

const namesOf = (item: DetailItem): string =>
    ((item.Artists ?? []) as string[]).join(', ');

/** Who plays a track, where the album does not say so already. */
function subtitleOf(item: DetailItem, parent: DetailItem) {
    if (!isTrack(item))
        return parent.Type === 'Playlist'
            ? ((item.SeriesName as string) ??
                  (item.ProductionYear
                      ? String(item.ProductionYear)
                      : undefined))
            : undefined;
    const names = namesOf(item);
    return names === parent.AlbumArtist ? undefined : names || undefined;
}

/** The tracks by disc, in the order the server gave them; a single disc has no name. */
function discsOf(items: DetailItem[]): [number | null, DetailItem[]][] {
    const discs = new Map<number, DetailItem[]>();
    for (const item of items) {
        const disc = isTrack(item)
            ? ((item.ParentIndexNumber as number) ?? 1)
            : 1;
        discs.set(disc, [...(discs.get(disc) ?? []), item]);
    }
    return discs.size > 1 ? [...discs] : [[null, items]];
}

const TrackActions: FC<{ item: DetailItem; user: DetailUser }> = ({
    item,
    user
}) => {
    const queryClient = useQueryClient();
    const openMenu = (event: React.MouseEvent<HTMLButtonElement>) => {
        itemContextMenu
            .show({ item, user, positionTo: event.currentTarget })
            .then((result: { deleted?: boolean; updated?: boolean }) => {
                if (result.deleted || result.updated)
                    void queryClient.invalidateQueries({
                        queryKey: ['itemDetails']
                    });
            })
            .catch(() => {
                // Closed without a choice.
            });
    };
    return (
        <>
            <FavoriteButton
                isFavorite={
                    (item.UserData as { IsFavorite?: boolean } | undefined)
                        ?.IsFavorite
                }
                itemId={item.Id}
                queryKey={['itemDetails', 'children']}
            />
            <button
                type='button'
                data-rf-slot='icon-button'
                title={globalize.translate('ButtonMore')}
                aria-label={`${globalize.translate('ButtonMore')} – ${item.Name}`}
                onClick={openMenu}
            >
                <Icon name='more_vert' />
            </button>
        </>
    );
};

/**
 * What an album, a season or a playlist holds, in order. A track plays, and those after it follow;
 * anything else opens its page.
 */
const ItemRows: FC<ItemRowsProps> = ({ parent, items, user, label }) => {
    const playing = useSyncExternalStore(subscribeNowPlaying, getNowPlaying);
    const isPlaylist = parent.Type === 'Playlist';
    const tracks = items.filter(isTrack);

    const row = (item: DetailItem, index: number) => {
        const common = {
            title: item.Name ?? '',
            subtitle: subtitleOf(item, parent),
            meta: item.RunTimeTicks
                ? datetime.getDisplayRunningTime(item.RunTimeTicks)
                : undefined
        };
        if (!isTrack(item))
            return (
                <MediaRow
                    key={`${item.Id}-${index}`}
                    {...common}
                    {...getWatchState(
                        item.UserData as Parameters<typeof getWatchState>[0]
                    )}
                    number={
                        isPlaylist
                            ? index + 1
                            : ((item.IndexNumber as number) ?? undefined)
                    }
                    playedLabel={globalize.translate('Watched')}
                    text={(item.Overview as string) ?? undefined}
                    imageUrl={primaryImageUrl(item)}
                    imageAspect='backdrop'
                    href={itemHref(item)}
                />
            );

        const isCurrent = playing?.item.Id === item.Id;
        const playingState = playing?.isPaused ? 'paused' : 'playing';
        return (
            <MediaRow
                key={`${item.Id}-${index}`}
                {...common}
                number={
                    isPlaylist
                        ? index + 1
                        : ((item.IndexNumber as number) ?? index + 1)
                }
                current={isCurrent ? playingState : undefined}
                selectLabel={`${globalize.translate('Play')} – ${item.Name}`}
                onSelect={() =>
                    void playbackManager.play({
                        items: tracks,
                        startIndex: tracks.indexOf(item)
                    })
                }
                actions={
                    layoutManager.tv ? undefined : (
                        <TrackActions item={item} user={user} />
                    )
                }
            />
        );
    };

    return (
        isPlaylist
            ? ([[null, items]] as ReturnType<typeof discsOf>)
            : discsOf(items)
    ).map(([disc, held]) =>
        disc === null ? (
            <MediaList key='all' label={label}>
                {held.map(row)}
            </MediaList>
        ) : (
            <React.Fragment key={disc}>
                <Title kind='group' level={3}>
                    {globalize.translate('ValueDiscNumber', disc)}
                </Title>
                <MediaList label={globalize.translate('ValueDiscNumber', disc)}>
                    {held.map(row)}
                </MediaList>
            </React.Fragment>
        )
    );
};

export default ItemRows;
