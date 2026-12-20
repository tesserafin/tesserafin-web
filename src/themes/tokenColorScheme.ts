import type { TesserafinTokens } from 'ui/tokens/types';
import { buildCustomColorScheme } from './utils';

export function darkTokenScheme(colors: TesserafinTokens['color']['dark']) {
    return buildCustomColorScheme({
        palette: {
            mode: 'dark',
            primary: { main: colors.primary, contrastText: colors.onPrimary },
            secondary: { main: colors.accent },
            background: { default: colors.background, paper: colors.surface },
            text: { primary: colors.text, secondary: colors.textMuted },
            divider: colors.divider,
            AppBar: { defaultBg: colors.surface }
        }
    });
}
