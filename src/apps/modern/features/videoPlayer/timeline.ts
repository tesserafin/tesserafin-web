/** Where a film is, and what is there. Everything is in ticks but the places on the line, from 0 to 1. */
import { TICKS_PER_MINUTE, TICKS_PER_SECOND } from 'constants/time';
import type { ChapterInfo } from 'lib/tesserafin-sdk/generated/models/chapter-info';
import type { MediaSegmentDto } from 'lib/tesserafin-sdk/generated/models/media-segment-dto';
import type { TrickplayInfoDto } from 'lib/tesserafin-sdk/generated/models/trickplay-info-dto';
import datetime from 'scripts/datetime';
import type { ItemDto } from 'types/base/models/item-dto';
import type { BufferedRange } from 'types/playbackStopInfo';

export interface Played {
    position: number;
    duration: number;
    buffered: BufferedRange[];
    startedAt: number;
}

/** The line goes from here to there: the film itself, or the hours of a programme. */
export interface Span {
    /** What its beginning is, counted as the engine counts the position. */
    from: number;
    length: number;
    isClock: boolean;
}

const TICKS_PER_MS = 1e4;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

const ticksOf = (date: string | null | undefined) =>
    date ? datetime.parseISO8601Date(date).getTime() * TICKS_PER_MS : 0;

export function spanOf(played: Played, program?: ItemDto | null): Span {
    if (!program) return { from: 0, length: played.duration, isClock: false };
    const start = ticksOf(program.StartDate);
    const end = ticksOf(program.EndDate);
    return {
        from: start - played.startedAt,
        length: start && end > start ? end - start : 0,
        isClock: true
    };
}

export const placeOf = (span: Span, position: number) =>
    span.length ? clamp((position - span.from) / span.length) : 0;

export const positionAt = (span: Span, place: number) =>
    span.from + place * span.length;

export function loadedOf(span: Span, { buffered, position }: Played) {
    const range = buffered.find(({ end = 0 }) => position < end);
    return {
        from: range ? placeOf(span, range.start ?? 0) : 0,
        to: range ? placeOf(span, range.end ?? 0) : 0
    };
}

/** What a person reads there: the time since the beginning, or the time of day. */
export function timeAt(span: Span, position: number, startedAt: number) {
    if (!span.length) return '';
    return span.isClock
        ? datetime.toLocaleTimeString(
              new Date((startedAt + position) / TICKS_PER_MS),
              { hour: 'numeric', minute: '2-digit' }
          )
        : datetime.getDisplayRunningTime(Math.max(0, position));
}

export function chapterAt(
    chapters: ChapterInfo[] | null | undefined,
    position: number
) {
    const begun = (chapters ?? []).filter(
        ({ StartPositionTicks = 0 }) => StartPositionTicks <= position
    );
    const chapter = begun.at(-1);
    return chapter ? { chapter, index: begun.length - 1 } : null;
}

/** The sharpest pictures that are not wider than `maxWidth`; else the smallest there are. */
export function bestPreview(
    sizes: Record<string, TrickplayInfoDto> | undefined,
    maxWidth: number
): TrickplayInfoDto | null {
    const all = Object.values(sizes ?? {}).sort(
        (a, b) => (a.Width ?? 0) - (b.Width ?? 0)
    );
    return (
        all.filter(({ Width = 0 }) => Width <= maxWidth).at(-1) ??
        all[0] ??
        null
    );
}

/** Which sheet of pictures has this moment, and where on it. */
export function tileAt(info: TrickplayInfoDto, position: number) {
    const { Width = 0, Height = 0, TileWidth = 1, TileHeight = 1 } = info;
    const tile = Math.floor(position / TICKS_PER_MS / (info.Interval || 1));
    const onSheet = tile % (TileWidth * TileHeight);
    return {
        sheet: Math.floor(tile / (TileWidth * TileHeight)),
        x: (onSheet % TileWidth) * Width,
        y: Math.floor(onSheet / TileWidth) * Height
    };
}

/** The credits have come: an episode of some length says what follows. */
export function isNearEnd(item: ItemDto, { position, duration }: Played) {
    if (item.Type !== 'Episode' || duration < 10 * TICKS_PER_MINUTE)
        return false;
    let seconds = 30;
    if (duration >= 50 * TICKS_PER_MINUTE) seconds = 40;
    else if (duration >= 40 * TICKS_PER_MINUTE) seconds = 35;
    const left = duration - position;
    return (
        position > 0 &&
        left <= seconds * TICKS_PER_SECOND &&
        left >= 20 * TICKS_PER_SECOND
    );
}

/** Too short for a scene: the last seconds are black, or a name. */
const NOTHING = 5 * TICKS_PER_SECOND;

/** Nothing is left after this part, as after most credits. */
export const isToTheEnd = (
    { EndTicks }: MediaSegmentDto,
    { duration }: Pick<Played, 'duration'>
) => duration > 0 && EndTicks != null && EndTicks >= duration - NOTHING;
