import type { BaseItemDto } from 'lib/tesserafin-sdk';
import { ImageType } from 'lib/tesserafin-sdk';

import type { ImageApiClient } from '../../home/utils/mediaCardProps';

/** The server keeps each size it makes: a few of them, whatever the size of the window. */
const WIDTHS = [320, 480, 720, 1080, 1600, 2560];

/** The address of a photo, large enough for a tile that it covers, up to the largest of the sizes. */
export const photoUrl = (
    photo: BaseItemDto,
    apiClient: ImageApiClient | undefined,
    tile: { width: number; height: number }
): string | undefined => {
    const tag = photo.ImageTags?.Primary;
    if (!apiClient || !photo.Id || !tag) return undefined;

    const covering = Math.max(
        tile.width,
        tile.height * (photo.PrimaryImageAspectRatio ?? 1)
    );
    // More than two points for each one on the screen are not seen.
    const points = covering * Math.min(2, window.devicePixelRatio || 1);
    return apiClient.getImageUrl(photo.Id, {
        type: ImageType.Primary,
        tag,
        maxWidth: WIDTHS.find((width) => width >= points) ?? WIDTHS.at(-1),
        quality: 90
    });
};
