/**
 * The tokens of a theme, as `tesserafin-design/schema/tokens.schema.json` accepts them. Written by hand:
 * change both together.
 */

/** Semantic color tokens for a single mode (light or dark). */
export interface TesserafinColorGroup {
    background: string;
    surface: string;
    /** Menus, dialogs, drawers: what opens over the page. Opaque, or whatever is behind shows. */
    surfaceRaised: string;
    surfaceVariant: string;
    text: string;
    textMuted: string;
    primary: string;
    onPrimary: string;
    accent: string;
    error: string;
    warning: string;
    success: string;
    focus: string;
    divider: string;
    info: string;
    onAccent: string;
    /** Darkening layer laid over artwork so text stays legible; carries its own alpha. */
    scrim: string;
    progressTrack: string;
    progressFill: string;
    scrollbarThumb: string;
    scrollbarTrack: string;
    /** Player overlay gradient colour; its alpha is the gradient's strength. */
    osdBackground: string;
    osdText: string;
}

export interface TesserafinColorTokens {
    /**
     * Optional: only present for a theme whose `theme.json#modes` includes `"light"`. A theme
     * declared dark-only (e.g. Tesserafin Glass) omits it rather than carrying an unused duplicate
     * palette — see `tesserafin-design/schema/tokens.schema.json`'s `color` definition.
     */
    light?: TesserafinColorGroup;
    dark: TesserafinColorGroup;
}

export interface TesserafinTypographyTokens {
    fontFamily: {
        base: string;
        mono?: string;
        serif: string;
    };
    fontSize: {
        xs: string;
        sm: string;
        md: string;
        lg: string;
        xl: string;
        xxl: string;
    };
    fontWeight: {
        regular: number;
        medium: number;
        bold: number;
    };
    /** Unitless CSS line heights, as strings (`"1.5"`). */
    lineHeight: {
        tight: string;
        normal: string;
        loose: string;
    };
    /** The typeface of the titles, and how it is set. */
    display: {
        fontFamily: string;
        fontWeight: number;
        /** Unitless: makes up for a face that is smaller than that of the text. */
        scale: string;
        lineHeight: string;
        letterSpacing: string;
    };
}

export interface TesserafinShapeTokens {
    radius: {
        sm: string;
        md: string;
        lg: string;
        full: string;
    };
}

export interface TesserafinSpacingTokens {
    xs: string;
    sm: string;
    md: string;
    lg: string;
    xl: string;
}

/** CSS box-shadow values on Web; other renderers translate levels to their own primitive. */
export interface TesserafinElevationTokens {
    level0: string;
    level1: string;
    level2: string;
    level3: string;
}

export interface TesserafinMotionTokens {
    duration: {
        fast: string;
        normal: string;
        slow: string;
    };
    easing: {
        standard: string;
        decelerate: string;
        accelerate: string;
    };
}

export type TesserafinDensity = 'compact' | 'comfortable' | 'spacious';

export interface TesserafinBlurTokens {
    sm: string;
    md: string;
    lg: string;
}

/** The focus ring every focusable surface draws. */
export interface TesserafinFocusTokens {
    width: string;
    offset: string;
}

export interface TesserafinSizeTokens {
    shelfItemWidth: string;
    gridItemMinWidth: string;
    progressBar: string;
    heroMaxHeight: string;
    /** Percent of the viewport height the Home hero may take (20–100). */
    heroViewportHeight: number;
}

/** CSS filter factors applied to the ambient backdrop; 1 leaves the artwork unchanged. */
export interface TesserafinEffectTokens {
    ambientStrength: number;
    ambientSaturation: number;
}

/** Full token set for one theme, matching `tesserafin-design/schema/tokens.schema.json`. */
export interface TesserafinTokens {
    color: TesserafinColorTokens;
    typography: TesserafinTypographyTokens;
    shape: TesserafinShapeTokens;
    spacing: TesserafinSpacingTokens;
    elevation: TesserafinElevationTokens;
    motion: TesserafinMotionTokens;
    density: TesserafinDensity;
    blur: TesserafinBlurTokens;
    focus: TesserafinFocusTokens;
    size: TesserafinSizeTokens;
    effect: TesserafinEffectTokens;
}

type DeepPartial<T> = {
    // An optional group is `T | undefined`, which is not an object: without `NonNullable` its keys
    // would all be required.
    [K in keyof T]?: NonNullable<T[K]> extends object
        ? DeepPartial<NonNullable<T[K]>>
        : T[K];
};

/** Any part of a set of tokens. */
export type TokensOverride = DeepPartial<TesserafinTokens>;
