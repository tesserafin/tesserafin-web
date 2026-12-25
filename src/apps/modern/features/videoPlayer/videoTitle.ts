import itemHelper from 'components/itemHelper';
import datetime from 'scripts/datetime';
import type { ItemDto } from 'types/base/models/item-dto';

export interface VideoTitle {
    /** The series, the programme, the album: what it is a part of. */
    parent: string;
    name: string;
    /** Both on one line, as the window is named. */
    whole: string;
}

function yearOf(item: ItemDto): string {
    let year = item.Type === 'Movie' ? item.ProductionYear : null;
    if (!year && item.PremiereDate) {
        year = datetime.parseISO8601Date(item.PremiereDate).getFullYear();
    }
    return year && !Number.isNaN(year)
        ? ` (${datetime.toLocaleString(year, { useGrouping: false })})`
        : '';
}

export function videoTitle(item: ItemDto): VideoTitle {
    const isProgram = item.Type === 'Program';
    const parent =
        (item.EpisodeTitle || item.IsSeries
            ? item.Name
            : (item.SeriesName ?? item.Album)) ?? '';
    const own = itemHelper.getDisplayName(item, {
        includeParentInfo: !isProgram,
        includeIndexNumber: !isProgram
    }) as string | undefined;

    let name = own || parent;
    // A name taken from a "Title (Year)" folder has it already.
    const year = yearOf(item);
    if (!name.endsWith(year)) name += year;
    return own && parent
        ? { parent, name, whole: `${parent} - ${name}` }
        : { parent: '', name, whole: name };
}
