/**
 * Loader of the vendored OneDrop engine (PROVENANCE.md). Only reached through
 * a dynamic import, so the module is fetched when a visualizer is opened.
 */
import init, { Visualizer } from './onedrop_wasm.js';

// Emitted by webpack as a hashed asset.
const WASM_URL = new URL('./onedrop_wasm_bg.wasm', import.meta.url);

let ready: Promise<unknown> | null = null;

export async function createVisualizer(
    canvas: HTMLCanvasElement,
    width: number,
    height: number
): Promise<Visualizer> {
    // A failed download may be retried by reopening the visualizer.
    ready ??= init({ module_or_path: WASM_URL }).catch((e: unknown) => {
        ready = null;
        throw e;
    });
    await ready;
    return Visualizer.create(canvas, width, height);
}

export type { Visualizer };
