import Events from 'utils/events';
import { EventType } from 'constants/eventType';

import {
    getDefaultTheme,
    getThemes as getConfiguredThemes,
    getSelectableThemes as getConfiguredSelectableThemes
} from './settings/webSettings';

let currentThemeId;

function getThemes() {
    return getConfiguredThemes();
}

// What a picker may offer, as decided by `themes/registry.ts#getSelectableThemeEntries`. Since
// issue #18's G18b-1 slice that is every entry — Tesserafin Glass included, carrying an experimental
// badge — but selector UIs should keep calling this rather than `getThemes()`, which is the
// resolution catalog `getThemeStylesheetInfo` maps a stored id through.
// See `components/displaySettings/displaySettings.js#fillThemes`.
function getSelectableThemes() {
    return getConfiguredSelectableThemes();
}

function getThemeStylesheetInfo(id) {
    return getThemes().then((themes) => {
        let theme;

        if (id) {
            theme = themes.find((currentTheme) => {
                return currentTheme.id === id;
            });
        }

        if (!theme) {
            theme = getDefaultTheme();
        }

        return theme;
    });
}

async function setTheme(id) {
    if (currentThemeId && currentThemeId === id) return;
    const info = await getThemeStylesheetInfo(id);
    if (currentThemeId === info.id) return;
    currentThemeId = info.id;
    document.documentElement.setAttribute('data-theme', info.id);
    document.getElementById('themeColor').content = info.color;
    Events.trigger(document, EventType.THEME_CHANGE, [info.id]);
}

export default {
    getThemes,
    getSelectableThemes,
    setTheme
};
