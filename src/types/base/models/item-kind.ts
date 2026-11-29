import { BaseItemKind } from 'lib/tesserafin-sdk/generated/models/base-item-kind';

export const ItemKind = {
    ...BaseItemKind,
    Timer: 'Timer',
    SeriesTimer: 'SeriesTimer'
} as const;

export type ItemKind = (typeof ItemKind)[keyof typeof ItemKind] | undefined;
