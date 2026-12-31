import type { BaseItemDto } from 'lib/tesserafin-sdk';
import type { UserDto } from 'lib/tesserafin-sdk/generated/models';
import { slideshowInterval } from 'scripts/settings/userSettings';

/**
 * Shows photos one at a time, on the whole window: with the arrows or the finger, or by themselves once
 * the viewer starts them.
 */
export const openPhotos = async (
    photos: BaseItemDto[],
    startIndex: number,
    user: UserDto | undefined,
    isPlaying: boolean
) => {
    const { default: Slideshow } = await import(
        'components/slideshow/slideshow'
    );
    // biome-ignore lint/suspicious/noExplicitAny: it is JavaScript, where a function is a class too.
    new (Slideshow as any)({
        items: photos,
        startIndex,
        interactive: true,
        autoplay: { enabled: isPlaying, delay: slideshowInterval() * 1000 },
        user
    }).show();
};
