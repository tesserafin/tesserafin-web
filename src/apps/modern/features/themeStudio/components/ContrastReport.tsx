import React from 'react';
import { measurePalette } from '../../../../../../tesserafin-design/scripts/contrast.mjs';
import type { TesserafinTokens } from 'ui/tokens/types';
import { t } from '../words';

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
                        ? t('{count} contrast checks need attention', {
                              count: failed.length
                          })
                        : t('All {count} palette contrast checks pass', {
                              count: pairs.length
                          })}
                </summary>
                <ul>
                    {pairs.map((pair) => (
                        <li key={pair.pair}>
                            {pair.passes ? t('Pass') : t('Review')} ·{' '}
                            {pair.pair} ·{' '}
                            {t('{ratio} : 1 (minimum {min} : 1)', {
                                ratio: pair.ratio,
                                min: pair.min
                            })}
                        </li>
                    ))}
                </ul>
            </details>
        );
    } catch {
        return (
            <span>
                {t(
                    'Contrast unavailable until the palette contains valid colours.'
                )}
            </span>
        );
    }
}
