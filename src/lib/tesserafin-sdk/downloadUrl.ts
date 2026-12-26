import type { TesserafinApi } from './client';
import { loadPlaybackCredentialsApi } from './httpApis';
import { PlaybackCapabilityScope } from './generated/models/playback-capability-scope';

/**
 * An address that serves the file of one item without a header, for a browser download or a reader
 * that asks for byte ranges itself. It carries a capability for that file alone, which lasts a day or
 * until the user signs out - never the access token.
 */
export async function getItemDownloadUrl(
    api: TesserafinApi,
    { itemId }: { itemId: string }
): Promise<string> {
    const credentials = await loadPlaybackCredentialsApi(api);
    const { data } = await credentials.mintPlaybackCapability({
        playbackCapabilityRequestDto: {
            PlaySessionId: 'download',
            ItemId: itemId,
            Scopes: [PlaybackCapabilityScope.Download]
        }
    });

    return api.getUri(`/Items/${encodeURIComponent(itemId)}/Download`, {
        playbackCapability: data.Value
    });
}
