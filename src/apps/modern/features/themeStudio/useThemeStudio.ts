/**
 * The Theme Studio's state: one draft, its edit history, its validation, and the explicit apply.
 *
 * Kept out of the components so the whole model is testable without rendering anything — the parts
 * most likely to be wrong (history semantics, import recovery, apply) are the parts a DOM
 * test proves least directly.
 */

import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';

import type { Presentation } from 'themes/platform/contract';
import { resolvePresentation } from 'themes/platform/resolvePresentation';
import type { ThemeValidationIssue } from 'themes/platform/validateManifest';
import { validateManifest } from 'themes/platform/validateManifest';
import { validatePackage } from 'themes/platform/themePackage';
import { validateTokens } from 'themes/platform/validateTokens';

import { parseDraft, serialiseDraft, type ThemeDraft } from './draftFormat';
import {
    canRedo,
    canUndo,
    createDraft,
    draftReducer,
    initHistory,
    isDirty,
    type DraftHistory
} from './draftState';
import {
    attachDraftFiles,
    clearDraft,
    loadDraft,
    saveAppliedDraft,
    saveDraft
} from './draftStorage';
import { getOfficialSource, OFFICIAL_SOURCES } from './officialSources';

export interface StudioState {
    draft: ThemeDraft | null;
    issues: readonly ThemeValidationIssue[];
    /** What the current draft draws. */
    presentation: Presentation | null;
    canUndo: boolean;
    canRedo: boolean;
    dirty: boolean;
    /** Set when the last storage write failed (quota, private browsing). */
    persistenceFailed: boolean;
    /** Set when the last import was rejected; cleared by the next successful action. */
    importIssues: readonly ThemeValidationIssue[];
}

export function useThemeStudio(mode: 'light' | 'dark') {
    const [history, dispatch] = useReducer(
        draftReducer,
        null,
        // Restored from storage if there is a valid draft there, otherwise no draft yet and the
        // Studio shows its "start from an official theme" step. `loadDraft` re-validates, so a
        // hand-edited or truncated entry lands here as `null` rather than as a broken draft.
        (): DraftHistory | null => {
            const stored = loadDraft();
            return stored ? initHistory(stored) : null;
        }
    );

    const [persistenceFailed, setPersistenceFailed] = useState(false);
    const [importIssues, setImportIssues] = useState<
        readonly ThemeValidationIssue[]
    >([]);

    const draft = history?.present ?? null;

    // The restored draft's files come from IndexedDB: attached once, outside the edit history.
    const needsFiles = Boolean(draft && !draft.files);
    useEffect(() => {
        if (!needsFiles || !draft) return;
        void attachDraftFiles(draft).then((withFiles) =>
            dispatch({ type: 'attach-files', files: withFiles.files ?? {} })
        );
        // Once per restored draft: `needsFiles` turns false as soon as the files are attached.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [needsFiles]);

    useEffect(() => {
        // Before its files are read, only its text is written (`draftStorage.ts`).
        if (!draft) return;
        setPersistenceFailed(!saveDraft(draft));
    }, [draft]);

    const issues = useMemo<readonly ThemeValidationIssue[]>(() => {
        if (!draft) return [];
        const manifestResult = validateManifest(draft.manifest);
        return [
            ...(manifestResult.valid ? [] : manifestResult.issues),
            ...validateTokens(draft.tokens),
            ...(manifestResult.valid && draft.files
                ? validatePackage(manifestResult.manifest, draft.files).map(
                      (issue) => ({
                          code: 'invalid-package' as const,
                          ...issue
                      })
                  )
                : [])
        ];
    }, [draft]);

    const presentation = useMemo(
        () => (draft ? resolvePresentation(draft.manifest) : null),
        [draft]
    );

    const start = useCallback(
        (sourceId: string, name: string, author: string) => {
            const source = getOfficialSource(sourceId);
            if (!source) return;
            setImportIssues([]);
            dispatch({
                type: 'replace',
                draft: createDraft(source, name, author)
            });
        },
        []
    );

    const importDraft = useCallback((rawText: string) => {
        const result = parseDraft(rawText);
        if (!result.valid) {
            // The existing draft is untouched. A rejected import must not be able to destroy work.
            setImportIssues(result.issues);
            return false;
        }
        setImportIssues([]);
        dispatch({ type: 'replace', draft: result.draft });
        return true;
    }, []);

    const exportDraft = useCallback(() => {
        if (!draft) return null;
        return serialiseDraft(draft);
    }, [draft]);

    /** Keeps the draft as the one this device shows. Tells whether it could be. */
    const apply = useCallback(async () => {
        // Guarded rather than merely discouraged: applying a draft that fails validation would put
        // values the contract rejects onto the live document.
        if (!draft || issues.length > 0) return false;
        const saved = await saveAppliedDraft(draft, mode);
        setPersistenceFailed(!saved);
        return saved;
    }, [draft, issues, mode]);

    const discard = useCallback(() => {
        clearDraft();
        setImportIssues([]);
        dispatch({ type: 'discard' });
    }, []);

    return {
        sources: OFFICIAL_SOURCES,
        state: {
            draft,
            issues,
            presentation,
            canUndo: history ? canUndo(history) : false,
            canRedo: history ? canRedo(history) : false,
            dirty: history ? isDirty(history) : false,
            persistenceFailed,
            importIssues
        } satisfies StudioState,
        dispatch,
        start,
        importDraft,
        exportDraft,
        apply,
        discard
    };
}
