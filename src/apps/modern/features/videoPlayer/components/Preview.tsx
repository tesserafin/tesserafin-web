import React, { type CSSProperties, type FC, useEffect, useState } from 'react';

import { brokerFor } from 'lib/playbackCredentials/broker';
import { ServerConnections } from 'lib/serverConnections';
import type { TrickplayInfoDto } from 'lib/tesserafin-sdk/generated/models/trickplay-info-dto';
import type { ItemDto } from 'types/base/models/item-dto';

import { bestPreview, chapterAt, tileAt } from '../timeline';

/** How much of the screen a picture may take. */
const WIDEST = 0.2;

const CHAPTER_WIDTH = 400;

/**
 * The sheet of pictures of a moment. The browser asks for it by itself, so its address carries a
 * capability for this item alone and never the session's token; the broker keeps it from one sheet
 * to the next.
 */
function useSheet(
    item: ItemDto,
    mediaSourceId: string,
    info: TrickplayInfoDto,
    sheet: number
) {
    const [url, setUrl] = useState<string>();
    const { Id: id, ServerId: serverId } = item;

    useEffect(() => {
        let isWanted = true;
        const load = async () => {
            const client = ServerConnections.getApiClient(serverId ?? '');
            const broker = await brokerFor(
                client as Parameters<typeof brokerFor>[0]
            );
            if (!client || !broker) return;
            const playbackCapability = await broker.trickplayValue(
                id ?? '',
                mediaSourceId,
                // The route names no play session, and the server compares none.
                ''
            );
            if (isWanted)
                setUrl(
                    client.getUrl(
                        `Videos/${id}/Trickplay/${info.Width}/${sheet}.jpg`,
                        { playbackCapability, MediaSourceId: mediaSourceId }
                    )
                );
        };
        load().catch((error: unknown) => {
            console.error('[videoPlayer] no picture of this moment', error);
        });
        return () => {
            isWanted = false;
        };
    }, [id, serverId, mediaSourceId, info.Width, sheet]);

    return url;
}

const Tile: FC<{
    item: ItemDto;
    mediaSourceId: string;
    info: TrickplayInfoDto;
    position: number;
}> = ({ item, mediaSourceId, info, position }) => {
    const { sheet, x, y } = tileAt(info, position);
    const url = useSheet(item, mediaSourceId, info, sheet);
    return (
        <span
            className='rf-player-preview__tile'
            style={{
                width: info.Width,
                height: info.Height,
                backgroundImage: url && `url('${url}')`,
                backgroundPosition: `${-x}px ${-y}px`
            }}
        />
    );
};

const chapterPicture = (item: ItemDto, index: number, tag: string) =>
    ServerConnections.getApiClient(item.ServerId ?? '')?.getScaledImageUrl(
        item.Id ?? '',
        {
            maxWidth: CHAPTER_WIDTH,
            type: 'Chapter',
            index,
            tag
        }
    );

interface PreviewProps {
    item: ItemDto;
    mediaSourceId: string | undefined;
    /** From 0 to 1: where the pointer is. */
    place: number;
    /** What is there; null when the line is that of a clock, which has no pictures. */
    position: number | null;
    time: string;
}

/** What one would find there: a picture, the chapter, the time. */
export const Preview: FC<PreviewProps> = ({
    item,
    mediaSourceId,
    place,
    position,
    time
}) => {
    const found = position === null ? null : chapterAt(item.Chapters, position);
    const info =
        position === null || !mediaSourceId
            ? null
            : bestPreview(
                  item.Trickplay?.[mediaSourceId] ?? undefined,
                  window.screen.width * window.devicePixelRatio * WIDEST
              );
    const tag = found?.chapter.ImageTag;

    return (
        <output
            className='rf-player-preview'
            data-rf-slot='player-preview'
            style={{ '--_place': place } as CSSProperties}
            aria-hidden
        >
            {info && mediaSourceId && position !== null && (
                <Tile
                    item={item}
                    mediaSourceId={mediaSourceId}
                    info={info}
                    position={position}
                />
            )}
            {!info && found && tag && (
                <img
                    className='rf-player-preview__picture'
                    src={chapterPicture(item, found.index, tag)}
                    alt=''
                />
            )}
            <span className='rf-player-preview__words'>
                {found?.chapter.Name && (
                    <span className='rf-player-preview__chapter'>
                        {found.chapter.Name}
                    </span>
                )}
                <span className='rf-player-preview__time'>{time}</span>
            </span>
        </output>
    );
};
