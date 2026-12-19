import { playbackManager } from 'components/playback/playbackmanager';
import toast from 'components/toast/toast';
import globalize from 'lib/globalize';
import { AudioTap } from 'lib/audio/audioTap';
import { createVisualizer, type Visualizer } from 'lib/onedrop/loadOneDrop';
import Events from 'utils/events';

import { presets } from './presets';
import { type CapturablePlayer, canVisualize } from './support';

import './visualizer.scss';

const PRESET_SECONDS = 30;
const IDLE_MS = 3000;

let closeCurrent: (() => void) | null = null;

/** Close the visualizer if it is open. */
export function closeVisualizer(): void {
    closeCurrent?.();
}

function iconButton(icon: string, label: string, onClick: () => void) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'visualizerButton';
    button.title = label;
    button.setAttribute('aria-label', label);
    const glyph = document.createElement('span');
    glyph.className = `material-icons ${icon}`;
    glyph.setAttribute('aria-hidden', 'true');
    button.append(glyph);
    button.addEventListener('click', onClick);
    return button;
}

/**
 * Open the full-window visualizer on what `player` is playing. Must be called
 * from a user gesture: the audio graph may have to be created.
 */
export function openVisualizer(player: CapturablePlayer): void {
    closeVisualizer();
    const firstGraph = player.captureAudio();
    if (!firstGraph) {
        toast(globalize.translate('VisualizerFailed'));
        return;
    }

    const label = globalize.translate('Visualizer');
    const dialog = document.createElement('dialog');
    dialog.className = 'visualizer';
    dialog.setAttribute('aria-label', label);
    // A <dialog> itself cannot go full screen, its content can.
    const stage = document.createElement('div');
    stage.className = 'visualizerStage';
    const canvas = document.createElement('canvas');
    canvas.className = 'visualizerCanvas';
    const controls = document.createElement('div');
    controls.className = 'visualizerControls';
    stage.append(canvas, controls);
    dialog.append(stage);

    let tap: AudioTap | null = new AudioTap(firstGraph);
    let visualizer: Visualizer | null = null;
    let closed = false;
    let request = 0;
    let last = 0;
    let presetAge = 0;
    let preset = Math.floor(Math.random() * presets.length);
    let idleTimer: ReturnType<typeof setTimeout> | undefined;

    const size = (): [number, number] => [
        Math.max(1, Math.round(stage.clientWidth * devicePixelRatio)),
        Math.max(1, Math.round(stage.clientHeight * devicePixelRatio))
    ];

    const nextPreset = () => {
        presetAge = 0;
        visualizer?.loadPreset(presets[preset++ % presets.length]);
    };

    const toggleFullscreen = () => {
        const change = document.fullscreenElement
            ? document.exitFullscreen()
            : stage.requestFullscreen();
        change.catch(() => undefined);
    };

    const wake = () => {
        stage.classList.remove('visualizerIdle');
        clearTimeout(idleTimer);
        idleTimer = setTimeout(
            () => stage.classList.add('visualizerIdle'),
            IDLE_MS
        );
    };

    const onPlaybackStart = (_e: unknown, started: unknown) => {
        if (started !== player || !canVisualize(started)) {
            close();
            return;
        }
        // The player moves to a new element and graph in some cases.
        const graph = started.captureAudio();
        if (!graph) {
            close();
        } else if (graph !== tap?.graph) {
            tap?.release();
            tap = new AudioTap(graph);
        }
    };

    const onPlaybackStop = (
        _e: unknown,
        info?: { nextMediaType?: string | null }
    ) => {
        if (info?.nextMediaType !== 'Audio') close();
    };

    function close() {
        if (closed) return;
        closed = true;
        closeCurrent = null;
        cancelAnimationFrame(request);
        clearTimeout(idleTimer);
        Events.off(playbackManager, 'playbackstart', onPlaybackStart);
        Events.off(playbackManager, 'playbackstop', onPlaybackStop);
        window.removeEventListener('popstate', close);
        tap?.release();
        tap = null;
        try {
            visualizer?.free();
        } catch {
            // The module trapped: there is nothing left to release.
        }
        visualizer = null;
        dialog.close();
        dialog.remove();
    }

    const fail = (e: unknown) => {
        if (closed) return;
        console.error('visualizer failed:', e);
        close();
        toast(globalize.translate('VisualizerFailed'));
    };

    const tick = (now: number) => {
        request = requestAnimationFrame(tick);
        const delta = (now - last) / 1000;
        last = now;
        // Hold the picture while paused instead of burning GPU time.
        if (!visualizer || !tap || player.paused()) return;
        try {
            tap.read();
            visualizer.resize(...size());
            visualizer.frame(tap.left, tap.right, delta);
            presetAge += delta;
            if (presetAge > PRESET_SECONDS) nextPreset();
        } catch (e) {
            fail(e);
        }
    };

    controls.append(
        iconButton(
            'skip_next',
            globalize.translate('VisualizerNextPreset'),
            () => {
                try {
                    nextPreset();
                } catch (e) {
                    fail(e);
                }
            }
        ),
        iconButton(
            'fullscreen',
            globalize.translate('ButtonFullscreen'),
            toggleFullscreen
        ),
        iconButton('close', globalize.translate('ButtonClose'), close)
    );
    stage.addEventListener('pointermove', wake);
    stage.addEventListener('pointerdown', wake);
    dialog.addEventListener('keydown', wake);
    dialog.addEventListener('close', close);
    Events.on(playbackManager, 'playbackstart', onPlaybackStart);
    Events.on(playbackManager, 'playbackstop', onPlaybackStop);
    window.addEventListener('popstate', close);
    closeCurrent = close;

    document.body.append(dialog);
    dialog.showModal();
    wake();

    createVisualizer(canvas, ...size())
        .then((created) => {
            if (closed) {
                created.free();
                return;
            }
            visualizer = created;
            nextPreset();
            last = performance.now();
            request = requestAnimationFrame(tick);
        })
        .catch(fail);
}
