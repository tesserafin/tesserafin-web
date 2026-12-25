import { scaledImageUrl, type DetailItem } from '../adapters/itemDetailsApi';

const tagsOf = (item: DetailItem) =>
    (item.ImageTags ?? {}) as Record<string, string | undefined>;

/** The item's own logo, else its parent's. */
export function logoUrl(item: DetailItem): string | null {
    const tags = tagsOf(item);
    if (tags.Logo) {
        return scaledImageUrl(item, { type: 'Logo', tag: tags.Logo });
    }
    if (item.ParentLogoImageTag && item.ParentLogoItemId) {
        return scaledImageUrl(
            { ...item, Id: item.ParentLogoItemId as string },
            { type: 'Logo', tag: item.ParentLogoImageTag as string }
        );
    }
    return null;
}

export function posterUrl(item: DetailItem): string | null {
    const tags = tagsOf(item);
    if (!tags.Primary) return null;
    return scaledImageUrl(item, {
        type: 'Primary',
        tag: tags.Primary,
        maxWidth: 500
    });
}

export function backdropUrl(item: DetailItem): string | null {
    const backdrops = (item.BackdropImageTags ?? []) as string[];
    if (!backdrops.length) return null;
    return scaledImageUrl(item, {
        type: 'Backdrop',
        tag: backdrops[0],
        maxWidth: 1920
    });
}
