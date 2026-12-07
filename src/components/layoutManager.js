import { debug } from 'utils/debug';

import { LayoutMode, LegacyLayoutModes } from 'constants/layoutMode';

import { appHost } from './apphost';
import browser from '../scripts/browser';
import appSettings from '../scripts/settings/appSettings';
import Events from '../utils/events.ts';

function setLayout(instance, layout, selectedLayout) {
    if (layout === selectedLayout) {
        instance[layout] = true;
        document.documentElement.classList.add('layout-' + layout);
    } else {
        instance[layout] = false;
        document.documentElement.classList.remove('layout-' + layout);
    }
}

export const SETTING_KEY = 'layout';

class LayoutManager {
    tv = false;
    mobile = false;
    desktop = false;
    modern = false;

    setLayout(layout = '', save = true) {
        const layoutValue = !layout || layout === LayoutMode.Auto ? '' : layout;
        const isLegacyLayout = LegacyLayoutModes.has(layoutValue);

        if (!layoutValue) {
            this.autoLayout();
        } else {
            setLayout(this, LayoutMode.Mobile, layoutValue);
            setLayout(this, LayoutMode.Tv, layoutValue);
            setLayout(this, LayoutMode.Desktop, layoutValue);
        }

        debug('[LayoutManager] using layout mode', layoutValue);
        this.modern = !isLegacyLayout;
        if (layoutValue === LayoutMode.Modern) {
            const legacyLayoutMode = browser.mobile
                ? LayoutMode.Mobile
                : LayoutMode.Desktop;
            debug('[LayoutManager] using legacy layout mode', legacyLayoutMode);
            setLayout(this, legacyLayoutMode, legacyLayoutMode);
        }

        if (save) appSettings.set(SETTING_KEY, layoutValue);

        Events.trigger(this, 'modechange');
    }

    getSavedLayout() {
        const saved = appSettings.get(SETTING_KEY);
        // Validate that the saved layout is a supported layout mode. A value no longer supported (such as the
        // removed 'desktop-legacy' and 'mobile-legacy') is ignored, so the automatic layout picks the main shell.
        if (saved && Object.values(LayoutMode).includes(saved)) {
            return saved;
        }
    }

    autoLayout() {
        // Take a guess at initial layout. The consuming app can override.
        // NOTE: The fallback to TV mode seems like an outdated choice. TVs should be detected properly or override the
        // default layout.
        this.setLayout(
            browser.tv ? LayoutMode.Tv : this.defaultLayout || LayoutMode.Tv,
            false
        );
    }

    init() {
        const saved = this.getSavedLayout();
        if (saved) {
            this.setLayout(saved, false);
        } else {
            this.autoLayout();
        }
    }
}

const layoutManager = new LayoutManager();

if (appHost.getDefaultLayout) {
    layoutManager.defaultLayout = appHost.getDefaultLayout();
}

layoutManager.init();

export default layoutManager;
