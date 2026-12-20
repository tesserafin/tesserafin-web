import 'ui/tokens/official.glass.css';
import tokens from 'ui/tokens/official.glass';
import { tokenScheme } from '../tokenColorScheme';

// Dialogs and menus have no backdrop to blur. Keep opaque paper under both modes.
export default tokenScheme(tokens.color.dark, 'dark', '#161b26');
export const light = tokenScheme(tokens.color.light!, 'light', '#fff');
