import { describe, expect, it } from 'vitest';

import {
    toPackageFile,
    type ThemePackageFile
} from 'themes/platform/themePackage';

import { accountCopy } from './accountStudio';
import { parseDraft, serialiseDraft } from './draftFormat';
import { createDraft, draftReducer, initHistory } from './draftState';
import { getOfficialSource } from './officialSources';

const PNG = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3
]);
const WOFF2 = new Uint8Array([0x77, 0x4f, 0x46, 0x32, 1, 2, 3]);

const file = (data: Uint8Array): ThemePackageFile => {
    const checked = toPackageFile('upload', data);
    if ('message' in checked) throw new Error(checked.message);
    return checked;
};

function freshDraft() {
    const source = getOfficialSource('official.glass');
    if (!source) throw new Error('official.glass missing');
    return createDraft(source, 'Packaged', 'Someone');
}

function withPackage() {
    let history = initHistory(freshDraft());
    history = draftReducer(history, {
        type: 'set-asset',
        role: 'backdrop',
        file: file(PNG)
    }) as typeof history;
    history = draftReducer(history, {
        type: 'add-fonts',
        fonts: [
            { font: { family: 'Newsreader', weight: 600 }, file: file(WOFF2) }
        ]
    }) as typeof history;
    return history;
}

describe('Theme Studio packages', () => {
    it('names uploaded files by their use and declares the optional capabilities', () => {
        const { manifest, files } = withPackage().present;
        expect(manifest.assets).toEqual({ backdrop: 'assets/backdrop.png' });
        expect(manifest.fonts).toEqual([
            {
                family: 'Newsreader',
                weight: 600,
                file: 'fonts/newsreader-600.woff2'
            }
        ]);
        expect(manifest.capabilities?.optional).toEqual(
            expect.arrayContaining(['assets.roles', 'assets.fonts'])
        );
        expect(Object.keys(files ?? {}).sort()).toEqual([
            'assets/backdrop.png',
            'fonts/newsreader-600.woff2'
        ]);
    });

    it('drops a file and its capability when the last use goes', () => {
        let history = withPackage();
        history = draftReducer(history, {
            type: 'set-asset',
            role: 'backdrop',
            file: null
        }) as typeof history;
        history = draftReducer(history, {
            type: 'remove-font',
            index: 0
        }) as typeof history;
        const { manifest, files } = history.present;
        expect(manifest.assets).toBeUndefined();
        expect(manifest.fonts).toBeUndefined();
        expect(manifest.capabilities?.optional ?? []).not.toContain(
            'assets.roles'
        );
        expect(manifest.capabilities?.optional ?? []).not.toContain(
            'assets.fonts'
        );
        expect(files).toEqual({});
    });

    it('exports one file holding the whole theme, and imports it back', () => {
        const draft = withPackage().present;
        const result = parseDraft(serialiseDraft(draft));
        expect(result.issues).toEqual([]);
        expect(result.draft?.files?.['assets/backdrop.png'].bytes).toEqual(PNG);
        expect(result.draft?.files?.['fonts/newsreader-600.woff2'].mime).toBe(
            'font/woff2'
        );
    });

    it('refuses an import whose files do not match its manifest', () => {
        const text = serialiseDraft(withPackage().present);
        const tampered = JSON.parse(text);
        delete tampered.files['assets/backdrop.png'];
        const result = parseDraft(JSON.stringify(tampered));
        expect(result.valid).toBe(false);
        expect(result.issues.map((i) => i.message).join('\n')).toContain(
            'not in the package'
        );

        const svg = JSON.parse(text);
        svg.files['assets/backdrop.png'] = btoa('<svg onload="alert(1)"/>');
        expect(parseDraft(JSON.stringify(svg)).valid).toBe(false);
    });

    it('stores drafts without their files, and defers the check until they are attached', () => {
        const draft = withPackage().present;
        const stored = serialiseDraft(draft, { files: false });
        expect(stored).not.toContain('"files"');
        const restored = parseDraft(stored, { deferFiles: true });
        expect(restored.valid).toBe(true);
        expect(restored.draft?.files).toBeUndefined();

        let history = initHistory(
            restored.draft as NonNullable<typeof restored.draft>
        );
        history = draftReducer(history, {
            type: 'attach-files',
            files: draft.files ?? {}
        }) as typeof history;
        expect(history.past).toEqual([]);
        expect(history.present.files).toBe(draft.files);
    });

    it('keeps the package off the account copy', () => {
        const copy = accountCopy(withPackage().present);
        expect(copy.files).toBeUndefined();
        expect(copy.manifest.assets).toBeUndefined();
        expect(copy.manifest.fonts).toBeUndefined();
    });
});
