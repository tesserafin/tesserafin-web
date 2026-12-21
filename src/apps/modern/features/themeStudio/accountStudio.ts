import { resolvePresentation } from 'themes/platform/resolvePresentation';
import { setAccountPresentation } from 'themes/platform/localPresentation';
import {
    ACCOUNT_THEME_SCOPE,
    compileWebSource
} from 'themes/platform/webSource';
import { toCustomProperties } from 'ui/tokens/projectTokens';
import { parseDraft, type ThemeDraft } from './draftFormat';
import { materialProperties, portablePalette } from './materialPalette';

const MAX_LENGTH = 65536;
const STYLE = 'tesserafin-account-theme';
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

export function readStudio(raw: string) {
    if (raw.length > MAX_LENGTH) return null;
    try {
        const { version, draft, mode } = JSON.parse(raw);
        if (version !== 1 || (mode !== 'light' && mode !== 'dark')) return null;
        const parsed = parseDraft(JSON.stringify(draft));
        if (
            !parsed.valid ||
            !resolvePresentation(parsed.draft.manifest).activatable
        )
            return null;
        return { draft: parsed.draft, mode: mode as Mode };
    } catch {
        return null;
    }
}

// The account theme's own CSS (RFC-0007 §7), compiled under its scope. It comes from the wire, so it
// is compiled again here rather than trusted because `readStudio` validated it.
function accountSourceCss(draft: ThemeDraft): string {
    const source = draft.manifest.renderers?.web?.source;
    if (source?.kind !== 'css') return '';
    const result = compileWebSource(source.css, ACCOUNT_THEME_SCOPE);
    return result.ok ? result.css : '';
}

export function showStudio(raw: string) {
    const studio = readStudio(raw);
    if (!studio) return;
    const { draft, mode } = studio;
    const rgb = portablePalette(draft, mode);
    const style = document.createElement('style');
    style.id = STYLE;
    // Keep the account layer in memory. An explicit local draft takes precedence.
    style.textContent =
        ':root[data-rf-theme]:not([data-rf-local-theme])[data-rf-account-theme] {}\n' +
        accountSourceCss(draft);
    document.head.appendChild(style);
    const rule = style.sheet?.cssRules[0] as CSSStyleRule;
    for (const [key, value] of Object.entries(
        toCustomProperties(draft.tokens, mode)
    )) {
        rule?.style.setProperty(key, value);
    }
    // Recomputed from the validated draft instead of trusting arbitrary fields from the wire.
    for (const [name, value] of Object.entries(materialProperties(rgb))) {
        rule?.style.setProperty(name, value);
    }
    document.documentElement.setAttribute(
        'data-rf-account-theme',
        draft.manifest.id
    );
    setAccountPresentation(
        draft.manifest.presentation ?? null,
        draft.manifest.text?.slots ?? null
    );
    return () => {
        style.remove();
        document.documentElement.removeAttribute('data-rf-account-theme');
        setAccountPresentation(null, null);
    };
}
