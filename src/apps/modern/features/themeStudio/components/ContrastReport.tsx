import React from 'react';
import { measurePalette } from '../../../../../../tesserafin-design/scripts/contrast.mjs';
import type { TesserafinTokens } from 'ui/tokens/types';

export function ContrastReport({
    colors
}: {
    colors: TesserafinTokens['color']['dark'];
}) {
    try {
        const pairs = measurePalette({ ...colors });
        const failed = pairs.filter((pair) => !pair.passes);
        return (
            <details className='rf-theme-studio__contrast'>
                <summary>
                    {failed.length
                        ? `${failed.length} contrast checks need attention`
                        : `All ${pairs.length} palette contrast checks pass`}
                </summary>
                <ul>
                    {pairs.map((pair) => (
                        <li key={pair.pair}>
                            {pair.passes ? 'Pass' : 'Review'} · {pair.pair} ·{' '}
                            {pair.ratio} : 1 (minimum {pair.min} : 1)
                        </li>
                    ))}
                </ul>
            </details>
        );
    } catch {
        return (
            <span>
                Contrast unavailable until the palette contains valid colours.
            </span>
        );
    }
}
