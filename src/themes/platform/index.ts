/**
 * Theme Platform v2 public surface (RFC-0007).
 *
 * Everything a caller needs to read a theme manifest, decide whether the active renderer can honour
 * it, and know what it will actually apply. Nothing here touches the DOM, MUI or the network.
 */

export type {
    HomeRecipe,
    HomeSection,
    HomeShelfDensity,
    HomeShelfRecipe,
    ItemDetailsControls,
    ItemDetailsFacts,
    ItemDetailsHero,
    ItemDetailsPeople,
    ItemDetailsRecipe,
    ItemDetailsSection,
    LibraryCardAspect,
    LibraryFilterPresentation,
    LibraryLayout,
    LibraryRecipe,
    GridContext,
    GridItemSize,
    GridPresentation,
    HeaderPresentation,
    MediaCardPresentation,
    MediaCardShape,
    ShelfLayout,
    MediaCardTitleLines,
    NavigationLabels,
    NavigationPosition,
    NavigationPresentation,
    NavigationShell,
    NavigationTabs,
    PageRecipes,
    SectionTitlePresentation,
    SurfacePresentation,
    ThemeAssetRole,
    ThemeCapability,
    PageBackdrop,
    ThemeLineage,
    ThemeManifest,
    ThemeMode,
    ThemePresentation,
    ThemeProfileName,
    ThemeRendererDeclaration,
    TextSlotId,
    ThemeText,
    ThemeTextSlots,
    ThemeTokensPartial,
    WebRendererDeclaration
} from './contract';
export {
    GRID_CONTEXTS,
    GRID_ITEM_SIZES,
    HOME_SECTIONS,
    HOME_SHELF_DENSITIES,
    ITEM_DETAILS_CONTROLS,
    ITEM_DETAILS_FACTS,
    ITEM_DETAILS_HEROES,
    ITEM_DETAILS_PEOPLE,
    ITEM_DETAILS_SECTIONS,
    LIBRARY_CARD_ASPECTS,
    LIBRARY_FILTER_PRESENTATIONS,
    LIBRARY_LAYOUTS,
    LOGIN_LAYOUTS,
    LOGIN_USERS,
    MEDIA_CARD_ASPECTS,
    MEDIA_CARD_BADGES,
    MEDIA_CARD_BORDERS,
    MEDIA_CARD_CORNERS,
    MEDIA_CARD_HOVER_EFFECTS,
    MEDIA_CARD_PROGRESS_POSITIONS,
    MEDIA_CARD_PROGRESS_STYLES,
    MEDIA_CARD_SHADOWS,
    MEDIA_CARD_SHAPES,
    HOME_SHELVES,
    SHELF_LAYOUTS,
    MEDIA_CARD_TITLE_LINES,
    MEDIA_CARD_TITLE_PLACEMENTS,
    SURFACE_BORDERS,
    SURFACE_BUTTONS,
    SURFACE_ELEVATIONS,
    SURFACE_SCROLLBARS,
    SURFACE_VARIANTS,
    NAVIGATION_LABELS,
    NAVIGATION_POSITIONS,
    NAVIGATION_SHELLS,
    NAVIGATION_TABS,
    PAGE_BACKDROPS,
    SECTION_TITLE_FAMILIES,
    SECTION_TITLE_ALIGNS,
    SECTION_TITLE_CASES,
    SECTION_TITLE_SIZES,
    SECTION_TITLE_SPACINGS,
    SECTION_TITLE_WEIGHTS,
    THEME_CAPABILITIES,
    THEME_CONTRACT_VERSION,
    WEB_RENDERER_CAPABILITIES
} from './contract';

export type {
    CapabilityFallback,
    PresentationResolution,
    ResolvedPresentation
} from './resolvePresentation';
export {
    PLATFORM_DEFAULT_PRESENTATION,
    resolvePresentation
} from './resolvePresentation';

export { getManifestForThemeId, MANIFEST_THEME_IDS } from './manifests';

export { loadAppliedPresentation } from './localPresentation';
export {
    clearAppliedPresentation,
    saveAppliedPresentation
} from './localPresentationWrite';

export type {
    ThemeValidationCode,
    ThemeValidationIssue,
    ThemeValidationResult
} from './validateManifest';
export {
    assertNoExecutableSurface,
    satisfiesLooseRange,
    validateManifest,
    validateThemePackage
} from './validateManifest';

export {
    HEADER_ACTION_LABELS,
    HEADER_BRAND_LABELS,
    HEADER_BRAND_SHOWS,
    HEADER_BRAND_SIZES,
    HEADER_DENSITIES,
    HEADER_ANCHORS,
    HEADER_SEARCH_MODES,
    HEADER_LAYOUTS,
    HEADER_NAV_STYLES,
    HEADER_OVERLAPS,
    HEADER_REST_MATERIALS,
    HEADER_SCROLLED_MATERIALS,
    HEADER_SEPARATORS,
    HEADER_SHAPES,
    PLATFORM_DEFAULT_HEADER,
    effectiveHeader,
    resolveHeader
} from './headerRecipe';
export type { ResolvedHeader } from './headerRecipe';
