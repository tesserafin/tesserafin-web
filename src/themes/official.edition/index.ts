import type { TesserafinTokens } from 'ui/tokens/types';

import tokens from '../../../tesserafin-design/themes/edition/tokens.json';
import { tokenScheme } from '../tokenColorScheme';

const { color } = tokens as TesserafinTokens;

export default tokenScheme(color.dark, 'dark');
export const light = tokenScheme(color.light!, 'light');
