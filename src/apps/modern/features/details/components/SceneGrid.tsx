import React, { type FC } from 'react';

import datetime from 'scripts/datetime';
import { MediaCard, MediaGrid } from 'ui';

import { scaledImageUrl, type DetailItem } from '../adapters/itemDetailsApi';

interface SceneGridProps {
    item: DetailItem;
    chapters: DetailItem[];
}

/** The chapters, each with its image. */
const SceneGrid: FC<SceneGridProps> = ({ item, chapters }) => (
    <MediaGrid context='chapters' minItemWidth='260px'>
        {chapters.map((chapter, index) => (
            <MediaCard
                key={`${chapter.Name}-${index}`}
                title={(chapter.Name as string) ?? ''}
                subtitle={datetime.getDisplayRunningTime(
                    chapter.StartPositionTicks as number
                )}
                imageAspect='backdrop'
                imageUrl={
                    chapter.ImageTag
                        ? scaledImageUrl(item, {
                              type: 'Chapter',
                              tag: chapter.ImageTag,
                              maxWidth: 400,
                              imageIndex: index
                          })
                        : undefined
                }
                className='itemDetailsSceneCard'
            />
        ))}
    </MediaGrid>
);

export default SceneGrid;
