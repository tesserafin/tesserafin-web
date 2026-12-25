/**
 * What is playing, outside React: the engine tells it with events, the bar reads it whole.
 *
 * A film played here has its own page, so it is not told. Between two tracks the last one stays: the
 * bar would leave and come back.
 */
import { getImageUrl } from 'apps/legacy/features/playback/utils/image';
import { getItemTextLines } from 'apps/legacy/features/playback/utils/itemText';
import { PlayerEvent } from 'apps/legacy/features/playback/constants/playerEvent';
import { playbackManager } from 'components/playback/playbackmanager';
import type { ItemDto } from 'types/base/models/item-dto';
import type { PlayerState } from 'types/playbackStopInfo';
import type { PlayerPlugin } from 'types/plugin';
import Events, { type Event } from 'utils/events';

export type RepeatMode = 'RepeatNone' | 'RepeatAll' | 'RepeatOne';

export interface NowPlaying {
    item: ItemDto;
    title: string;
    subtitle?: string;
    image: string | null;
    isLocal: boolean;
    isPaused: boolean;
    isMuted: boolean;
    /** From 0 to 100. */
    volume: number;
    /** In ticks; a broadcast has no duration. */
    position: number;
    duration: number;
    /** What is loaded around the position, from 0 to 1. */
    loaded: { from: number; to: number };
    canSeek: boolean;
    repeat: RepeatMode;
    isShuffled: boolean;
    can: (command: string) => boolean;
}

type EngineState = Partial<PlayerState> & { IsFullscreen?: boolean };
type Player = PlayerPlugin & {
    isMuted: () => boolean;
    getVolume: () => number;
    paused: () => boolean;
};

const TICKS_PER_SECOND = 1e7;
const ARTWORK_HEIGHT = 200;

/** The engine tells the time several times a second; the bar shows seconds. */
const TIME_INTERVAL = 500;

let player: Player | null = null;
let current: NowPlaying | null = null;
let lastTime = 0;
const listeners = new Set<() => void>();

function publish(next: NowPlaying | null) {
    if (next === current) return;
    current = next;
    for (const listener of listeners) listener();
}

const patch = (change: Partial<NowPlaying>) =>
    publish(current && { ...current, ...change });

function loadedAround(position: number, duration: number) {
    const ranges: { start?: number; end?: number }[] =
        playbackManager.getBufferedRanges(player);
    const range = ranges.find(
        ({ start = 0, end = 0 }) => position >= start && position <= end
    );
    return range && duration
        ? {
              from: (range.start ?? 0) / duration,
              to: Math.min(1, (range.end ?? 0) / duration)
          }
        : { from: 0, to: 0 };
}

const modes = () => ({
    repeat: playbackManager.getRepeatMode(player) as RepeatMode,
    isShuffled: playbackManager.getQueueShuffleMode(player) === 'Shuffle'
});

function onState(_event: Event, state: EngineState) {
    const { NowPlayingItem: item, PlayState: play } = state;
    const isElsewhere =
        state.IsFullscreen === false ||
        (player?.isLocalPlayer && item?.MediaType === 'Video');
    if (!player || !item || isElsewhere) {
        publish(null);
        return;
    }

    const [title = '', subtitle] = getItemTextLines(item) ?? [];
    const position = play?.PositionTicks ?? 0;
    const duration = item.RunTimeTicks ?? 0;
    const commands: string[] =
        playbackManager.getPlayerInfo()?.supportedCommands ?? [];
    publish({
        item,
        title,
        subtitle,
        image: getImageUrl(item, { height: ARTWORK_HEIGHT }),
        isLocal: Boolean(player.isLocalPlayer),
        isPaused: Boolean(play?.IsPaused),
        isMuted: Boolean(play?.IsMuted),
        volume: play?.VolumeLevel ?? 0,
        position,
        duration,
        loaded: loadedAround(position, duration),
        canSeek: Boolean(play?.CanSeek) && duration > 0,
        ...modes(),
        can: (command) => commands.includes(command)
    });
}

function onStop(_event: Event, state: EngineState) {
    const goesOn = player?.isLocalPlayer
        ? state.NextMediaType === 'Audio'
        : Boolean(state.NextMediaType);
    if (!goesOn) publish(null);
}

function onTime() {
    const now = Date.now();
    if (!current || now - lastTime < TIME_INTERVAL) return;
    lastTime = now;
    const position = (playbackManager.currentTime(player) ?? 0) * 1e4;
    const duration = playbackManager.duration(player) ?? 0;
    patch({ position, duration, loaded: loadedAround(position, duration) });
}

const onPause = () => patch({ isPaused: player?.paused() });
const onModes = () => patch(modes());
const onVolume = () =>
    patch({ isMuted: player?.isMuted(), volume: player?.getVolume() });

const HANDLERS = [
    [PlayerEvent.PlaybackStart, onState],
    [PlayerEvent.StateChange, onState],
    [PlayerEvent.PlaybackStop, onStop],
    [PlayerEvent.TimeUpdate, onTime],
    [PlayerEvent.Pause, onPause],
    [PlayerEvent.Unpause, onPause],
    [PlayerEvent.RepeatModeChange, onModes],
    [PlayerEvent.ShuffleModeChange, onModes],
    [PlayerEvent.VolumeChange, onVolume]
] as const;

function follow() {
    const next = playbackManager.getCurrentPlayer() as Player | null;
    if (next === player) return;
    if (player)
        for (const [name, handler] of HANDLERS)
            Events.off(player, name, handler);
    player = next;
    publish(null);
    if (player)
        for (const [name, handler] of HANDLERS)
            Events.on(player, name, handler);
}

Events.on(playbackManager, 'playerchange', follow);
follow();

export const getNowPlaying = () => current;

export function subscribeNowPlaying(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

const NEXT_REPEAT: Record<RepeatMode, RepeatMode> = {
    RepeatNone: 'RepeatAll',
    RepeatAll: 'RepeatOne',
    RepeatOne: 'RepeatNone'
};

/** Further than this, « previous » starts the track again. */
const RESTART_AFTER = 5 * TICKS_PER_SECOND;

export const controls = {
    playPause: () => playbackManager.playPause(player),
    stop: () => playbackManager.stop(player),
    next: () => playbackManager.nextTrack(player),
    previous() {
        const isStarted =
            (current?.position ?? 0) >= RESTART_AFTER ||
            playbackManager.getCurrentPlaylistIndex(player) <= 0;
        if (isStarted && playbackManager.isPlayingAudio(player))
            controls.seek(0);
        else playbackManager.previousTrack(player);
    },
    /** To a second of the track. It is shown there at once: the engine answers later. */
    seek(second: number) {
        if (!current?.duration) return;
        const position = second * TICKS_PER_SECOND;
        playbackManager.seekPercent(
            (position / current.duration) * 100,
            player
        );
        patch({ position });
    },
    toggleMute: () => playbackManager.toggleMute(undefined, player),
    setVolume(volume: number) {
        playbackManager.setVolume(volume, player);
        patch({ volume });
    },
    toggleAirPlay: () => playbackManager.toggleAirPlay(player),
    toggleShuffle: () => playbackManager.toggleQueueShuffleMode(player),
    cycleRepeat: () =>
        playbackManager.setRepeatMode(
            NEXT_REPEAT[current?.repeat ?? 'RepeatNone'],
            player
        )
};
