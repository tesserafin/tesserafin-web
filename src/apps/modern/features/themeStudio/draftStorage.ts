/**
 * Local persistence for drafts and for the applied overlay.
 *
 * `localStorage` and nothing else. No account, no server call, no sync — RFC-0007 and the Theme
 * Studio brief both require that creating, previewing, importing and exporting a local theme work
 * with no Tesserafin account and no server connection at all.
 *
 * Everything read back from storage goes through the same validator an imported file does. Stored
 * data is not trustworthy input: it can be edited by hand, written by an older build, or truncated
 * by a full quota. A read that cannot be validated returns `null` and the caller starts clean —
 * corrupt storage must never be able to stop the Studio from opening.
 */

import { del as idbDel, get as idbGet, set as idbSet } from 'idb-keyval';

import type { ThemeMode } from 'themes/platform/contract';
import {
    type ThemePackageFiles,
    toPackageFile
} from 'themes/platform/themePackage';

import { parseDraft, serialiseDraft, type ThemeDraft } from './draftFormat';
import { pruneFiles } from './draftState';
import { withOfficialFiles } from './officialFiles';

const DRAFT_KEY = 'tesserafin.themeStudio.draft';
const APPLIED_KEY = 'tesserafin.themeStudio.applied';

function safeStorage(): Storage | null {
    try {
        // Private-browsing modes expose `localStorage` and throw on access. Probing here means the
        // Studio degrades to "edits are not kept" rather than failing to render.
        const probe = '__tesserafin_probe__';
        window.localStorage.setItem(probe, '1');
        window.localStorage.removeItem(probe);
        return window.localStorage;
    } catch {
        return null;
    }
}

function read(key: string): ThemeDraft | null {
    const storage = safeStorage();
    if (!storage) return null;
    const raw = storage.getItem(key);
    if (!raw) return null;
    const result = parseDraft(raw, { deferFiles: true });
    if (!result.valid) {
        // Drop it rather than leaving a file that fails on every load. The user loses an
        // unrecoverable draft either way; keeping it would only make the failure permanent.
        storage.removeItem(key);
        return null;
    }
    return result.draft;
}

function write(key: string, draft: ThemeDraft): boolean {
    const storage = safeStorage();
    if (!storage) return false;
    try {
        storage.setItem(key, serialiseDraft(draft, { files: false }));
        // Files go to IndexedDB under the same key: localStorage could not hold them. `undefined`
        // means they were never loaded, so there is nothing to write over what is stored.
        if (draft.files) void writeFiles(key, draft.files);
        return true;
    } catch {
        // Quota exceeded. Reported to the caller so the UI can say persistence failed instead of
        // silently promising the draft is kept.
        return false;
    }
}

const FILES_PREFIX = 'tesserafin.themeStudio.files:';

async function writeFiles(
    key: string,
    files: ThemePackageFiles
): Promise<void> {
    try {
        if (Object.keys(files).length === 0) await idbDel(FILES_PREFIX + key);
        else await idbSet(FILES_PREFIX + key, files);
    } catch {
        // IndexedDB can be unavailable (private modes, revoked storage): the draft is kept, its
        // files are not, and validation will say which files are missing.
    }
}

/**
 * Loads the files stored for a draft and attaches them. Every file is re-sniffed: what comes back
 * from storage is treated as untrusted as an import, and a file that no longer checks out is left
 * out, for validation to report as missing.
 */
async function attachFiles(
    key: string,
    draft: ThemeDraft
): Promise<ThemeDraft> {
    let stored: unknown;
    try {
        stored = await idbGet(FILES_PREFIX + key);
    } catch {
        stored = undefined;
    }
    const files: Record<string, ReturnType<typeof toPackageFile>> = {};
    if (stored && typeof stored === 'object') {
        for (const [path, file] of Object.entries(
            stored as Record<string, { bytes?: unknown }>
        )) {
            if (file?.bytes instanceof Uint8Array)
                files[path] = toPackageFile(path, file.bytes);
        }
    }
    const usable = Object.fromEntries(
        Object.entries(files).filter(([, file]) => !('message' in file))
    ) as ThemePackageFiles;
    return {
        ...draft,
        files: pruneFiles(
            draft.manifest,
            await withOfficialFiles(draft, usable)
        )
    };
}

export const loadDraft = () => read(DRAFT_KEY);
export const attachDraftFiles = (draft: ThemeDraft) =>
    attachFiles(DRAFT_KEY, draft);
export const attachAppliedFiles = (draft: ThemeDraft) =>
    attachFiles(APPLIED_KEY, draft);
export const attachCopyFiles = (key: string, draft: ThemeDraft) =>
    attachFiles(key, draft);
export const saveDraft = (draft: ThemeDraft) => write(DRAFT_KEY, draft);

export function clearDraft(): void {
    safeStorage()?.removeItem(DRAFT_KEY);
    void writeFiles(DRAFT_KEY, {});
}

/** The draft applied on this device, as `accountStudio.ts` reads it. Its files are apart. */
export const loadAppliedDraft = (): string | null =>
    safeStorage()?.getItem(APPLIED_KEY) ?? null;

/** Resolves once everything is written, to whether it could be. */
export async function saveAppliedDraft(
    { files, ...draft }: ThemeDraft,
    mode: ThemeMode
): Promise<boolean> {
    try {
        const storage = safeStorage();
        if (!storage) return false;
        // The date tells two applications apart when only the content of a file changed.
        storage.setItem(
            APPLIED_KEY,
            JSON.stringify({ version: 1, draft, mode, date: Date.now() })
        );
    } catch {
        return false;
    }
    await writeFiles(APPLIED_KEY, files ?? {});
    return true;
}

export function clearAppliedDraft(): void {
    safeStorage()?.removeItem(APPLIED_KEY);
    void writeFiles(APPLIED_KEY, {});
}

// One record per copy so tabs saving different themes never replace each other's collection.
const COPY_PREFIX = 'tesserafin.themeStudio.copy.';

export function saveCopy(draft: ThemeDraft) {
    // A copy saved before its files were read keeps none: opening it reads them again.
    const deferFiles = !draft.files;
    if (!parseDraft(serialiseDraft(draft), { deferFiles }).valid) return false;
    const key =
        COPY_PREFIX + Date.now() + '.' + Math.random().toString(36).slice(2);
    return write(key, draft);
}

export function savedCopies() {
    const copies: Array<{ key: string; draft: ThemeDraft; savedAt: number }> =
        [];
    try {
        const storage = window.localStorage;
        for (let i = 0; i < storage.length; i++) {
            const key = storage.key(i);
            if (!key?.startsWith(COPY_PREFIX)) continue;
            const result = parseDraft(storage.getItem(key) ?? '', {
                deferFiles: true
            });
            const savedAt = Number(key.slice(COPY_PREFIX.length).split('.')[0]);
            if (result.valid && Number.isFinite(savedAt))
                copies.push({ key, draft: result.draft, savedAt });
        }
    } catch {
        // Storage can be disabled or revoked at any time.
    }
    return copies.sort((a, b) => b.savedAt - a.savedAt);
}

export function deleteCopy(key: string) {
    if (!key.startsWith(COPY_PREFIX)) return false;
    try {
        window.localStorage.removeItem(key);
        void writeFiles(key, {});
        return true;
    } catch {
        return false;
    }
}
