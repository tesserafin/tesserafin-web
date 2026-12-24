import { parseDraft, type ThemeDraft } from './draftFormat';
import { portablePalette } from './portablePalette';

const MAX_LENGTH = 65536;
type Mode = 'dark' | 'light';

/**
 * What of a draft travels with the account. Its package does not: display preferences hold 64 KB,
 * a package up to 4 MB. The account copy keeps tokens, recipes, texts and CSS; its asset roles and
 * fonts are dropped, so other devices fall back to the next family of each font stack and to no
 * image, exactly as a renderer without packages does.
 */
export function accountCopy(draft: ThemeDraft): ThemeDraft {
    const { files: _files, ...rest } = draft;
    const { assets: _assets, fonts: _fonts, ...manifest } = draft.manifest;
    return { ...rest, manifest };
}

export function packageStudio(local: ThemeDraft, mode: Mode) {
    const draft = accountCopy(local);
    const rgb = portablePalette(draft, mode);
    const raw = JSON.stringify({ version: 1, draft, mode, rgb });
    if (!readStudio(raw)) throw new Error('Invalid theme');
    return raw;
}

/** `deferFiles` for a draft of this device: its files are stored apart, and are read after it. */
export function readStudio(
    raw: string,
    { deferFiles = false }: { deferFiles?: boolean } = {}
) {
    if (raw.length > MAX_LENGTH && !deferFiles) return null;
    try {
        const { version, draft, mode } = JSON.parse(raw);
        if (version !== 1 || (mode !== 'light' && mode !== 'dark')) return null;
        const parsed = parseDraft(JSON.stringify(draft), { deferFiles });
        if (!parsed.valid) return null;
        return { draft: parsed.draft, mode: mode as Mode };
    } catch {
        return null;
    }
}
