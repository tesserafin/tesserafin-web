import type { TesserafinApi } from './client';

/** URL for browser downloads and readers that request byte ranges themselves. */
export function getItemDownloadUrl(
    api: TesserafinApi,
    { itemId }: { itemId: string }
): string {
    return api.getUri(`/Items/${encodeURIComponent(itemId)}/Download`, {
        ApiKey: api.accessToken
    });
}
