import type { DeviceInfoDto } from 'lib/tesserafin-sdk/generated/models/device-info-dto';
import type { SessionInfoDto } from 'lib/tesserafin-sdk/generated/models/session-info-dto';
import React, { type FC } from 'react';

import { getDeviceIcon } from 'utils/image';

interface DeviceIconProps {
    device: DeviceInfoDto | SessionInfoDto;
    label?: string | null;
    size: string;
}

/** What a device is. Our pictures are shapes, in the colour of the text; its own is as it comes. */
export const DeviceIcon: FC<DeviceIconProps> = ({ device, label, size }) => {
    const url = getDeviceIcon(device);
    const box = { flex: 'none', width: size, height: size };
    if (/^https?:/.test(url))
        return (
            <img
                src={url}
                alt={label ?? ''}
                style={{ ...box, objectFit: 'contain' }}
            />
        );
    return (
        <span
            role='img'
            aria-label={label ?? undefined}
            aria-hidden={label ? undefined : true}
            style={{
                ...box,
                display: 'inline-block',
                verticalAlign: 'middle',
                background: 'currentcolor',
                mask: `url("${url}") center / contain no-repeat`
            }}
        />
    );
};
