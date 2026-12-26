/** What the actions of the Item Details page do. No theme has a say in any of it. */
import { useCallback } from 'react';

import confirm from 'components/confirm/confirm';
import itemContextMenu from 'components/itemContextMenu';
import { playbackManager } from 'components/playback/playbackmanager';
import { appRouter } from 'components/router/appRouter';
import { EventType } from 'constants/eventType';
import globalize from 'lib/globalize';
import { download } from 'scripts/fileDownloader';
import Dashboard from 'utils/dashboard';
import Events from 'utils/events';

import {
    fetchProgramChannel,
    getDetailsApiClient,
    itemDownloadUrl,
    type DetailItem,
    type DetailUser
} from '../adapters/itemDetailsApi';
import type { TrackSelection } from './useTrackSelection';

export interface ContextMenuOptions {
    item: DetailItem;
    open: false;
    play: false;
    playAllFromHere: false;
    queueAllFromHere: false;
    positionTo?: HTMLElement;
    cancelTimer: false;
    record: false;
    deleteItem: boolean;
    shuffle: false;
    instantMix: false;
    user: DetailUser;
    share: true;
}

/** Whether an item may be deleted is a property of the item, not of the user's role. */
export function contextMenuOptions(
    item: DetailItem,
    user: DetailUser,
    positionTo?: HTMLElement
): ContextMenuOptions {
    return {
        item,
        open: false,
        play: false,
        playAllFromHere: false,
        queueAllFromHere: false,
        positionTo,
        cancelTimer: false,
        record: false,
        deleteItem: item.CanDelete === true,
        shuffle: false,
        instantMix: false,
        user,
        share: true
    };
}

export interface ItemActions {
    play: () => void;
    replay: () => void;
    instantMix: () => void;
    shuffle: () => void;
    playTrailer: () => void;
    showContextMenu: (anchor: HTMLElement) => void;
    identify: () => void;
    splitVersions: () => void;
    cancelTimer: () => void;
    cancelSeriesTimer: () => void;
    downloadItem: () => void;
}

interface UseItemActionsArgs {
    item: DetailItem;
    user: DetailUser;
    tracks: TrackSelection;
    serverId?: string;
    refresh: () => void;
}

/**
 * The version and tracks chosen on the page. A series or a season has none of
 * its own: the episode that plays keeps its version and the user's preferences.
 */
function selectedMedia(tracks: TrackSelection) {
    if (!tracks.selectedSourceId) {
        return {};
    }

    return {
        mediaSourceId: tracks.selectedSourceId,
        audioStreamIndex: tracks.selectedAudioIndex || null,
        subtitleStreamIndex: tracks.selectedSubtitleIndex
    };
}

export function useItemActions({
    item,
    user,
    tracks,
    serverId,
    refresh
}: UseItemActionsArgs): ItemActions {
    /** Plays the versions and tracks selected now. A programme plays its channel. */
    const start = useCallback(
        (startPositionTicks: number) => {
            if (item.Type === 'Program' && item.ChannelId) {
                fetchProgramChannel(item)
                    .then((channel) =>
                        playbackManager.play({ items: [channel] })
                    )
                    .catch((error: unknown) => {
                        console.error(
                            '[ItemDetails] failed to play channel',
                            error
                        );
                    });
                return;
            }

            playbackManager.play({
                items: [item],
                startPositionTicks,
                ...selectedMedia(tracks)
            });
        },
        [item, tracks]
    );

    const play = useCallback(() => {
        const userData = item.UserData as
            | { PlaybackPositionTicks?: number }
            | undefined;
        start(userData?.PlaybackPositionTicks ?? 0);
    }, [item, start]);

    const replay = useCallback(() => start(0), [start]);

    const instantMix = useCallback(() => {
        playbackManager.instantMix(item);
    }, [item]);

    const shuffle = useCallback(() => {
        playbackManager.shuffle(item);
    }, [item]);

    const playTrailer = useCallback(() => {
        playbackManager.playTrailers(item);
    }, [item]);

    /** The menu is about the item, whatever version is selected. */
    const showContextMenu = useCallback(
        (anchor: HTMLElement) => {
            itemContextMenu
                .show(contextMenuOptions(item, user, anchor))
                .then((result: { deleted?: boolean; updated?: boolean }) => {
                    if (result.deleted) {
                        const parentId =
                            (item.SeasonId as string) ||
                            (item.SeriesId as string) ||
                            (item.ParentId as string);
                        if (parentId) {
                            appRouter.showItem(parentId, item.ServerId);
                        } else {
                            appRouter.goHome();
                        }
                    } else if (result.updated) {
                        refresh();
                    }
                })
                .catch(() => {});
        },
        [item, refresh, user]
    );

    /** The dialog rejects when it is closed without a match. */
    const identify = useCallback(() => {
        import('components/itemidentifier/itemidentifier')
            .then(({ show }) => show(item.Id, serverId))
            .then(refresh)
            .catch(() => {});
    }, [item.Id, refresh, serverId]);

    /** Administrator-only. The confirmation is preserved. */
    const splitVersions = useCallback(() => {
        const client = getDetailsApiClient(serverId);
        confirm(
            globalize.translate('ConfirmSplitMedia'),
            globalize.translate('HeaderSplitMedia')
        )
            .then(() =>
                client.ajax({
                    type: 'DELETE',
                    url: client.getUrl(`Videos/${item.Id}/AlternateSources`)
                })
            )
            .then(() => {
                refresh();
                Events.trigger(document, EventType.REFRESH_NEEDED);
            })
            .catch((error: unknown) => {
                console.error('[ItemDetails] failed to split versions', error);
            });
    }, [item, refresh, serverId]);

    const cancelTimer = useCallback(() => {
        void import('components/recordingcreator/recordinghelper').then(
            ({ default: recordingHelper }) =>
                recordingHelper
                    .cancelTimer(
                        getDetailsApiClient(item.ServerId),
                        item.TimerId
                    )
                    .then(refresh)
        );
    }, [item, refresh]);

    const cancelSeriesTimer = useCallback(() => {
        void import('components/recordingcreator/recordinghelper').then(
            ({ default: recordingHelper }) =>
                recordingHelper
                    .cancelSeriesTimerWithConfirmation(item.Id, item.ServerId)
                    .then(() => {
                        Dashboard.navigate('livetv');
                    })
        );
    }, [item]);

    const downloadItem = useCallback(async () => {
        const url = await itemDownloadUrl(item);
        if (!url) return;
        download([
            {
                url,
                item,
                itemId: item.Id,
                serverId: item.ServerId,
                title: item.Name,
                filename: String(item.Path ?? '').replace(/^.*[\\/]/, '')
            }
        ]);
    }, [item]);

    return {
        play,
        replay,
        instantMix,
        shuffle,
        playTrailer,
        showContextMenu,
        identify,
        splitVersions,
        cancelTimer,
        cancelSeriesTimer,
        downloadItem
    };
}
