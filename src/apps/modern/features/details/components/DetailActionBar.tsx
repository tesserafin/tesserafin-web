import PlayArrow from '@mui/icons-material/PlayArrow';
import React, {
    Suspense,
    lazy,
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

/** Loaded when it is first opened: it brings the generated `ContentPacksApi`, 61 KB. */
const ContentPackAssignment = lazy(
    () =>
        import(
            'apps/modern/features/contentPacks/components/ContentPackAssignment'
        )
);

interface ActionButtonProps {
    name: DetailActionName;
    label: string;
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
}

/** One action. `data-detail-action` tells the tests which one it is. */
const ActionButton: FC<ActionButtonProps> = ({ name, label, onClick }) => (
    <button
        type='button'
        data-rf-slot='button'
        data-rf-button={name === 'btnPlay' ? 'main' : 'second'}
        data-detail-action={name}
        title={label}
        aria-label={label}
        onClick={onClick}
    >
        {name === 'btnPlay' && (
            <span data-rf-slot='button-icon'>
                <PlayArrow />
            </span>
        )}
        {label}
    </button>
);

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

    const canDownload =
        item.Type === 'Book' &&
        item.CanDownload === true &&
        appHost.supports(AppFeature.FileDownload);

    return (
        <div className='rf-item-details__actions' ref={moreCommandsRef}>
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
                    label={globalize.translate('PlayFromBeginning')}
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
                    />
                </span>
            ) : null}
            {item.Id && (item.Type === 'Movie' || item.Type === 'Series') && (
                <button
                    type='button'
                    data-rf-slot='button'
                    data-rf-button='second'
                    data-detail-action='btnWatchlist'
                    onClick={toggleWatchlist}
                >
                    {globalize.translate(
                        inWatchlist ? 'RemoveFromWatchlist' : 'AddToWatchlist'
                    )}
                </button>
            )}
            {item.Id && userData.IsResumeDismissed && (
                <button
                    type='button'
                    data-rf-slot='button'
                    data-rf-button='second'
                    data-detail-action='btnRestoreResume'
                    disabled={updatePersonalLibrary.isPending}
                    onClick={() =>
                        updatePersonalLibrary.mutate({
                            itemId: item.Id!,
                            patch: { IsResumeDismissed: false }
                        })
                    }
                >
                    {globalize.translate('RestoreContinueWatching')}
                </button>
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
                        label={globalize.translate('HeaderContentPackAssign')}
                        onClick={(event) => {
                            contentPacksButtonRef.current = event.currentTarget;
                            setContentPacksOpen(true);
                        }}
                    />
                    <Suspense fallback={null}>
                        {isContentPacksOpen && (
                            <ContentPackAssignment
                                open
                                itemId={item.Id}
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
                            actions.showContextMenu(moreCommandsRef.current);
                        }
                    }}
                />
            ) : null}
        </div>
    );
};

export default DetailActionBar;
