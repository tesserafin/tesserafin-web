import React, { type FC, useMemo } from 'react';
import { encode } from 'uqr';

export interface QrCodeProps {
    /** The text to encode — here, the approval address of a Quick Connect code. */
    value: string;
    /** The accessible name of the image. */
    label: string;
    className?: string;
}

/**
 * A QR code drawn as one SVG path from the module matrix `uqr` computes. Always dark modules on a
 * light quiet zone, whatever the theme: phone scanners are tuned for that contrast, and an inverted
 * code is the commonest reason a scan fails. Loaded lazily by the Quick Connect panel, so the
 * encoder never reaches a bundle that does not draw a code.
 */
export const QrCode: FC<QrCodeProps> = ({ value, label, className }) => {
    const { size, path } = useMemo(() => {
        const { size: modules, data } = encode(value, { ecc: 'M', border: 2 });
        let d = '';
        for (let y = 0; y < modules; y++) {
            for (let x = 0; x < modules; x++) {
                if (data[y][x]) d += `M${x} ${y}h1v1h-1z`;
            }
        }
        return { size: modules, path: d };
    }, [value]);

    return (
        <svg
            className={className}
            viewBox={`0 0 ${size} ${size}`}
            role='img'
            aria-label={label}
            shapeRendering='crispEdges'
            data-rf-qr-value={value}
        >
            <rect width={size} height={size} fill='#fff' />
            <path d={path} fill='#000' />
        </svg>
    );
};

export default QrCode;
