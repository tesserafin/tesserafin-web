import type { HeaderRecipe } from './contract';

/**
 * What the header draws: a narrow window keeps it simple, and only a page that opens on a large
 * picture runs under it.
 */
export const effectiveHeader = (
    header: HeaderRecipe,
    { compact, lead }: { compact: boolean; lead: boolean }
) => ({
    layout: compact ? 'start' : header.layout,
    labels: compact ? 'icons' : header.actions.labels,
    overlap: header.overlap === 'hero' && lead && !compact
});
