import 'ui/tokens/official.cinema.css';
import type { ThemeManifest } from 'themes/platform/contract';
import { mountOfficialSource } from 'themes/platform/officialSource';
import tokens from 'ui/tokens/official.cinema';
import manifest from '../../../tesserafin-design/themes/cinema/theme.json?document';
import { loadThemeFonts } from '../themeFonts';
import { darkTokenScheme } from '../tokenColorScheme';

loadThemeFonts(() => import('ui/tokens/official.cinema.fonts.css'));
mountOfficialSource(manifest as ThemeManifest);

export default darkTokenScheme(tokens.color.dark);
