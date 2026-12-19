import type { AudioGraph } from 'lib/audio/audioGraph';

/** What the HTML audio player offers to a visualizer. */
export interface CapturablePlayer {
    canCaptureAudio(): boolean;
    captureAudio(): AudioGraph | null;
    paused(): boolean;
}

/**
 * Whether the current item of `player` can be visualized here. WebGPU only
 * exists in secure contexts, so plain HTTP is excluded by the same check.
 */
export function canVisualize(player: unknown): player is CapturablePlayer {
    const candidate = player as Partial<CapturablePlayer> | null | undefined;
    return 'gpu' in navigator && candidate?.canCaptureAudio?.() === true;
}
