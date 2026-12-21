import { resolvePresentation } from 'themes/platform/resolvePresentation';
import { setAccountPresentation } from 'themes/platform/localPresentation';
import {
    ACCOUNT_THEME_SCOPE,
    compileWebSource
} from 'themes/platform/webSource';
import { toCustomProperties } from 'ui/tokens/projectTokens';
import { parseDraft, type ThemeDraft } from './draftFormat';

const MAX_LENGTH = 65536;
const STYLE = 'tesserafin-account-theme';
type Mode = 'dark' | 'light';

// Resolve the browser's supported CSS colour formats (including HSL and alpha)
// to opaque RGB over the background for native clients without CSS parsers.
function portablePalette(draft: ThemeDraft, mode: Mode) {
    const colors = draft.tokens.color[mode] ?? draft.tokens.color.dark;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Cannot resolve colours');
    return Object.fromEntries(
        Object.entries(colors).map(([key, color]) => {
            for (const layer of [
                mode === 'light' ? '#fff' : '#000',
                colors.background,
                color
            ]) {
                ctx.fillStyle = layer;
                ctx.fillRect(0, 0, 1, 1);
            }
            const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
            return [key, r * 65536 + g * 256 + b];
        })
    );
}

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
    // Material controls use their own variables, including RGB channels for translucent states.
    // Recompute from the validated draft instead of trusting arbitrary fields from the wire.
    const material = {
        'background-default': rgb.background,
        'background-paper': rgb.surface,
        'AppBar-defaultBg': rgb.surface,
        'primary-main': rgb.primary,
        'primary-contrastText': rgb.onPrimary,
        'secondary-main': rgb.accent,
        'text-primary': rgb.text,
        'text-secondary': rgb.textMuted,
        'error-main': rgb.error
    };
    for (const [role, color] of Object.entries(material)) {
        const name = '--jf-palette-' + role;
        rule?.style.setProperty(
            name,
            '#' + color.toString(16).padStart(6, '0')
        );
        rule?.style.setProperty(
            name + 'Channel',
            [color >> 16, (color >> 8) & 255, color & 255].join(' ')
        );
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
