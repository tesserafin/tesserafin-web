import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import Events from 'utils/events';

const player = {
    isLocalPlayer: true,
    paused: vi.fn(() => true),
    isMuted: vi.fn(() => false),
    getVolume: vi.fn(() => 40)
};

const manager = vi.hoisted(() => ({
    getCurrentPlayer: vi.fn(),
    getPlayerInfo: () => ({ supportedCommands: ['SetVolume', 'ToggleMute'] }),
    getBufferedRanges: () => [{ start: 0, end: 5e8 }],
    getRepeatMode: () => 'RepeatNone',
    getQueueShuffleMode: () => 'Sorted',
    getCurrentPlaylistIndex: vi.fn(() => 2),
    isPlayingAudio: () => true,
    currentTime: vi.fn(() => 2000),
    duration: () => 1e9,
    seekPercent: vi.fn(),
    previousTrack: vi.fn(),
    playPause: vi.fn()
}));

vi.mock('components/playback/playbackmanager', () => ({
    playbackManager: manager
}));
vi.mock('apps/legacy/features/playback/utils/image', () => ({
    getImageUrl: () => 'cover.jpg'
}));
vi.mock('components/apphost', () => ({ appHost: { supports: () => false } }));
vi.mock('components/itemContextMenu', () => ({ default: { show: vi.fn() } }));
vi.mock('components/router/appRouter', () => ({ PUBLIC_PATHS: ['/login'] }));
vi.mock('elements/emby-ratingbutton/FavoriteButton', () => ({
    default: () => null
}));
vi.mock('hooks/useApi', () => ({ useApi: () => ({}) }));
vi.mock('hooks/useItem', () => ({
    useItem: () => ({}),
    getItemQuery: () => ({})
}));
vi.mock('lib/globalize', () => ({
    default: {
        translate: (key: string) => key,
        getCurrentDateTimeLocale: () => 'en-US'
    }
}));

import NowPlayingBar from './NowPlayingBar';

(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const TRACK = {
    Id: 'track-1',
    Name: 'Opening',
    Artists: ['Kaigai'],
    Type: 'Audio',
    MediaType: 'Audio',
    RunTimeTicks: 1e9
};

const play = (item: object = TRACK, position = 1e8) =>
    act(() =>
        Events.trigger(player, 'playbackstart', [
            {
                NowPlayingItem: item,
                PlayState: { CanSeek: true, PositionTicks: position }
            }
        ])
    );

let root: Root;

const show = (path = '/home') => {
    const container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    act(() =>
        root.render(
            <MemoryRouter initialEntries={[path]}>
                <NowPlayingBar />
            </MemoryRouter>
        )
    );
};

afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
});

const labelled = <E extends HTMLElement>(label: string) =>
    document.querySelector<E>(`[aria-label="${label}"]`)!;
const press = (label: string) => act(() => labelled(label).click());
const bar = () => document.querySelector('.rf-now-playing');
const isShown = () => bar()?.hasAttribute('data-rf-away') === false;

beforeEach(() => {
    vi.clearAllMocks();
    act(() => {
        manager.getCurrentPlayer.mockReturnValue(null);
        Events.trigger(manager, 'playerchange');
        manager.getCurrentPlayer.mockReturnValue(player);
        Events.trigger(manager, 'playerchange');
    });
});

it('is not there before anything plays, and says what does', () => {
    show();
    expect(bar()).toBeNull();
    play();
    expect(isShown()).toBe(true);
    expect(document.querySelector('a')?.textContent).toBe('OpeningKaigai');
});

it('stays between two tracks, and keeps the last one while it leaves', () => {
    show();
    play();
    act(() =>
        Events.trigger(player, 'playbackstop', [{ NextMediaType: 'Audio' }])
    );
    expect(isShown()).toBe(true);
    act(() => Events.trigger(player, 'playbackstop', [{}]));
    expect(isShown()).toBe(false);
    expect(bar()?.textContent).toContain('Opening');
});

it('leaves a film to its own page', () => {
    show();
    play({ ...TRACK, MediaType: 'Video' });
    expect(bar()).toBeNull();
});

it.each(['/video', '/queue', '/login'])('is away on %s', (path) => {
    show(path);
    play();
    expect(isShown()).toBe(false);
});

it('moves the track once the slider is let go', () => {
    show();
    play();
    const slider = labelled<HTMLInputElement>('LabelPlaybackPosition');
    act(() => {
        // Past React's own setter, as the browser does.
        Object.getOwnPropertyDescriptor(
            HTMLInputElement.prototype,
            'value'
        )!.set!.call(slider, '50');
        slider.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(manager.seekPercent).not.toHaveBeenCalled();
    act(() => slider.dispatchEvent(new Event('change', { bubbles: true })));
    expect(manager.seekPercent).toHaveBeenCalledExactlyOnceWith(50, player);
    expect(slider.value).toBe('50');
});

it('starts the track again, or goes to the one before near its beginning', () => {
    show();
    play(TRACK, 6e7);
    press('ButtonPreviousTrack');
    expect(manager.seekPercent).toHaveBeenCalledWith(0, player);
    expect(manager.previousTrack).not.toHaveBeenCalled();
    // It is at its beginning now.
    press('ButtonPreviousTrack');
    expect(manager.previousTrack).toHaveBeenCalledOnce();
});
