/**
 * Draft creation and the edit history behind undo / redo / reset.
 *
 * The history is a past/present/future stack over whole draft revisions. That is affordable because
 * `setTokenValue` shares structure: two adjacent revisions differ by one leaf and one spine of
 * objects, not by a deep copy. A diff/patch history would be smaller still and would make "reset"
 * and "import" — which replace everything — the awkward cases instead of the trivial ones.
 */

import {
    type ThemeDraft,
    DRAFT_FORMAT_VERSION,
    DRAFT_KIND
} from './draftFormat';
import type { OfficialThemeSource } from './officialSources';
import { setTokenValue } from './tokenModel';
import {
    EXTENSION,
    type ThemePackageFile,
    type ThemePackageFiles
} from 'themes/platform/themePackage';

import type {
    ThemeCapability,
    ThemeManifest,
    ThemePresentation,
    ThemeTextSlots
} from 'themes/platform';
import type { ThemeAssetRole, ThemeFont } from 'themes/platform/contract';

/** The theme every installation loads, whatever theme is active. */
const DEFAULT_THEME_ID = 'official.classic';

/** Namespace every locally-authored theme lives in. Never `official.*`. */
export const LOCAL_THEME_NAMESPACE = 'local';

/**
 * Creates a draft as an immutable copy of an official theme.
 *
 * Three things are deliberately NOT copied:
 *
 *   - the **id**, which becomes `local.<slug>`. A draft that kept `official.classic` would collide
 *     with the shipped theme in every store that keys by id, including the user's saved preference.
 *   - the **author**, which becomes the person editing rather than the Tesserafin Project.
 *   - the **version**, which restarts at 0.1.0 — a derivative is not a continuation of the
 *     original's version line.
 *
 * `lineage.basedOn` records what it came from, so the provenance survives the id change.
 */
export function createDraft(
    source: OfficialThemeSource,
    name: string,
    author: string
): ThemeDraft {
    const slug =
        name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 40) || 'draft';

    // The default theme's fonts are loaded whatever theme is active, so a copy of it carries none
    // and its stacks still find them. Any other source's fonts belong in the copy's package.
    const { fonts, ...sourceManifest } = source.manifest;
    const carriesFonts =
        source.id !== DEFAULT_THEME_ID && Boolean(fonts?.length);
    const base = carriesFonts
        ? source.manifest
        : withPackageCapability(sourceManifest, 'assets.fonts', false);

    const manifest: ThemeManifest = {
        ...base,
        id: `${LOCAL_THEME_NAMESPACE}.${slug}`,
        version: '0.1.0',
        name,
        author,
        lineage: {
            basedOn: {
                id: source.manifest.id,
                version: source.manifest.version
            },
            remixable: true
        }
    };

    return {
        formatVersion: DRAFT_FORMAT_VERSION,
        kind: DRAFT_KIND,
        basedOn: {
            id: source.manifest.id,
            version: source.manifest.version,
            name: source.manifest.name
        },
        manifest,
        // Structural copy of the frozen official tokens. Every later edit replaces a branch rather
        // than writing into one, so the frozen source is never reached by an assignment.
        tokens: { ...source.tokens },
        // A source that ships files: they are read once the draft exists (`officialFiles.ts`).
        ...(carriesFonts ? {} : { files: {} })
    };
}

export interface DraftHistory {
    past: readonly ThemeDraft[];
    present: ThemeDraft;
    future: readonly ThemeDraft[];
    /** The revision `reset` returns to: the draft exactly as created or imported. */
    origin: ThemeDraft;
}

export type DraftAction =
    | { type: 'set-token'; path: string; value: string | number }
    | { type: 'set-presentation'; presentation: ThemePresentation }
    | { type: 'set-text'; slots: ThemeTextSlots }
    | { type: 'set-source-css'; css: string }
    | { type: 'set-name'; name: string }
    | { type: 'set-asset'; role: ThemeAssetRole; file: ThemePackageFile | null }
    | { type: 'add-fonts'; fonts: readonly FontUpload[] }
    | { type: 'remove-font'; index: number }
    /** Files loaded from storage after the draft: not an edit, so not in the history. */
    | { type: 'attach-files'; files: ThemePackageFiles }
    | { type: 'undo' }
    | { type: 'redo' }
    | { type: 'reset' }
    | { type: 'replace'; draft: ThemeDraft }
    | { type: 'discard' };

export function initHistory(draft: ThemeDraft): DraftHistory {
    return { past: [], present: draft, future: [], origin: draft };
}

/** Pushes a new present, discarding any redo branch — the standard linear-history rule. */
function commit(history: DraftHistory, next: ThemeDraft): DraftHistory {
    if (next === history.present) return history;
    return {
        past: [...history.past, history.present],
        present: next,
        future: [],
        origin: history.origin
    };
}

/**
 * `null` is a real state, not an absence to be guarded away: before the user picks an official
 * theme to start from there is no draft, and after discarding one there is none again. Modelling
 * that here keeps every caller from having to invent its own "no draft yet" flag.
 */
export function draftReducer(
    history: DraftHistory | null,
    action: DraftAction
): DraftHistory | null {
    if (action.type === 'replace') return initHistory(action.draft);
    if (action.type === 'discard') return null;
    if (!history) return null;

    switch (action.type) {
        case 'set-token': {
            const tokens = setTokenValue(
                history.present.tokens,
                action.path,
                action.value
            );
            return commit(history, { ...history.present, tokens });
        }

        case 'set-presentation':
            return commit(history, {
                ...history.present,
                manifest: {
                    ...history.present.manifest,
                    presentation: action.presentation
                }
            });

        case 'set-text':
            return commit(history, {
                ...history.present,
                manifest: withTextSlots(history.present.manifest, action.slots)
            });

        case 'set-source-css':
            return commit(history, {
                ...history.present,
                manifest: withSourceCss(history.present.manifest, action.css)
            });

        case 'set-name':
            return commit(history, {
                ...history.present,
                manifest: { ...history.present.manifest, name: action.name }
            });

        case 'set-asset':
            return commit(
                history,
                withAsset(history.present, action.role, action.file)
            );

        case 'add-fonts':
            return commit(history, withFonts(history.present, action.fonts));

        case 'remove-font':
            return commit(history, withoutFont(history.present, action.index));

        case 'attach-files': {
            const attach = (draft: ThemeDraft) =>
                draft.files ? draft : { ...draft, files: action.files };
            return {
                past: history.past.map(attach),
                present: attach(history.present),
                future: history.future.map(attach),
                origin: attach(history.origin)
            };
        }

        case 'undo': {
            if (history.past.length === 0) return history;
            const previous = history.past[history.past.length - 1];
            return {
                past: history.past.slice(0, -1),
                present: previous,
                future: [history.present, ...history.future],
                origin: history.origin
            };
        }

        case 'redo': {
            if (history.future.length === 0) return history;
            const [next, ...rest] = history.future;
            return {
                past: [...history.past, history.present],
                present: next,
                future: rest,
                origin: history.origin
            };
        }

        case 'reset':
            // Reset is an undoable edit, not a history wipe: a mis-clicked reset would otherwise
            // destroy work with no way back, which is the one thing an undo stack exists to prevent.
            return commit(history, history.origin);

        default:
            return history;
    }
}

/**
 * THEME-A2. Empty slots and empty slot maps are removed, so a reset text group disappears from the
 * exported manifest instead of lingering as `{}`. A theme with text declares `text.slots` among its
 * optional capabilities, so a renderer without it degrades to the application's wording knowingly.
 */
function withTextSlots(
    manifest: ThemeManifest,
    slots: ThemeTextSlots
): ThemeManifest {
    const kept = Object.fromEntries(
        Object.entries(slots).filter(
            ([, entry]) => Object.keys(entry).length > 0
        )
    );
    const { text: _previous, ...rest } = manifest;
    if (Object.keys(kept).length === 0) return rest;
    const optional = manifest.capabilities?.optional ?? [];
    return {
        ...rest,
        text: { slots: kept },
        capabilities: {
            ...manifest.capabilities,
            optional: optional.includes('text.slots')
                ? optional
                : [...optional, 'text.slots']
        }
    };
}

export const canUndo = (history: DraftHistory) => history.past.length > 0;
export const canRedo = (history: DraftHistory) => history.future.length > 0;
export const isDirty = (history: DraftHistory) =>
    history.present !== history.origin;

/**
 * Sets the draft's own CSS (RFC-0007 §7). An empty source removes the layer entirely, so a draft
 * that never used it exports exactly as before. The capability is declared OPTIONAL: a renderer
 * without the layer still shows the theme, with its tokens and recipes.
 */
export function withSourceCss(
    manifest: ThemeManifest,
    css: string
): ThemeManifest {
    const { renderers, capabilities, ...rest } = manifest;
    const { source: previous, ...webRest } = renderers?.web ?? {};
    const { web: _web, ...otherRenderers } = renderers ?? {};
    const { optional: previousOptional, ...otherCapabilities } =
        capabilities ?? {};
    const hasSource = css.trim() !== '';
    // Emptied, a source that was declared goes back to "none" (official themes declare it), and a
    // source that never was stays absent.
    let web: NonNullable<ThemeManifest['renderers']>['web'] = webRest;
    if (hasSource) web = { ...webRest, source: { kind: 'css', css } };
    else if (previous) web = { ...webRest, source: { kind: 'none' } };
    const optional: ThemeCapability[] = (previousOptional ?? []).filter(
        (capability) => capability !== 'source.web.css'
    );
    if (hasSource) optional.push('source.web.css');
    const nextRenderers =
        web && Object.keys(web).length > 0
            ? { ...otherRenderers, web }
            : otherRenderers;
    const nextCapabilities =
        optional.length > 0
            ? { ...otherCapabilities, optional }
            : otherCapabilities;
    return {
        ...rest,
        ...(Object.keys(nextRenderers).length > 0
            ? { renderers: nextRenderers }
            : {}),
        ...(Object.keys(nextCapabilities).length > 0
            ? { capabilities: nextCapabilities }
            : {})
    };
}

/** Where an uploaded file goes in the package. Named by its use, so a replacement overwrites. */
export const assetFilePath = (role: ThemeAssetRole, file: ThemePackageFile) =>
    `assets/${role}.${EXTENSION[file.mime]}`;

/** A font file and what it is, before it has a place in the package. */
export interface FontUpload {
    font: Omit<ThemeFont, 'file'>;
    file: ThemePackageFile;
}

/** `part` tells apart the subset files of one face. */
export const fontFilePath = (font: Omit<ThemeFont, 'file'>, part = 0) =>
    `fonts/${font.family.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${font.weight ?? 400}${font.style === 'italic' ? '-italic' : ''}${part ? `-${part + 1}` : ''}.woff2`;

const faceOf = (font: Omit<ThemeFont, 'file'>) =>
    `${font.family}|${font.weight ?? 400}|${font.style ?? 'normal'}`;

/** Keeps a package capability declared (as optional) exactly while the manifest uses it. */
function withPackageCapability(
    manifest: ThemeManifest,
    capability: 'assets.roles' | 'assets.fonts',
    used: boolean
): ThemeManifest {
    const optional = manifest.capabilities?.optional ?? [];
    const required = manifest.capabilities?.required ?? [];
    const has = optional.includes(capability) || required.includes(capability);
    if (used === has) return manifest;
    const nextOptional = used
        ? [...optional, capability]
        : optional.filter((c) => c !== capability);
    return {
        ...manifest,
        capabilities: {
            ...manifest.capabilities,
            optional: nextOptional,
            required: used ? required : required.filter((c) => c !== capability)
        }
    };
}

/** Only the files the manifest still names: a package never carries an unused file. */
export function pruneFiles(
    manifest: ThemeManifest,
    files: ThemePackageFiles
): ThemePackageFiles {
    const named = new Set<string>([
        ...Object.values(manifest.assets ?? {}).filter((p): p is string =>
            Boolean(p)
        ),
        ...(manifest.fonts ?? []).map((font) => font.file)
    ]);
    return Object.fromEntries(
        Object.entries(files).filter(([path]) => named.has(path))
    );
}

function withAsset(
    draft: ThemeDraft,
    role: ThemeAssetRole,
    file: ThemePackageFile | null
): ThemeDraft {
    const { [role]: _previous, ...rest0 } = draft.manifest.assets ?? {};
    const assets: Partial<Record<ThemeAssetRole, string>> = rest0;
    const files: Record<string, ThemePackageFile> = { ...draft.files };
    if (file) {
        const path = assetFilePath(role, file);
        assets[role] = path;
        files[path] = { ...file, path };
    }
    const hasAssets = Object.keys(assets).length > 0;
    const { assets: _assets, ...rest } = draft.manifest;
    const manifest = withPackageCapability(
        hasAssets ? { ...rest, assets } : rest,
        'assets.roles',
        hasAssets
    );
    return { ...draft, manifest, files: pruneFiles(manifest, files) };
}

/** Adds fonts as one edit. A face the theme already has is replaced, with all its subset files. */
function withFonts(
    draft: ThemeDraft,
    uploads: readonly FontUpload[]
): ThemeDraft {
    if (uploads.length === 0) return draft;
    const replaced = new Set(uploads.map(({ font }) => faceOf(font)));
    const parts = new Map<string, number>();
    const added: Record<string, ThemePackageFile> = {};
    const declared = uploads.map(({ font, file }): ThemeFont => {
        const part = parts.get(faceOf(font)) ?? 0;
        parts.set(faceOf(font), part + 1);
        const path = fontFilePath(font, part);
        added[path] = { ...file, path };
        return { ...font, file: path };
    });
    const fonts = [
        ...(draft.manifest.fonts ?? []).filter(
            (font) => !replaced.has(faceOf(font))
        ),
        ...declared
    ];
    const manifest = withPackageCapability(
        { ...draft.manifest, fonts },
        'assets.fonts',
        true
    );
    return {
        ...draft,
        manifest,
        files: pruneFiles(manifest, { ...draft.files, ...added })
    };
}

/** Removes the face at `index`, with all its subset files. */
function withoutFont(draft: ThemeDraft, index: number): ThemeDraft {
    const removed = draft.manifest.fonts?.[index];
    if (!removed) return draft;
    const fonts = (draft.manifest.fonts ?? []).filter(
        (font) => faceOf(font) !== faceOf(removed)
    );
    const { fonts: _fonts, ...rest } = draft.manifest;
    const manifest = withPackageCapability(
        fonts.length > 0 ? { ...rest, fonts } : rest,
        'assets.fonts',
        fonts.length > 0
    );
    return {
        ...draft,
        manifest,
        files: pruneFiles(manifest, draft.files ?? {})
    };
}
