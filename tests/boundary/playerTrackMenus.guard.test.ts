import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

/**
 * The player is React as a whole: its controls (`features/videoPlayer`), its menus
 * (`features/playerTracks`) and its panels (`features/playerPanels`). This keeps the legacy
 * controller out, and the legacy dialogs and injected markup with it.
 */
const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = resolve(HERE, '../../src');
const FEATURE = join(SRC, 'apps/modern/features/playerTracks');
const PANELS = join(SRC, 'apps/modern/features/playerPanels');
const PLAYER = join(SRC, 'apps/modern/features/videoPlayer');

const code = (file: string) =>
    readFileSync(file, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^\s*\/\/.*$/gm, '');

describe('the player track menus stay migrated', () => {
    it.each([
        'components/playback/playersettingsmenu.js',
        'components/playerstats',
        'components/subtitlesync',
        'components/upnextdialog',
        'apps/legacy/controllers/playback/video'
    ])('%s is gone, not merely unused', (path) => {
        expect(existsSync(join(SRC, path))).toBe(false);
    });

    it.each([FEATURE, PANELS, PLAYER, join(PLAYER, 'components')])(
        'the React menus and panels in %s do not fall back on the legacy dialogs or markup',
        (dir) => {
            for (const file of readdirSync(dir)) {
                if (!/\.(ts|tsx)$/.test(file) || file.includes('.test.'))
                    continue;
                expect(code(join(dir, file)), file).not.toMatch(
                    /actionSheet|dialogHelper|renderComponent|innerHTML|dangerouslySetInnerHTML/
                );
            }
        }
    );
});
