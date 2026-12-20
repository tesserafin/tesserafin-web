import { resolvePresentation } from 'themes/platform/resolvePresentation';
import { setAccountPresentation } from 'themes/platform/localPresentation';
import { toCustomProperties } from 'ui/tokens/projectTokens';
import { parseDraft, type ThemeDraft } from './draftFormat';

const MAX_LENGTH = 65536;
const STYLE = 'tesserafin-account-theme';
type Mode = 'dark' | 'light';

// Resolve the browser's supported CSS colour formats (including HSL and alpha)
// to opaque RGB over the background for native clients without CSS parsers.
export function packageStudio(draft: ThemeDraft, mode: Mode) {
    const colors = draft.tokens.color[mode] ?? draft.tokens.color.dark;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Cannot resolve colours');
    const rgb = Object.fromEntries(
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

export function showStudio(raw: string) {
    const studio = readStudio(raw);
    if (!studio) return;
    const { draft, mode } = studio;
    const style = document.createElement('style');
    style.id = STYLE;
    // Keep the account layer in memory. An explicit local draft takes precedence.
    style.textContent =
        ':root[data-rf-theme]:not([data-rf-local-theme])[data-rf-account-theme] {}';
    document.head.appendChild(style);
    const rule = style.sheet?.cssRules[0] as CSSStyleRule;
    for (const [key, value] of Object.entries(
        toCustomProperties(draft.tokens, mode)
    )) {
        rule?.style.setProperty(key, value);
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
