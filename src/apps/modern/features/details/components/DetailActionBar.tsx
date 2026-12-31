import useMediaQuery from '@mui/material/useMediaQuery';
import React, {
    Suspense,
    createContext,
    lazy,
    use,
    useCallback,
    useEffect,
    useRef,
    useState,
    type FC
} from 'react';

import itemContextMenu from 'components/itemContextMenu';
import { appHost } from 'components/apphost';
import { AppFeature } from 'constants/appFeature';
import globalize from 'lib/globalize';
import datetime from 'scripts/datetime';
import { useOptimisticToggle } from 'hooks/useOptimisticToggle';
import PlayedButton from 'elements/emby-playstatebutton/PlayedButton';
import FavoriteButton from 'elements/emby-ratingbutton/FavoriteButton';

import { ActionTile, usePresentation } from 'ui';
import { usePersonalLibraryUpdate } from 'apps/modern/features/home/api/usePersonalLibrary';
import { useContentPackManagement } from 'apps/modern/features/contentPacks/hooks/useContentPackManagement';

import type { DetailItem, DetailUser } from '../adapters/itemDetailsApi';
import type { DetailActionName } from '../constants/sections';
import type { ItemActions } from '../hooks/useItemActions';
import { contextMenuOptions } from '../hooks/useItemActions';
import {
    canCancelSeriesTimer,
    canCancelTimer,
    canMarkPlayed,
    canPlayTrailer,
    canRate,
    canSplitVersions,
    needsIdentification,
    playbackGates
} from '../utils/itemPredicates';
import { Icon, type IconName } from 'ui/components/Icon/Icon';

/** Loaded when it is first opened: it brings the generated `ContentPacksApi`, 61 KB. */
const ContentPackAssignment = lazy(
    () =>
        import(
            'apps/modern/features/contentPacks/components/ContentPackAssignment'
        )
);

/** The picture of each action, where they are pictures over their names. */
const ACTION_ICONS: Partial<Record<DetailActionName, IconName>> = {
    btnReplay: 'replay',
    btnInstantMix: 'explore',
    btnShuffle: 'shuffle',
    btnPlayTrailer: 'theaters',
    btnCancelTimer: 'stop',
    btnCancelSeriesTimer: 'cancel',
    btnDownload: 'download',
    btnRestoreResume: 'history',
    btnIdentify: 'image_search',
    btnSplitVersions: 'call_split',
    btnContentPacks: 'widgets',
    btnMoreCommands: 'more_horiz'
};

const TilesContext = createContext(false);

interface ActionButtonProps {
    name: DetailActionName;
    label: string;
    /** A shorter name for a narrow place. */
    shortLabel?: string;
    disabled?: boolean;
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
}

/** One action. `data-detail-action` tells the tests which one it is. */
const ActionButton: FC<ActionButtonProps> = ({
    name,
    label,
    shortLabel = label,
    disabled,
    onClick
}) => {
    const icon = ACTION_ICONS[name];
    if (use(TilesContext) && icon) {
        return (
            <ActionTile
                icon={<Icon name={icon} />}
                label={shortLabel}
                title={label}
                aria-label={label}
                data-detail-action={name}
                disabled={disabled}
                onClick={onClick}
            />
        );
    }
    return (
        <button
            type='button'
            data-rf-slot='button'
            data-rf-button={name === 'btnPlay' ? 'main' : 'second'}
            data-detail-action={name}
            title={label}
            aria-label={label}
            disabled={disabled}
            onClick={onClick}
        >
            {name === 'btnPlay' && (
                <span data-rf-slot='button-icon'>
                    <Icon name='play_arrow' />
                </span>
            )}
            {label}
        </button>
    );
};

interface DetailActionBarProps {
    item: DetailItem;
    user: DetailUser;
    actions: ItemActions;
    /** True when the collection's children contain nothing playable. */
    suppressPlayback?: boolean;
    /** A series' next episode for this viewer: Play continues there, so the button says so. */
    nextEpisode?: DetailItem;
}

const positionOf = (item: DetailItem | undefined): number =>
    (item?.UserData as { PlaybackPositionTicks?: number } | undefined)
        ?.PlaybackPositionTicks ?? 0;

/** What Play will do: resume where, or go on with which episode of a series. */
function playLabel(
    item: DetailItem,
    isResumable: boolean,
    nextEpisode: DetailItem | undefined
): string {
    if (nextEpisode) {
        const season = nextEpisode.ParentIndexNumber;
        const episode = nextEpisode.IndexNumber;
        const position = positionOf(nextEpisode);
        if (season != null && episode != null) {
            const code = `S${String(season).padStart(2, '0')}E${String(episode).padStart(2, '0')}`;
            return position > 0
                ? `${globalize.translate('ResumeEpisode', code)} · ${datetime.getDisplayRunningTime(position)}`
                : globalize.translate('PlayEpisode', code);
        }
        if (position > 0) {
            return globalize.translate(
                'ResumeAt',
                datetime.getDisplayRunningTime(position)
            );
        }
    }
    // A book has no hours and minutes to resume from.
    if (item.MediaType === 'Book') {
        return globalize.translate(isResumable ? 'BookContinue' : 'BookRead');
    }
    if (isResumable) {
        return globalize.translate(
            'ResumeAt',
            datetime.getDisplayRunningTime(positionOf(item))
        );
    }
    return globalize.translate('Play');
}

/** The actions the item offers to this user, in a fixed order. */
const DetailActionBar: FC<DetailActionBarProps> = ({
    item,
    user,
    actions,
    suppressPlayback,
    nextEpisode
}) => {
    // On a phone their names would fill three rows, whatever the theme.
    const isNarrow = useMediaQuery('(width <= 40rem)');
    const isTiles =
        usePresentation().page.itemDetails.controls === 'icons' || isNarrow;
    const gates = playbackGates(item);
    const canPlay = gates.canPlay && !suppressPlayback;
    const canShuffle = gates.canShuffle && !suppressPlayback;

    const moreCommandsRef = useRef<HTMLDivElement>(null);
    const [hasCommands, setHasCommands] = useState(false);

    const canManageContentPacks = useContentPackManagement();
    const updatePersonalLibrary = usePersonalLibraryUpdate();
    const [isContentPacksOpen, setContentPacksOpen] = useState(false);
    /** The control focus returns to when the assignment dialog closes. */
    const contentPacksButtonRef = useRef<HTMLElement | null>(null);

    /** The menu is offered only when it has commands. */
    useEffect(() => {
        let cancelled = false;
        void itemContextMenu
            .getCommands(contextMenuOptions(item, user))
            .then((commands: unknown[]) => {
                if (!cancelled) setHasCommands(commands.length > 0);
            })
            .catch(() => {
                if (!cancelled) setHasCommands(false);
            });
        return () => {
            cancelled = true;
        };
    }, [item, user]);

    const userData = (item.UserData ?? {}) as {
        Played?: boolean;
        IsFavorite?: boolean;
        IsInWatchlist?: boolean;
        IsResumeDismissed?: boolean;
    };

    const { mutateAsync: updateLibrary } = updatePersonalLibrary;
    const saveWatchlist = useCallback(
        (current: boolean) =>
            updateLibrary({
                itemId: item.Id!,
                patch: { IsInWatchlist: !current }
            }),
        [item.Id, updateLibrary]
    );
    const [inWatchlist, toggleWatchlist] = useOptimisticToggle(
        Boolean(userData.IsInWatchlist),
        saveWatchlist
    );

    const hasWatchlist =
        !!item.Id && (item.Type === 'Movie' || item.Type === 'Series');
    const canDownload =
        item.Type === 'Book' &&
        item.CanDownload === true &&
        appHost.supports(AppFeature.FileDownload);

    return (
        <TilesContext value={isTiles}>
            <div
                className='rf-item-details__actions'
                data-rf-tiles={isTiles || undefined}
                ref={moreCommandsRef}
            >
                {canPlay ? (
                    <ActionButton
                        name='btnPlay'
                        label={playLabel(item, gates.isResumable, nextEpisode)}
                        onClick={actions.play}
                    />
                ) : null}
                {canPlay && gates.isResumable ? (
                    <ActionButton
                        name='btnReplay'
                        label={globalize.translate(
                            item.MediaType === 'Book'
                                ? 'BookReadFromBeginning'
                                : 'PlayFromBeginning'
                        )}
                        shortLabel={globalize.translate('FromBeginning')}
                        onClick={actions.replay}
                    />
                ) : null}
                {canPlay && gates.canInstantMix ? (
                    <ActionButton
                        name='btnInstantMix'
                        label={globalize.translate('InstantMix')}
                        onClick={actions.instantMix}
                    />
                ) : null}
                {canShuffle ? (
                    <ActionButton
                        name='btnShuffle'
                        label={globalize.translate('Shuffle')}
                        onClick={actions.shuffle}
                    />
                ) : null}
                {canPlayTrailer(item) ? (
                    <ActionButton
                        name='btnPlayTrailer'
                        label={globalize.translate('ButtonTrailer')}
                        onClick={actions.playTrailer}
                    />
                ) : null}
                {canCancelTimer(item, user) ? (
                    <ActionButton
                        name='btnCancelTimer'
                        label={globalize.translate('StopRecording')}
                        onClick={actions.cancelTimer}
                    />
                ) : null}
                {canCancelSeriesTimer(item, user) ? (
                    <ActionButton
                        name='btnCancelSeriesTimer'
                        label={globalize.translate('CancelSeries')}
                        onClick={actions.cancelSeriesTimer}
                    />
                ) : null}
                {canDownload ? (
                    <ActionButton
                        name='btnDownload'
                        label={globalize.translate('Download')}
                        onClick={actions.downloadItem}
                    />
                ) : null}
                {canMarkPlayed(item) ? (
                    <span
                        className='rf-item-details__user-data'
                        data-detail-action='btnPlaystate'
                    >
                        <PlayedButton
                            isPlayed={userData.Played}
                            itemId={item.Id}
                            itemType={item.Type}
                            isTile={isTiles}
                        />
                    </span>
                ) : null}
                {canRate(item) ? (
                    <span
                        className='rf-item-details__user-data'
                        data-detail-action='btnUserRating'
                    >
                        <FavoriteButton
                            isFavorite={userData.IsFavorite}
                            itemId={item.Id}
                            isTile={isTiles}
                        />
                    </span>
                ) : null}
                {hasWatchlist && isTiles && (
                    <ActionTile
                        icon={<Icon name='bookmark' filled={inWatchlist} />}
                        label={globalize.translate('Watchlist')}
                        aria-pressed={inWatchlist}
                        data-detail-action='btnWatchlist'
                        onClick={toggleWatchlist}
                    />
                )}
                {hasWatchlist && !isTiles && (
                    <button
                        type='button'
                        data-rf-slot='button'
                        data-rf-button='second'
                        data-detail-action='btnWatchlist'
                        onClick={toggleWatchlist}
                    >
                        {globalize.translate(
                            inWatchlist
                                ? 'RemoveFromWatchlist'
                                : 'AddToWatchlist'
                        )}
                    </button>
                )}
                {item.Id && userData.IsResumeDismissed && (
                    <ActionButton
                        name='btnRestoreResume'
                        label={globalize.translate('RestoreContinueWatching')}
                        disabled={updatePersonalLibrary.isPending}
                        onClick={() =>
                            updatePersonalLibrary.mutate({
                                itemId: item.Id!,
                                patch: { IsResumeDismissed: false }
                            })
                        }
                    />
                )}
                {needsIdentification(item, user) ? (
                    <ActionButton
                        name='btnIdentify'
                        label={globalize.translate('Identify')}
                        onClick={actions.identify}
                    />
                ) : null}
                {canSplitVersions(item, user) ? (
                    <ActionButton
                        name='btnSplitVersions'
                        label={globalize.translate('ButtonSplit')}
                        onClick={actions.splitVersions}
                    />
                ) : null}
                {canManageContentPacks && item.Id ? (
                    <>
                        <ActionButton
                            name='btnContentPacks'
                            label={globalize.translate(
                                'HeaderContentPackAssign'
                            )}
                            onClick={(event) => {
                                contentPacksButtonRef.current =
                                    event.currentTarget;
                                setContentPacksOpen(true);
                            }}
                        />
                        <Suspense fallback={null}>
                            {isContentPacksOpen && (
                                <ContentPackAssignment
                                    open
                                    itemId={item.Id}
                                    itemType={item.Type}
                                    onClose={() => {
                                        setContentPacksOpen(false);
                                        contentPacksButtonRef.current?.focus();
                                    }}
                                />
                            )}
                        </Suspense>
                    </>
                ) : null}
                {hasCommands ? (
                    <ActionButton
                        name='btnMoreCommands'
                        label={globalize.translate('ButtonMore')}
                        onClick={() => {
                            if (moreCommandsRef.current) {
                                actions.showContextMenu(
                                    moreCommandsRef.current
                                );
                            }
                        }}
                    />
                ) : null}
            </div>
        </TilesContext>
    );
};

export default DetailActionBar;
