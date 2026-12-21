import React from 'react';

import { PasskeysSettings } from 'apps/modern/features/passkeys/PasskeysSettings';
import LoadingComponent from 'components/loading/LoadingComponent';
import Page from 'components/Page';
import { useApi } from 'hooks/useApi';
import { usePasskeySupport } from 'hooks/usePasskeySupport';
import globalize from 'lib/globalize';

export default function UserPasskeys() {
    const { api } = useApi();
    const support = usePasskeySupport(api);

    return (
        <Page
            className='libraryPage userPreferencesPage noSecondaryNavPage'
            id='passkeysPage'
            title={globalize.translate('Passkeys')}
        >
            <div className='settingsContainer padded-left padded-right padded-bottom-page'>
                {api && support ? (
                    <PasskeysSettings api={api} support={support} />
                ) : (
                    <LoadingComponent />
                )}
            </div>
        </Page>
    );
}
