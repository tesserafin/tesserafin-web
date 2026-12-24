/* tslint:disable */
/* eslint-disable */

/**
 * A visualizer bound to one canvas. Call `free()` when done with it.
 */
export class Visualizer {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Register an encoded image (PNG, JPEG, BMP, TGA) that presets sample
     * as `sampler_<name>`. Affects presets loaded afterwards.
     */
    addTexture(name: string, bytes: Uint8Array | number[]): void;
    /**
     * Create a visualizer drawing into `canvas` at `width` x `height`
     * device pixels. Rejects when WebGPU is unavailable.
     */
    static create(canvas: HTMLCanvasElement, width: number, height: number): Promise<Visualizer>;
    /**
     * Advance by `delta_s` seconds and draw. `left` and `right` are the
     * newest samples of each channel, oldest first; 1024 is the intended
     * length.
     */
    frame(left: Float32Array | number[], right: Float32Array | number[], delta_s: number): void;
    /**
     * Parse a `.milk` preset and crossfade to it.
     */
    loadPreset(source: string): void;
    /**
     * Resize the canvas backing store and the engine, in device pixels.
     */
    resize(width: number, height: number): void;
}

export function start(): void;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_visualizer_free: (a: number, b: number) => void;
    readonly start: () => void;
    readonly visualizer_addTexture: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
    readonly visualizer_create: (a: any, b: number, c: number) => any;
    readonly visualizer_frame: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => void;
    readonly visualizer_loadPreset: (a: number, b: number, c: number, d: number) => void;
    readonly visualizer_resize: (a: number, b: number, c: number) => void;
    readonly __wasm_bindgen_func_elem_1389: (a: number, b: number, c: number, d: any) => void;
    readonly __wasm_bindgen_func_elem_1443: (a: number, b: number, c: any, d: any) => void;
    readonly __wasm_bindgen_func_elem_5588: (a: number, b: number, c: any) => void;
    readonly __wbindgen_export: (a: number, b: number) => number;
    readonly __wbindgen_export2: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_export3: (a: number, b: number, c: number) => void;
    readonly __wbindgen_export4: (a: number) => void;
    readonly __wbindgen_export5: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_export6: (a: number, b: number) => void;
    readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
    readonly __wbindgen_export7: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
