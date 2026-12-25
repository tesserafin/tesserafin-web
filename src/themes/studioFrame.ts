/**
 * The Theme Studio shows the application itself, in a frame, as the theme being edited draws it. The
 * page around leaves that theme on the element of the frame, and this device's settings alone.
 */

import type { ThemeMode } from './platform/contract';

/** Sent to the element of the frame when what it holds has changed. */
export const PREVIEW_CHANGED = 'rf-preview';

export interface StudioFrame extends HTMLIFrameElement {
    /** A draft of the Studio, compiled by the page in the frame: its fonts are given to a document. */
    rfPreview?: { draft: unknown; mode: ThemeMode };
}

/** The frame of the Studio this page is in. A page of another origin has no element to give. */
const frame = window.frameElement as StudioFrame | null;
export const studioFrame = frame?.dataset.rfStudio ? frame : null;

/** The layout of the screen the frame stands for. */
export const framedLayout = studioFrame?.dataset.rfStudio;
