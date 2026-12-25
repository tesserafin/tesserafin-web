import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { Appearance } from 'apps/modern/features/appearance/components/Appearance';
import LoadingComponent from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import { currentSettings, UserSettings } from 'scripts/settings/userSettings';

/** `/appearance`: the theme of the person signed in, or of the one an administrator looks after. */
export default function AppearancePage() {
    const { client, user } = useApi();
    const [params] = useSearchParams();
    const userId = params.get('userId') ?? user?.Id;
    const [settings, setSettings] = useState<UserSettings>();

    useEffect(() => {
        if (!client || !user?.Id || !userId) return undefined;
        const theirs =
            userId === user.Id ? currentSettings : new UserSettings();
        let left = false;
        void Promise.resolve(
            theirs === currentSettings
                ? theirs.readTheme()
                : theirs.setUserInfo(userId, client)
        ).then(() => {
            if (!left) setSettings(theirs);
        });
        return () => {
            left = true;
        };
    }, [client, user?.Id, userId]);

    return (
        <Page
            className='libraryPage userPreferencesPage noSecondaryNavPage'
            id='appearancePage'
            title={globalize.translate('Appearance')}
        >
            <div className='padded-left padded-right padded-bottom-page'>
                {settings ? (
                    <Appearance key={userId} settings={settings} />
                ) : (
                    <LoadingComponent />
                )}
            </div>
        </Page>
    );
}
