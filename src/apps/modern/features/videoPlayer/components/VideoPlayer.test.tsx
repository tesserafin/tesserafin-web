import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import Events from 'utils/events';

const HOUR = 36e9;

const player = {
    isLocalPlayer: true,
    playback: {},
    streamInfo: { mediaSource: { Id: 'source' } },
    paused: vi.fn(() => true),
    isMuted: () => false,
    getVolume: () => 40
};

const film = {
    Id: 'film',
    Name: 'Pillars',
    Type: 'Movie',
    ProductionYear: 2022,
    RunTimeTicks: HOUR,
    Chapters: []
};

const manager = vi.hoisted(() => ({
    getCurrentPlayer: vi.fn(),
    getPlayerState: vi.fn(),
    getSupportedCommands: () => ['Mute', 'SetVolume', 'ToggleFullscreen'],
    getPlaylist: () => Promise.resolve([{}]),
    isFullscreen: vi.fn(() => false),
    isPlayingVideo: vi.fn(() => true),
    nextItem: vi.fn(),
    getNextItem: vi.fn(),
    isNextOffered: vi.fn(() => false),
    currentTime: () => 0,
    duration: () => 0,
    playPause: vi.fn(),
    rewind: vi.fn(),
    fastForward: vi.fn(),
    seek: vi.fn(),
    seekPercent: vi.fn(),
    nextTrack: vi.fn(),
    stop: vi.fn()
}));
const router = vi.hoisted(() => ({
    back: vi.fn(() => Promise.resolve()),
    goHome: vi.fn()
}));

vi.mock('components/playback/playbackmanager', () => ({
    playbackManager: manager
}));
vi.mock('components/router/appRouter', () => ({ appRouter: router }));
const segment = vi.hoisted(() => ({
    offered: null as object | null
}));
vi.mock('components/playback/skipsegment', () => ({
    getOfferedSegment: () => segment.offered,
    subscribeOfferedSegment: () => () => undefined
}));
vi.mock('components/backdrop/backdrop', () => ({
    setBackdropTransparency: vi.fn(),
    TRANSPARENCY_LEVEL: { Full: 'full', None: 'none' }
}));
vi.mock('components/Page', () => ({
    default: ({
        title,
        children
    }: React.PropsWithChildren<{ title?: string }>) => (
        <main data-title={title}>{children}</main>
    )
}));
vi.mock('components/apphost', () => ({ appHost: { supports: () => false } }));
vi.mock('components/focusManager', () => ({
    default: { focus: vi.fn(), isCurrentlyFocusable: () => false }
}));
vi.mock('components/itemHelper', () => ({
    default: {
        canRate: () => false,
        getDisplayName: (item: { Name: string }) => item.Name
    }
}));
vi.mock('components/layoutManager', () => ({ default: {} }));
vi.mock('components/mediainfo/mediainfo', () => ({
    default: { getEndsAtFromPosition: () => 'Ends at 22:00' }
}));
vi.mock('components/recordingcreator/recordinghelper', () => ({ default: {} }));
vi.mock('scripts/inputManager', () => ({
    default: { on: vi.fn(), off: vi.fn() }
}));
vi.mock('scripts/mouseManager', () => ({ default: { hideCursor: vi.fn() } }));
vi.mock('scripts/keyboardNavigation', () => ({
    getKeyName: (event: KeyboardEvent) => event.code,
    isNavigationKey: () => false
}));
vi.mock('scripts/settings/userSettings', () => ({
    enableVideoRemainingTime: () => false,
    enableNextVideoInfoOverlay: () => true,
    skipBackLength: () => 10_000,
    skipForwardLength: () => 30_000
}));
vi.mock('apps/modern/components/AppToolbar/RemotePlayButton', () => ({
    default: () => null
}));
vi.mock('apps/modern/features/playerTracks/TrackMenus', () => ({
    default: () => null
}));
vi.mock('apps/modern/features/playerTracks/playerTracks', () => ({
    setTrackMenuHost: vi.fn()
}));
vi.mock('apps/modern/features/playerPanels/PlayerPanels', () => ({
    default: () => null
}));
vi.mock('apps/modern/features/playerPanels/playerStats', () => ({
    toggleStats: vi.fn()
}));
vi.mock('apps/modern/features/playerPanels/subtitleOffset', () => ({
    nudgeSubtitleOffset: vi.fn()
}));
vi.mock('apps/legacy/features/playback/utils/image', () => ({
    getImageUrl: () => null
}));
vi.mock('elements/emby-ratingbutton/FavoriteButton', () => ({
    default: () => null
}));
vi.mock('hooks/useApi', () => ({ useApi: () => ({}) }));
vi.mock('lib/serverConnections', () => ({ ServerConnections: {} }));
vi.mock('lib/playbackCredentials/broker', () => ({ brokerFor: vi.fn() }));
vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string) => key,
        getCurrentDateTimeLocale: () => 'en-US'
    }
}));

import focusManager from 'components/focusManager';

import { VideoPlayer } from './VideoPlayer';

(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const stateOf = (item: object, position = 0) => ({
    NowPlayingItem: item,
    PlayState: { CanSeek: true, PositionTicks: position }
});

let root: Root;
let container: HTMLElement;

const show = async () => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () =>
        root.render(
            <QueryClientProvider client={new QueryClient()}>
                <VideoPlayer />
            </QueryClientProvider>
        )
    );
};

const key = (code: string, options: KeyboardEventInit = {}) =>
    act(() => {
        document.body.dispatchEvent(
            new KeyboardEvent('keydown', { code, bubbles: true, ...options })
        );
    });

const isAway = () =>
    container.querySelector('.rf-player')!.hasAttribute('data-rf-away');

beforeEach(() => {
    vi.useFakeTimers();
    manager.getCurrentPlayer.mockReturnValue(player);
    manager.getPlayerState.mockReturnValue(stateOf(film));
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
    vi.clearAllMocks();
});

it('says what plays, and stops it when one leaves', async () => {
    await show();
    expect(container.querySelector('h1')?.textContent).toBe('Pillars (2022)');
    expect(container.querySelector('main')?.dataset.title).toBe(
        'Pillars (2022)'
    );

    act(() => root.unmount());
    expect(manager.stop).toHaveBeenCalledExactlyOnceWith(player);
});

it('goes back when the film ends, with nothing left to stop', async () => {
    await show();
    act(() => Events.trigger(player, 'playbackstop', [{}]));
    expect(router.back).toHaveBeenCalledOnce();

    act(() => root.unmount());
    expect(manager.stop).not.toHaveBeenCalled();
});

it('stays for the film that follows', async () => {
    await show();
    act(() =>
        Events.trigger(player, 'playbackstop', [{ NextMediaType: 'Video' }])
    );
    expect(router.back).not.toHaveBeenCalled();
});

it('goes home when nothing plays, and not before the engine had time to say', async () => {
    manager.getCurrentPlayer.mockReturnValue(null);
    await show();
    act(() => vi.advanceTimersByTime(2000));
    expect(router.goHome).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(2000));
    expect(router.goHome).toHaveBeenCalledOnce();
});

it('leaves the film alone after three seconds, and comes back with a key', async () => {
    await show();
    expect(isAway()).toBe(false);
    act(() => vi.advanceTimersByTime(3100));
    expect(isAway()).toBe(true);
    expect(
        container
            .querySelector('[data-rf-slot="player-controls"]')
            ?.hasAttribute('inert')
    ).toBe(true);

    key('KeyK');
    expect(manager.playPause).toHaveBeenCalledOnce();
    expect(isAway()).toBe(false);
});

it('brings Tab back to the control one was at, and never out of the page', async () => {
    await show();
    const controls = [
        ...container.querySelectorAll<HTMLElement>(
            '[data-rf-slot="player-controls"] button'
        )
    ];
    const last = controls.at(-1)!;
    act(() => last.focus());
    act(() => vi.advanceTimersByTime(3100));
    expect(isAway()).toBe(true);
    expect(document.activeElement).toBe(document.body);

    const tab = () => {
        const event = new KeyboardEvent('keydown', {
            code: 'Tab',
            bubbles: true,
            cancelable: true
        });
        act(() => {
            document.body.dispatchEvent(event);
        });
        return event.defaultPrevented;
    };
    expect(tab()).toBe(true);
    expect(isAway()).toBe(false);
    expect(focusManager.focus).toHaveBeenLastCalledWith(last);
    // From there it goes on as in any page.
    expect(tab()).toBe(false);
});

it('answers the keys of a player, and leaves the shortcuts of the browser', async () => {
    await show();
    key('KeyJ');
    key('KeyL');
    key('Digit4');
    key('KeyN', { shiftKey: true });
    expect(manager.rewind).toHaveBeenCalledOnce();
    expect(manager.fastForward).toHaveBeenCalledOnce();
    expect(manager.seekPercent).toHaveBeenCalledWith(40, player);
    expect(manager.nextTrack).toHaveBeenCalledOnce();

    key('KeyL', { ctrlKey: true });
    expect(manager.fastForward).toHaveBeenCalledOnce();
});

it('goes where several presses of an arrow lead, once', async () => {
    await show();
    const slider = container.querySelector<HTMLInputElement>(
        '[data-rf-slot="slider"]'
    )!;
    const right = () =>
        act(() => {
            slider.dispatchEvent(
                new KeyboardEvent('keydown', {
                    code: 'ArrowRight',
                    bubbles: true,
                    cancelable: true
                })
            );
        });
    right();
    right();
    expect(manager.seek).not.toHaveBeenCalled();
    expect(manager.fastForward).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1000));
    expect(manager.seek).toHaveBeenCalledExactlyOnceWith(6e8, player);
});

it('says what follows near the end of an episode, until refused', async () => {
    manager.nextItem.mockResolvedValue({ Name: 'Leak Check', Type: 'Episode' });
    manager.getPlayerState.mockReturnValue(
        stateOf({ ...film, Type: 'Episode' }, HOUR - 25e7)
    );
    await show();
    const card = () => container.querySelector('[data-rf-slot="player-next"]');
    expect(card()?.textContent).toContain('Leak Check');

    const [start, refuse] = card()!.querySelectorAll('button');
    expect(start.textContent).toBe('HeaderStartNow');
    act(() => refuse.click());
    expect(card()).toBeNull();
});

it('offers to skip the introduction, and leaves the credits to what follows', async () => {
    const skip = () => container.querySelector('[data-rf-slot="player-skip"]');
    segment.offered = { Id: 'intro', Type: 'Intro', EndTicks: 9e8 };
    await show();
    act(() => skip()!.querySelector('button')!.click());
    expect(manager.seek).toHaveBeenCalledExactlyOnceWith(9e8, player);
    act(() => vi.advanceTimersByTime(9000));
    expect(skip()?.hasAttribute('inert')).toBe(true);
    act(() => root.unmount());

    // Three black seconds are nothing, a scene of half a minute is something.
    manager.getNextItem.mockReturnValue({});
    segment.offered = { Id: 'outro', Type: 'Outro', EndTicks: HOUR - 3e7 };
    await show();
    expect(skip()).toBeNull();
    act(() => root.unmount());

    segment.offered = { Id: 'outro', Type: 'Outro', EndTicks: HOUR - 3e8 };
    await show();
    expect(skip()).not.toBeNull();
    segment.offered = null;
});

it('says how loud it has become, for a moment', async () => {
    await show();
    const level = () =>
        container.querySelector('[data-rf-slot="player-level"] [role]');
    act(() => Events.trigger(player, 'volumechange'));
    expect(level()).toBeNull();

    player.getVolume = () => 60;
    act(() => Events.trigger(player, 'volumechange'));
    expect(level()?.getAttribute('aria-valuenow')).toBe('60');
    act(() => vi.advanceTimersByTime(1600));
    expect(level()).toBeNull();
});
