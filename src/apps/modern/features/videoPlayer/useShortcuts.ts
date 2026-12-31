import { type RefObject, useEffect, useEffectEvent } from 'react';

import layoutManager from 'components/layoutManager';
import { toggleStats } from 'apps/modern/features/playerPanels/playerStats';
import { nudgeSubtitleOffset } from 'apps/modern/features/playerPanels/subtitleOffset';
import inputManager from 'scripts/inputManager';
import { getKeyName, isNavigationKey } from 'scripts/keyboardNavigation';

import { controls } from './videoPlayback';
import type { ShownControls } from './useShownControls';

interface Parts {
    main: RefObject<HTMLElement | null>;
    line: RefObject<HTMLElement | null>;
    record: RefObject<HTMLElement | null>;
}

const KEYS: Record<string, () => void> = {
    ArrowUp: controls.volumeUp,
    ArrowDown: controls.volumeDown,
    Comma: () => controls.seekFrames(-1),
    Period: () => controls.seekFrames(1),
    KeyF: controls.toggleFullscreen,
    KeyM: controls.toggleMute,
    Home: () => controls.seekPercent(0),
    End: () => controls.seekPercent(100),
    PageUp: controls.nextChapter,
    PageDown: controls.previousChapter,
    KeyG: () => nudgeSubtitleOffset(-1),
    KeyH: () => nudgeSubtitleOffset(1)
};

const SHIFT_KEYS: Record<string, () => void> = {
    Comma: controls.slower,
    Period: controls.faster,
    KeyP: controls.previousTrack,
    KeyN: controls.nextTrack
};

/** These also show the controls. */
const SHOWING_KEYS: Record<string, () => void> = {
    KeyK: controls.playPause,
    KeyJ: controls.rewind,
    ArrowLeft: controls.rewind,
    KeyL: controls.fastForward,
    ArrowRight: controls.fastForward
};

const SHOWING_COMMANDS = new Set([
    'up',
    'down',
    'select',
    'menu',
    'info',
    'play',
    'playpause',
    'pause',
    'fastforward',
    'rewind',
    'next',
    'previous'
]);

const isButton = (target: EventTarget | null) =>
    target instanceof HTMLButtonElement;

/** The keys of a keyboard, the commands of a remote, the wheel of a mouse. */
export function useShortcuts(
    { isShown, show, hide, isBusy, lastFocused }: ShownControls,
    { main, line, record }: Parts
) {
    /** On a TV with the controls away, the arrows look for a place in the film, and Enter pauses it. */
    const onHiddenTvKey = (event: KeyboardEvent, key: string) => {
        if (key === 'Enter' && !isButton(event.target)) {
            controls.playPause();
            show(main.current);
            return true;
        }
        if ((key === 'ArrowLeft' || key === 'ArrowRight') && !event.shiftKey) {
            show(line.current);
            line.current?.dispatchEvent(new KeyboardEvent(event.type, event));
            return true;
        }
        return false;
    };

    const onPlayerKey = (event: KeyboardEvent, key: string) => {
        const digit = /^(?:Digit|Numpad)(\d)$/.exec(key)?.[1];
        const action = (event.shiftKey ? SHIFT_KEYS : KEYS)[key];
        const showing = event.shiftKey ? undefined : SHOWING_KEYS[key];
        if (digit) controls.seekPercent(Number(digit) * 10);
        else if (action) action();
        else if (showing) {
            showing();
            show();
        } else return false;
        return true;
    };

    const onKey = useEffectEvent((event: KeyboardEvent) => {
        if (event.ctrlKey || event.altKey || event.metaKey || isBusy()) return;
        const key = getKeyName(event);
        const { tv } = layoutManager;

        if (event.code === 'Space' || event.key === ' ') {
            if (tv && isButton(event.target)) {
                show();
                return;
            }
            controls.playPause();
            show(main.current);
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (tv && !isShown && onHiddenTvKey(event, key)) {
            event.preventDefault();
            return;
        }
        if (tv && isNavigationKey(key)) {
            if (!event.shiftKey) show();
            return;
        }
        if (key === 'Enter') {
            show();
            return;
        }
        if (key === 'Tab' && !isShown) {
            // Without them there is nothing to go to, and the focus would leave the page. Back where one was.
            const { current } = lastFocused;
            show(current?.isConnected ? current : main.current);
            event.preventDefault();
            return;
        }
        if (key === 'Escape' || key === 'Back') {
            if (!isShown) return;
            hide();
            event.stopPropagation();
            return;
        }
        if (onPlayerKey(event, key)) event.preventDefault();
    });

    // Firefox presses a focused button when the space bar comes up, whatever became of the key.
    const onKeyUp = useEffectEvent((event: KeyboardEvent) => {
        if (event.key === ' ' && !layoutManager.tv && !isBusy())
            event.preventDefault();
    });

    const onCommand = useEffectEvent((event: CustomEvent) => {
        if (isBusy()) return;
        const { command } = event.detail as { command: string };
        switch (command) {
            case 'left':
            case 'right':
                if (isShown) show();
                else {
                    event.preventDefault();
                    if (command === 'left') controls.rewind();
                    else controls.fastForward();
                }
                break;
            case 'pageup':
                controls.nextChapter();
                break;
            case 'pagedown':
                controls.previousChapter();
                break;
            case 'record':
                show();
                record.current?.click();
                break;
            case 'togglestats':
                toggleStats();
                break;
            case 'back':
                if (!isShown) return;
                hide();
                event.preventDefault();
                break;
            default:
                if (SHOWING_COMMANDS.has(command)) show();
        }
    });

    const onWheel = useEffectEvent(({ deltaY }: WheelEvent) => {
        if (isBusy()) return;
        if (deltaY < 0) controls.volumeUp();
        else if (deltaY > 0) controls.volumeDown();
    });

    useEffect(() => {
        const keyDown = (event: KeyboardEvent) => onKey(event);
        const keyUp = (event: KeyboardEvent) => onKeyUp(event);
        const command = (event: Event) => onCommand(event as CustomEvent);
        const wheel = (event: WheelEvent) => onWheel(event);
        document.addEventListener('keydown', keyDown);
        document.addEventListener('keyup', keyUp);
        document.addEventListener('wheel', wheel, { passive: true });
        inputManager.on(window, command);
        return () => {
            document.removeEventListener('keydown', keyDown);
            document.removeEventListener('keyup', keyUp);
            document.removeEventListener('wheel', wheel);
            inputManager.off(window, command);
        };
    }, []);
}
