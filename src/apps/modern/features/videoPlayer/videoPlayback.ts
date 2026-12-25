/**
 * The film on screen, outside React: the engine tells it with events, the player reads it whole.
 *
 * It lives as long as the page of the player: `openVideo` binds it, and leaving the page stops the
 * film.
 */
import { PlayerEvent } from 'apps/legacy/features/playback/constants/playerEvent';
import {
    setBackdropTransparency,
    TRANSPARENCY_LEVEL
} from 'components/backdrop/backdrop';
import { playbackManager } from 'components/playback/playbackmanager';
import { appRouter } from 'components/router/appRouter';
import shell from 'scripts/shell';
import type { ItemDto } from 'types/base/models/item-dto';
import type { BufferedRange, PlayerState } from 'types/playbackStopInfo';
import type { PlayerPlugin } from 'types/plugin';
import Events, { type Event } from 'utils/events';

export type Player = PlayerPlugin & {
    isMuted: () => boolean;
    getVolume: () => number;
    paused: () => boolean;
    setPlaybackRate: (rate: string) => void;
    /** The browser would not play it otherwise: out of fullscreen, there is no film. */
    forcedFullscreen?: boolean;
    isFetching?: boolean;
    playback?: object | null;
    streamInfo?: { mediaSource?: { Id?: string } };
};

export interface VideoPlayback {
    player: Player;
    item: ItemDto;
    mediaSourceId: string | undefined;
    isPaused: boolean;
    isMuted: boolean;
    /** From 0 to 100. */
    volume: number;
    /** In ticks, as everything the engine measures. */
    position: number;
    /** 0 for a broadcast without an end. */
    duration: number;
    rate: number;
    buffered: BufferedRange[];
    /** When it began, in ticks of the clock. */
    startedAt: number;
    canSeek: boolean;
    isFullscreen: boolean;
    /** The engine fetches the whole file: it takes its time. */
    isFetching: boolean;
    /** Something comes before or after it. */
    isInQueue: boolean;
    can: (command: string) => boolean;
}

type EngineState = Partial<PlayerState>;

/** The engine tells the time several times a second; the controls show seconds. */
const TIME_INTERVAL = 500;

/** The page may be there before the engine has said who plays. */
const WAIT_FOR_PLAYER = 3000;

let player: Player | null = null;
let current: VideoPlayback | null = null;
let lastTime = 0;
let waiting: ReturnType<typeof setTimeout> | undefined;
/** The film ended by itself: there is nothing left to stop. */
let isOver = false;
const listeners = new Set<() => void>();

function publish(next: VideoPlayback | null) {
    if (next === current) return;
    current = next;
    for (const listener of listeners) listener();
}

const patch = (change: Partial<VideoPlayback>) =>
    publish(current && { ...current, ...change });

const back = () => {
    appRouter.back().catch((error: unknown) => {
        console.error('[videoPlayer] could not go back', error);
    });
};

function onFullscreen() {
    const isFullscreen = playbackManager.isFullscreen(player);
    if (player?.forcedFullscreen && !isFullscreen) back();
    else patch({ isFullscreen });
}

function readQueue() {
    playbackManager
        .getPlaylist()
        .then((queue?: unknown[]) =>
            patch({ isInQueue: (queue?.length ?? 0) > 1 })
        )
        .catch((error: unknown) => {
            console.error('[videoPlayer] could not read the queue', error);
        });
}

function onState(_event: Event | null, state: EngineState) {
    const item = state.NowPlayingItem;
    if (!player || !item) return;
    clearTimeout(waiting);
    isOver = false;

    const play = state.PlayState;
    const commands: string[] = playbackManager.getSupportedCommands(player);
    publish({
        player,
        item,
        mediaSourceId: player.streamInfo?.mediaSource?.Id,
        isPaused: Boolean(play?.IsPaused),
        isMuted: Boolean(play?.IsMuted),
        volume: play?.VolumeLevel ?? 0,
        position: play?.PositionTicks ?? 0,
        duration:
            state.MediaSource?.RunTimeTicks === null
                ? 0
                : (item.RunTimeTicks ?? 0),
        rate: play?.PlaybackRate ?? 1,
        buffered: play?.BufferedRanges ?? [],
        startedAt: play?.PlaybackStartTimeTicks ?? 0,
        canSeek: Boolean(play?.CanSeek),
        isFullscreen: false,
        isFetching: Boolean(player.isFetching),
        isInQueue: current?.isInQueue ?? false,
        can: (command) => commands.includes(command)
    });
    readQueue();

    // The speed chosen for this session goes on with the next film.
    const rate = sessionStorage.getItem('playbackRateSpeed');
    if (rate !== null) player.setPlaybackRate(rate);

    onFullscreen();
}

const readState = () => onState(null, playbackManager.getPlayerState(player));

function onStop(_event: Event, state: EngineState) {
    if (state.NextMediaType === 'Video') return;
    isOver = true;
    back();
}

function onTime() {
    const now = Date.now();
    if (!current || now - lastTime < TIME_INTERVAL) return;
    lastTime = now;
    patch({
        position: (playbackManager.currentTime(player) ?? 0) * 1e4,
        duration: playbackManager.duration(player) ?? 0,
        rate: playbackManager.getPlaybackRate(player) ?? 1,
        buffered: playbackManager.getBufferedRanges(player),
        startedAt: playbackManager.playbackStartTime(player) ?? 0
    });
}

const onPause = () => patch({ isPaused: player?.paused() });
const onVolume = () =>
    patch({ isMuted: player?.isMuted(), volume: player?.getVolume() });

const HANDLERS: [string, (event: Event, state: EngineState) => void][] = [
    [PlayerEvent.PlaybackStart, onState],
    [PlayerEvent.PlaybackStop, onStop],
    [PlayerEvent.MediaStreamsChange, readState],
    [PlayerEvent.TimeUpdate, onTime],
    [PlayerEvent.Pause, onPause],
    [PlayerEvent.Unpause, onPause],
    [PlayerEvent.VolumeChange, onVolume],
    [PlayerEvent.FullscreenChange, onFullscreen],
    ['beginFetch', () => patch({ isFetching: true })],
    ['endFetch', () => patch({ isFetching: false })]
];

function bind(next: Player | null) {
    if (next === player) return;
    if (player)
        for (const [name, handler] of HANDLERS)
            Events.off(player, name, handler);
    player = next;
    if (!player) return;
    for (const [name, handler] of HANDLERS) Events.on(player, name, handler);
    readState();
}

const follow = () => bind(playbackManager.getCurrentPlayer() ?? null);

function goHome() {
    setBackdropTransparency(TRANSPARENCY_LEVEL.None);
    void appRouter.goHome();
}

/** The page is there. Returns what to do when it is left. */
export function openVideo() {
    isOver = false;
    shell.enableFullscreen();
    setBackdropTransparency(TRANSPARENCY_LEVEL.Full);
    waiting = setTimeout(goHome, WAIT_FOR_PLAYER);
    Events.on(playbackManager, 'playerchange', follow);
    follow();

    return () => {
        clearTimeout(waiting);
        Events.off(playbackManager, 'playerchange', follow);
        const left = player;
        bind(null);
        publish(null);
        // Between two streams the engine says that nothing plays, and would begin again behind the
        // next page.
        if (!isOver && (playbackManager.isPlayingVideo() || left?.playback)) {
            shell.disableFullscreen();
            playbackManager.stop(left);
        }
    };
}

export const getVideo = () => current;

export function subscribeVideo(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

/** The place is shown there at once: the engine answers later. */
export function seek(position: number) {
    playbackManager.seek(Math.max(0, Math.round(position)), player);
    patch({ position });
}

export function setVolume(volume: number) {
    playbackManager.setVolume(volume, player);
    patch({ volume });
}

export const controls = {
    playPause: () => playbackManager.playPause(player),
    rewind: () => playbackManager.rewind(player),
    fastForward: () => playbackManager.fastForward(player),
    previousTrack: () => playbackManager.previousTrack(player),
    nextTrack: () => playbackManager.nextTrack(player),
    previousChapter: () => playbackManager.previousChapter(player),
    nextChapter: () => playbackManager.nextChapter(player),
    toggleMute: () => playbackManager.toggleMute(undefined, player),
    volumeUp: () => playbackManager.volumeUp(player),
    volumeDown: () => playbackManager.volumeDown(player),
    toggleFullscreen: () => playbackManager.toggleFullscreen(player),
    togglePictureInPicture: () =>
        playbackManager.togglePictureInPicture(player),
    toggleAirPlay: () => playbackManager.toggleAirPlay(player),
    seekPercent: (percent: number) =>
        playbackManager.seekPercent(percent, player),
    seekFrames: (frames: number) => playbackManager.seekFrames(frames, player),
    slower: () => playbackManager.decreasePlaybackRate(player),
    faster: () => playbackManager.increasePlaybackRate(player)
};
