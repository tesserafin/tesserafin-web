import type { TesserafinTokens } from 'ui/tokens/types';

import tokens from '../../../tesserafin-design/themes/glass/tokens.json';
import { tokenScheme } from '../tokenColorScheme';

const { color } = tokens as TesserafinTokens;

// Dialogs and menus have no backdrop to blur. Keep opaque paper under both modes.
export default tokenScheme(color.dark, 'dark', '#161b26');
export const light = tokenScheme(color.light!, 'light', '#fff');
