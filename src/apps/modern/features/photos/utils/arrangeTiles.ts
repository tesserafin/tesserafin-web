/** The ways to put photos on a wall. All of them keep the photos in their order. */
export type WallArrangement = 'mosaic' | 'masonry' | 'rows';

export interface Tile {
    left: number;
    top: number;
    width: number;
    height: number;
}

export interface Wall {
    tiles: Tile[];
    height: number;
}

const GAP = 6;
/** The shape of a photo that does not say its own. */
const USUAL_RATIO = 4 / 3;
/** In a mosaic, how many photos there are at least from a large one to the next. */
const FROM_LARGE_TO_LARGE = 6;

const between = (least: number, value: number, most: number) =>
    Math.min(most, Math.max(least, value));

const lowest = (columns: number[]) => columns.indexOf(Math.min(...columns));

const columnWidth = (width: number, columns: number) =>
    (width - GAP * (columns - 1)) / columns;

/**
 * Cells of the shape of a photo, without a hole. A photo that stands takes two of them, a panorama as
 * well, and a large one four: the pictures are cut, though not much.
 */
const mosaic = (ratios: number[], width: number): Wall => {
    const count = between(2, Math.round(width / 220), 8);
    const cellWidth = columnWidth(width, count);
    const cellHeight = cellWidth / USUAL_RATIO;
    // How many cells of each column are taken. The next photo goes in the first free one.
    const taken = new Array<number>(count).fill(0);
    let sinceLarge = FROM_LARGE_TO_LARGE;

    const tiles = ratios.map((ratio) => {
        const column = lowest(taken);
        const row = taken[column];
        const hasRoom = taken[column + 1] === row;
        const isLarge =
            hasRoom && ratio >= 1 && sinceLarge >= FROM_LARGE_TO_LARGE;
        const across = isLarge || (hasRoom && ratio > 2) ? 2 : 1;
        const down = isLarge || ratio < 0.9 ? 2 : 1;

        sinceLarge = isLarge ? 1 : sinceLarge + 1;
        taken.fill(row + down, column, column + across);
        return {
            left: column * (cellWidth + GAP),
            top: row * (cellHeight + GAP),
            width: across * (cellWidth + GAP) - GAP,
            height: down * (cellHeight + GAP) - GAP
        };
    });
    return { tiles, height: Math.max(...taken) * (cellHeight + GAP) - GAP };
};

/** Columns of whole photos, each photo under the shortest one. */
const masonry = (ratios: number[], width: number): Wall => {
    const count = between(2, Math.round(width / 280), 6);
    const tileWidth = columnWidth(width, count);
    const bottoms = new Array<number>(count).fill(0);

    const tiles = ratios.map((ratio) => {
        const column = lowest(bottoms);
        const top = bottoms[column];
        const height = tileWidth / ratio;
        bottoms[column] += height + GAP;
        return {
            left: column * (tileWidth + GAP),
            top,
            width: tileWidth,
            height
        };
    });
    return { tiles, height: Math.max(...bottoms) - GAP };
};

/** Rows of whole photos, each as wide as the wall. */
const rows = (ratios: number[], width: number): Wall => {
    const usualHeight = between(110, width / 6, 320);
    const tiles: Tile[] = [];
    let top = 0;

    for (let first = 0; first < ratios.length; ) {
        let next = first;
        let across = 0;
        let height = Number.POSITIVE_INFINITY;
        while (next < ratios.length && height > usualHeight) {
            across += ratios[next++];
            height = (width - GAP * (next - first - 1)) / across;
        }
        // The last row may be short of photos.
        height = Math.min(height, usualHeight * 1.3);

        let left = 0;
        for (const ratio of ratios.slice(first, next)) {
            tiles.push({ left, top, width: ratio * height, height });
            left += ratio * height + GAP;
        }
        top += height + GAP;
        first = next;
    }
    return { tiles, height: top - GAP };
};

const ARRANGEMENTS = { mosaic, masonry, rows };

/**
 * Where each photo goes on a wall of this width. More photos at the end move none of those before
 * them, but in the last row.
 */
export const arrangeTiles = (
    arrangement: WallArrangement,
    ratios: ReadonlyArray<number | null | undefined>,
    width: number
): Wall =>
    ratios.length === 0 || width <= 0
        ? { tiles: [], height: 0 }
        : ARRANGEMENTS[arrangement](
              // Neither a thread nor a tower.
              ratios.map((ratio) => between(0.4, ratio || USUAL_RATIO, 3.5)),
              width
          );
