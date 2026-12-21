import 'ui/tokens/official.vibrant.css';
import type { ThemeManifest } from 'themes/platform/contract';
import { mountOfficialSource } from 'themes/platform/officialSource';
import tokens from 'ui/tokens/official.vibrant';
import manifest from '../../../tesserafin-design/themes/vibrant/theme.json?document';
import { loadThemeFonts } from '../themeFonts';
import { tokenScheme } from '../tokenColorScheme';

loadThemeFonts(() => import('ui/tokens/official.vibrant.fonts.css'));
mountOfficialSource(manifest as ThemeManifest);

export default tokenScheme(tokens.color.light!, 'light');
