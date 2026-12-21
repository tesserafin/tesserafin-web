import type { ThemeDraft } from './draftFormat';

type Mode = 'dark' | 'light';

// Resolve the browser's supported CSS colour formats (including HSL and alpha)
// to opaque RGB over the background for native clients without CSS parsers.
export function portablePalette(draft: ThemeDraft, mode: Mode) {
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
 * Material controls use their own variables, including RGB channels for translucent states. Without
 * these, a theme of one mode over a base theme of the other would leave them in the base's colours.
 */
export function materialProperties(
    rgb: Readonly<Record<string, number>>
): Record<string, string> {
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
    return Object.fromEntries(
        Object.entries(material).flatMap(([role, color]) => [
            [`--jf-palette-${role}`, `#${color.toString(16).padStart(6, '0')}`],
            [
                `--jf-palette-${role}Channel`,
                [color >> 16, (color >> 8) & 255, color & 255].join(' ')
            ]
        ])
    );
}
