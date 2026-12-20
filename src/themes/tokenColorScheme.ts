import type { TesserafinTokens } from 'ui/tokens/types';
import { buildCustomColorScheme } from './utils';

export function darkTokenScheme(colors: TesserafinTokens['color']['dark']) {
    return tokenScheme(colors, 'dark');
}

export function tokenScheme(
    colors: TesserafinTokens['color']['dark'],
    mode: 'dark' | 'light',
    paper = colors.surface
) {
    return buildCustomColorScheme({
        palette: {
            mode,
            primary: { main: colors.primary, contrastText: colors.onPrimary },
            secondary: { main: colors.accent },
            background: { default: colors.background, paper },
            text: { primary: colors.text, secondary: colors.textMuted },
            error: { main: colors.error },
            divider: colors.divider,
            AppBar: { defaultBg: paper }
        }
    });
}
