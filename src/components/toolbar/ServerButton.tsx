import React, { FC } from 'react';

import { useApi } from 'hooks/useApi';
import { useSystemInfo } from 'hooks/useSystemInfo';

import { type Brand, HeaderBrand } from './HeaderBrand';

/** The server's name, or the product's — never a change to server data. */
const ServerButton: FC<{ brand?: Brand }> = ({ brand }) => {
    const { user } = useApi();
    const { data: systemInfo, isPending } = useSystemInfo();
    let name = '';
    // Nobody answers before one has signed in: the link has the name of the product until then.
    if (!isPending || !user) {
        name =
            brand?.label === 'product'
                ? 'Tesserafin'
                : systemInfo?.ServerName || 'Tesserafin';
    }
    return <HeaderBrand name={name} brand={brand} />;
};

export default ServerButton;
