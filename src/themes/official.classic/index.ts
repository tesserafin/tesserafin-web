import type { TesserafinTokens } from 'ui/tokens/types';

import tokens from '../../../tesserafin-design/themes/classic/tokens.json';
import { darkTokenScheme } from '../tokenColorScheme';

const { color } = tokens as TesserafinTokens;

export default darkTokenScheme(color.dark);
