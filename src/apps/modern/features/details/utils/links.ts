import { type DetailItem, scaledImageUrl } from '../adapters/itemDetailsApi';

/** The picture of an item in a grid or a list. */
export const primaryImageUrl = (item: DetailItem): string | undefined => {
    const tags = (item.ImageTags ?? {}) as Record<string, string>;
    if (!item.Id || !tags.Primary) return undefined;
    return scaledImageUrl(item, {
        type: 'Primary',
        tag: tags.Primary,
        maxWidth: 400
    });
};

export const itemHref = (item: DetailItem): string =>
    `#/details?id=${item.Id ?? ''}&serverId=${item.ServerId ?? ''}`;
