import { DEFAULT_THEME_ID } from 'themes/registry';

import { useUserSettings } from './useUserSettings';

export function useUserTheme() {
    const { theme, dashboardTheme } = useUserSettings();

    return {
        theme: theme || DEFAULT_THEME_ID,
        dashboardTheme: dashboardTheme || DEFAULT_THEME_ID
    };
}
