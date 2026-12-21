import 'ui/tokens/official.edition.css';
import type { ThemeManifest } from 'themes/platform/contract';
import { mountOfficialSource } from 'themes/platform/officialSource';
import tokens from 'ui/tokens/official.edition';
import manifest from '../../../tesserafin-design/themes/edition/theme.json?document';
import { loadThemeFonts } from '../themeFonts';
import { tokenScheme } from '../tokenColorScheme';

loadThemeFonts(() => import('ui/tokens/official.edition.fonts.css'));
mountOfficialSource(manifest as ThemeManifest);

export default tokenScheme(tokens.color.dark, 'dark');
export const light = tokenScheme(tokens.color.light!, 'light');
