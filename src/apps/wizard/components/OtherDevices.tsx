import React, { lazy, Suspense } from 'react';

import globalize from 'lib/globalize';
import { getSystemApi } from 'lib/tesserafin-sdk';

import { useAnswer, wizardApi } from '../api';
import { homeAddress } from '../homeAddress';

const QrCode = lazy(() => import('ui/components/QrCode/QrCode'));

/** The address to open on a phone or a tablet, and its QR code. Shows nothing when it is not certain. */
export const OtherDevices = () => {
    const { data } = useAnswer(
        ['Address'],
        async (api) => (await getSystemApi(api).getPublicSystemInfo()).data
    );
    const address = homeAddress(wizardApi().basePath, data?.LocalAddress);

    if (!address) return null;

    return (
        <section className='wizardDevices'>
            <div>
                <h2>{globalize.translate('OtherDevicesTitle')}</h2>
                <p>{globalize.translate('OtherDevicesHelp')}</p>
                <strong>{address}</strong>
            </div>
            <Suspense>
                <QrCode
                    value={address}
                    label={globalize.translate('OtherDevicesCode', address)}
                />
            </Suspense>
        </section>
    );
};
