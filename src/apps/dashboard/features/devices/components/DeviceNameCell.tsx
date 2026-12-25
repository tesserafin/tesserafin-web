import React from 'react';

import { DeviceInfoCell } from 'apps/dashboard/features/devices/types/deviceInfoCell';

import { DeviceIcon } from './DeviceIcon';

const DeviceNameCell = ({ row, renderedCellValue }: DeviceInfoCell) => (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '1rem' }}>
        <DeviceIcon
            device={row.original}
            label={row.original.AppName}
            size='1.5em'
        />
        {renderedCellValue}
    </span>
);

export default DeviceNameCell;
