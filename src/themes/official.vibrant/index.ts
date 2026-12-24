import type { TesserafinTokens } from 'ui/tokens/types';

import tokens from '../../../tesserafin-design/themes/vibrant/tokens.json';
import { tokenScheme } from '../tokenColorScheme';

const { color } = tokens as TesserafinTokens;

export default tokenScheme(color.light!, 'light');
