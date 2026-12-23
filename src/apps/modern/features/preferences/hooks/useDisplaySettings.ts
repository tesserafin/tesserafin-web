import type { UserDto } from 'lib/tesserafin-sdk/generated/models';
import { ApiClient } from 'lib/tesserafin-sdk/sessionClient';
import { useCallback, useEffect, useState } from 'react';

import { appHost } from 'components/apphost';
import layoutManager from 'components/layoutManager';
import { AppFeature } from 'constants/appFeature';
import { useApi } from 'hooks/useApi';
import themeManager from 'scripts/themeManager';
import { currentSettings, UserSettings } from 'scripts/settings/userSettings';

import type { DisplaySettingsValues } from '../types/displaySettingsValues';
import { useThemes } from 'hooks/useThemes';
import { Theme } from 'types/webConfig';
import { FALLBACK_THEME_ID } from 'hooks/useUserTheme';
import {
    ContentPackBrowsingPreference,
    resolveBrowsingPreference
} from 'apps/modern/features/contentPacks/adapters/browsingPreference';
import type { UserConfiguration } from 'lib/tesserafin-sdk/generated/models/user-configuration';
import events from 'utils/events';
import { ServerConnections } from 'lib/serverConnections';

interface UseDisplaySettingsParams {
    userId?: string | null;
}

export function useDisplaySettings({ userId }: UseDisplaySettingsParams) {
    const [loading, setLoading] = useState(true);
    const [userSettings, setUserSettings] = useState<UserSettings>();
    const [displaySettings, setDisplaySettings] =
        useState<DisplaySettingsValues>();
    const { client, user: currentUser } = useApi();
    const { defaultTheme } = useThemes();
    const currentUserId = currentUser?.Id;

    useEffect(() => {
        if (!userId || !currentUser || !client) {
            return;
        }

        setLoading(true);

        void (async () => {
            const loadedSettings = await loadDisplaySettings({
                api: client,
                currentUser,
                userId,
                defaultTheme
            });

            setDisplaySettings(loadedSettings.displaySettings);
            setUserSettings(loadedSettings.userSettings);

            setLoading(false);
        })();

        return () => {
            setLoading(false);
        };
        // The id, not the user: saving publishes the same user again, and loading the settings again
        // would replace the form with a spinner, which drops the focus and the scroll position.
    }, [client, currentUserId, userId]);

    const saveSettings = useCallback(
        async (newSettings: DisplaySettingsValues) => {
            if (!userId || !userSettings || !client) {
                return;
            }
            return saveDisplaySettings({
                api: client,
                newDisplaySettings: newSettings,
                userSettings,
                userId
            });
        },
        [client, userSettings, userId]
    );

    return {
        displaySettings,
        loading,
        saveDisplaySettings: saveSettings
    };
}

interface LoadDisplaySettingsParams {
    currentUser: UserDto;
    userId?: string;
    api: ApiClient;
    defaultTheme?: Theme;
}

async function loadDisplaySettings({
    currentUser,
    userId,
    api,
    defaultTheme
}: LoadDisplaySettingsParams) {
    const settings =
        !userId || userId === currentUser?.Id
            ? currentSettings
            : new UserSettings();
    const user =
        !userId || userId === currentUser?.Id
            ? currentUser
            : await api.getUser(userId);

    await settings.setUserInfo(userId, api);

    const displaySettings = {
        // Absent, undefined and any unrecognised value all resolve to media-family-first, which is
        // the arrangement every existing installation already has. That is what makes "existing
        // users are not prompted" true without a migration.
        contentPackBrowsingPreference: resolveBrowsingPreference(
            user?.Configuration as UserConfiguration | undefined
        ),
        customCss: settings.customCss() || '',
        dashboardTheme:
            settings.dashboardTheme() || defaultTheme?.id || FALLBACK_THEME_ID,
        dateTimeLocale: settings.dateTimeLocale() || 'auto',
        disableCustomCss: Boolean(settings.disableCustomCss()),
        displayMissingEpisodes:
            user?.Configuration?.DisplayMissingEpisodes ?? false,
        enableBlurHash: Boolean(settings.enableBlurhash()),
        enableFasterAnimation: Boolean(settings.enableFastFadein()),
        enableItemDetailsBanner: Boolean(settings.detailsBanner()),
        enableLibraryBackdrops: Boolean(settings.enableBackdrops()),
        enableLibraryThemeSongs: Boolean(settings.enableThemeSongs()),
        enableLibraryThemeVideos: Boolean(settings.enableThemeVideos()),
        enableRewatchingInNextUp: Boolean(settings.enableRewatchingInNextUp()),
        episodeImagesInNextUp: Boolean(
            settings.useEpisodeImagesInNextUpAndResume()
        ),
        language: settings.language() || 'auto',
        layout: layoutManager.getSavedLayout() || 'auto',
        libraryPageSize: settings.libraryPageSize(),
        maxDaysForNextUp: settings.maxDaysForNextUp(),
        screensaver: settings.screensaver() || 'none',
        screensaverTime: settings.screensaverTime(),
        backdropScreensaverInterval: settings.backdropScreensaverInterval(),
        slideshowInterval: settings.slideshowInterval(),
        localTheme: settings.themes?.local || '',
        theme:
            settings.themes?.beginEdit() ||
            defaultTheme?.id ||
            FALLBACK_THEME_ID
    };

    return {
        displaySettings,
        userSettings: settings
    };
}

interface SaveDisplaySettingsParams {
    api: ApiClient;
    newDisplaySettings: DisplaySettingsValues;
    userSettings: UserSettings;
    userId: string;
}

async function saveDisplaySettings({
    api,
    newDisplaySettings,
    userSettings,
    userId
}: SaveDisplaySettingsParams) {
    const user = await api.getUser(userId);

    if (appHost.supports(AppFeature.DisplayLanguage)) {
        userSettings.language(normalizeValue(newDisplaySettings.language));
    }
    userSettings.customCss(normalizeValue(newDisplaySettings.customCss));
    userSettings.dashboardTheme(newDisplaySettings.dashboardTheme);
    userSettings.dateTimeLocale(
        normalizeValue(newDisplaySettings.dateTimeLocale)
    );
    userSettings.disableCustomCss(newDisplaySettings.disableCustomCss);
    userSettings.enableBlurhash(newDisplaySettings.enableBlurHash);
    userSettings.enableFastFadein(newDisplaySettings.enableFasterAnimation);
    userSettings.detailsBanner(newDisplaySettings.enableItemDetailsBanner);
    userSettings.enableBackdrops(newDisplaySettings.enableLibraryBackdrops);
    userSettings.enableThemeSongs(newDisplaySettings.enableLibraryThemeSongs);
    userSettings.enableThemeVideos(newDisplaySettings.enableLibraryThemeVideos);
    userSettings.enableRewatchingInNextUp(
        newDisplaySettings.enableRewatchingInNextUp
    );
    userSettings.useEpisodeImagesInNextUpAndResume(
        newDisplaySettings.episodeImagesInNextUp
    );
    userSettings.libraryPageSize(newDisplaySettings.libraryPageSize);
    userSettings.maxDaysForNextUp(newDisplaySettings.maxDaysForNextUp);
    userSettings.screensaver(normalizeValue(newDisplaySettings.screensaver));
    userSettings.screensaverTime(newDisplaySettings.screensaverTime);
    userSettings.backdropScreensaverInterval(
        newDisplaySettings.backdropScreensaverInterval
    );
    userSettings.slideshowInterval(newDisplaySettings.slideshowInterval);
    await userSettings.saveThemes(
        newDisplaySettings.theme,
        newDisplaySettings.localTheme === 'account'
            ? ''
            : newDisplaySettings.localTheme
    );

    layoutManager.setLayout(normalizeValue(newDisplaySettings.layout));

    const promises = [themeManager.setTheme(userSettings.theme())];

    if (user.Id && user.Configuration) {
        user.Configuration.DisplayMissingEpisodes =
            newDisplaySettings.displayMissingEpisodes;
        // The whole configuration object the server last returned is sent back with one more key
        // changed, so nothing else on it is lost. Changing your own arrangement needs no
        // administrator right and no content-pack permission: this endpoint is plain `[Authorize]`.
        (
            user.Configuration as UserConfiguration
        ).ContentPackBrowsingPreference =
            newDisplaySettings.contentPackBrowsingPreference as ContentPackBrowsingPreference;
        promises.push(api.updateUserConfiguration(user.Id, user.Configuration));
    }

    await Promise.all(promises);

    /*
     * Re-read the user and publish it on the same event the sign-in path uses.
     *
     * `ApiProvider` holds the current user in React state and only replaces it on
     * `localusersignedin`. Without this, a surface bound to `user.Configuration` — the primary
     * navigation, which reads the browsing arrangement from exactly there — would keep rendering the
     * configuration as it was when the session started, and the choice the household just made would
     * not appear until the next reload.
     */
    if (user.Id) {
        const refreshed = await api.getUser(user.Id);
        events.trigger(ServerConnections, 'localusersignedin', [refreshed]);
    }
}

function normalizeValue(value: string) {
    return /^(auto|none)$/.test(value) ? '' : value;
}
