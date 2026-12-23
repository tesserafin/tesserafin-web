import Events from 'utils/events';
import { EventType } from 'constants/eventType';

import { getDefaultTheme, getThemes } from './settings/webSettings';

let currentThemeId;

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
    setTheme
};
