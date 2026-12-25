/**
 * A theme manifest, version 2 (RFC-0007), as `tesserafin-design/schema/theme.schema.json` accepts
 * it. What a theme can choose about the interface is in `vocabulary.ts`.
 */

import type { TokensOverride } from 'ui/tokens/types';

import type { Chosen, VOCABULARY } from './vocabulary';

/** Every choice made: what a component reads. */
export type Presentation = Chosen<typeof VOCABULARY>;

type Partially<T> = T extends readonly unknown[]
    ? T
    : T extends object
      ? { readonly [K in keyof T]?: Partially<T[K]> }
      : T;

/** What a theme says: any part of it. */
export type ThemePresentation = Partially<Presentation>;

export type HeaderRecipe = Presentation['header'];
export type HomeRecipe = Presentation['page']['home'];
export type HomeSection = HomeRecipe['sections'][number];
export type ItemDetailsRecipe = Presentation['page']['itemDetails'];
export type ItemDetailsSection = ItemDetailsRecipe['sections'][number];
export type LibraryRecipe = Presentation['page']['library'];
export type ShelfRecipe = HomeRecipe['shelves'][keyof HomeRecipe['shelves']];

export type ThemeMode = 'light' | 'dark';

export type ThemeProfileName =
    | 'pointer'
    | 'touch'
    | 'remote'
    | 'compact'
    | 'medium'
    | 'expanded'
    | 'reducedMotion'
    | 'reducedTransparency'
    | 'lowPower';

export type ThemeAssetRole =
    | 'logo'
    | 'wordmark'
    | 'monogram'
    | 'favicon'
    | 'backdrop'
    | 'loginBackdrop'
    | 'placeholderPoster'
    | 'placeholderBackdrop';

/**
 * The texts a theme may word itself. Their limits and variables are in `textSlots.ts`, which only
 * the validator and the Theme Studio load.
 */
export type TextSlotId =
    | 'home.libraries.title'
    | 'home.continueWatching.title'
    | 'home.nextUp.title'
    | 'home.latestMedia.title'
    | 'library.suggestions.continueWatching.title'
    | 'library.suggestions.nextUp.title'
    | 'library.suggestions.upcomingEpisodes.title'
    | 'details.schedule.title'
    | 'details.overview.expand.label'
    | 'details.overview.collapse.label';

/** `slots[<slot id>][<locale>] = <template>` */
export type ThemeTextSlots = Readonly<
    Record<string, Readonly<Record<string, string>>>
>;

export interface ThemeText {
    slots?: ThemeTextSlots;
}

/** A font file the theme ships (RFC-0007 §7.3). */
export interface ThemeFont {
    family: string;
    weight?: number;
    style?: 'normal' | 'italic';
    /** The code points the file covers, as in CSS. Splits one face into subset files. */
    unicodeRange?: string;
    /** Package-relative path to a WOFF2 file. */
    file: string;
}

/** What only the Web client reads (RFC-0007 §7). */
export interface ThemeWeb {
    /** The theme's own CSS, compiled by `webSource.ts` before anything inserts it. */
    css: string;
}

export interface ThemeLineage {
    basedOn?: { id: string; version: string };
    /** Declared authoring intent. Recorded, not enforced. */
    remixable: boolean;
    attribution?: string;
}

export interface ThemeManifest {
    contractVersion: 2;
    id: string;
    version: string;
    name: string;
    description?: string;
    author: string;
    license: string;
    compatibility: {
        web?: string;
        android?: string;
        ios?: string;
        tv?: string;
    };
    modes: readonly ThemeMode[];
    profiles?: Partial<Record<ThemeProfileName, TokensOverride>>;
    assets?: Partial<Record<ThemeAssetRole, string>>;
    fonts?: readonly ThemeFont[];
    presentation?: ThemePresentation;
    text?: ThemeText;
    web?: ThemeWeb;
    lineage?: ThemeLineage;
}

/** What the app has to know of a theme it ships with, besides its stylesheet. */
export type ThemeSummary = Pick<
    ThemeManifest,
    'id' | 'name' | 'modes' | 'presentation' | 'text'
> & {
    /** The colour of its pages, in each of its modes. */
    backgrounds: Readonly<Partial<Record<ThemeMode, string>>>;
};

/** A theme ready to be on the page, whoever made it. */
export interface ShownTheme {
    /** What its rules name it by: `data-rf-theme`. */
    id: string;
    mode: ThemeMode;
    /** The colour of its pages, for the browser's own bar. */
    background: string;
    /** When its mode is the device's: the colour of its pages in either. */
    auto?: ThemeSummary['backgrounds'];
    presentation?: ThemePresentation;
    text?: ThemeTextSlots;
    /** Its stylesheet, when the application's own does not hold it. */
    css?: string;
    /** The rules for its images and fonts, which only this page has. */
    packageCss?: string;
    /** Gives its images and fonts back to the browser. */
    release?: () => void;
}

/** The contract version this build of Tesserafin Web speaks. */
export const THEME_CONTRACT_VERSION = 2 as const;
