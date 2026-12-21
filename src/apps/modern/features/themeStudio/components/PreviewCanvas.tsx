import React, {
    type FC,
    useCallback,
    useEffect,
    useMemo,
    useState
} from 'react';

import { useSlotText } from 'hooks/useSlotText';

import { resolveHeader } from 'themes/platform/headerRecipe';

import { HeaderPreview } from './HeaderPreview';

import type { ResolvedPresentation } from 'themes/platform';
import { MediaCard } from 'ui/components/MediaCard/MediaCard';
import { MediaGrid } from 'ui/components/MediaGrid/MediaGrid';
import {
    MediaShelf,
    type MediaShelfProps
} from 'ui/components/MediaShelf/MediaShelf';
import { Surface } from 'ui/components/Surface/Surface';
import { SectionTitle } from 'ui/components/SectionTitle/SectionTitle';
import { Tabs } from 'ui/components/Tabs/Tabs';
import { PresentationProvider } from 'ui/presentation/PresentationContext';
import {
    getProfileAttribute,
    resolveTokensForProfiles
} from 'ui/tokens/profiles';
import {
    familiesOf,
    fontTokensOf,
    mountPackage,
    rewriteFontStack
} from 'themes/platform/packageRuntime';
import { compileWebSource } from 'themes/platform/webSource';
import { toCustomProperties } from 'ui/tokens/projectTokens';

import { toRenderedHomeSections } from 'apps/modern/features/home/utils/homeRecipe';
import { LoginView } from 'apps/modern/features/login/LoginView';

import type { ThemeDraft } from '../draftFormat';
import {
    PREVIEW_DETAIL,
    PREVIEW_HERO_ITEM,
    PREVIEW_HOME_SHELVES,
    PREVIEW_LIBRARY_FILTERS,
    PREVIEW_LIBRARY_ITEMS,
    PREVIEW_LOGIN_USERS,
    PREVIEW_NAV_ITEMS
} from '../fixtures';

import './PreviewCanvas.scss';

/** Where the preview's copy of the draft CSS is scoped. */
const PREVIEW_SCOPE = '[data-rf-studio-preview]';

export type PreviewProfile = 'pointer' | 'touch' | 'remote';
export type PreviewSurface = 'home' | 'library' | 'itemDetails' | 'login';

export interface PreviewCanvasProps {
    draft: ThemeDraft;
    presentation: ResolvedPresentation;
    profile: PreviewProfile;
    mode: 'light' | 'dark';
    reducedMotion: boolean;
    reducedTransparency: boolean;
    surface: PreviewSurface;
}

/** Viewport widths the three interaction profiles are previewed at. */
const PROFILE_WIDTH: Record<PreviewProfile, string> = {
    pointer: '100%',
    touch: '390px',
    remote: '100%'
};

/**
 * Renders the synthetic fixtures under a draft's tokens.
 *
 * ## How the preview is actually themed
 *
 * The draft's tokens are projected to `--rf-*` custom properties and written as **inline styles on
 * this container**, not on `<html>`. Custom properties inherit, so every `src/ui` primitive inside
 * resolves its `var(--rf-*)` against the draft while the surrounding Studio chrome keeps the app's
 * real theme. That is what makes the preview live and side-effect-free at the same time: nothing
 * outside this element changes, and no Apply has happened.
 *
 * Profile and mode resolution goes through `ui/tokens/profiles.ts` — the same cascade the running
 * app uses — rather than a preview-only approximation. A preview that resolved profiles its own way
 * would be a picture of a theme that does not exist.
 *
 * The primitives are the real `MediaCard`, `MediaShelf`, `MediaGrid`, `Surface` and `Tabs`, not
 * look-alikes. A mock preview would be exactly the "decorative fake" this feature is required not
 * to be: it would drift from the app and would keep looking right after the app stopped matching.
 */
export const PreviewCanvas: FC<PreviewCanvasProps> = ({
    draft,
    presentation,
    profile,
    mode,
    reducedMotion,
    reducedTransparency,
    surface
}) => {
    const activeProfiles = useMemo(
        () => ({
            remote: profile === 'remote',
            reducedTransparency,
            reducedMotion,
            lowPower: false
        }),
        [profile, reducedTransparency, reducedMotion]
    );

    // The draft's fonts, under their registered names. None on the sign-in surface, which is
    // protected in the real app: there the declared names resolve to nothing, as they do here.
    const families = useMemo(
        () =>
            surface === 'login'
                ? new Map<string, string>()
                : familiesOf(draft.manifest.id, draft.manifest, draft.files),
        [draft.manifest, draft.files, surface]
    );

    const style = useMemo(() => {
        const resolved = resolveTokensForProfiles(draft.tokens, activeProfiles);
        const properties = toCustomProperties(resolved, mode);
        for (const [name, stack] of Object.entries(fontTokensOf(properties))) {
            properties[name] = rewriteFontStack(stack, families);
        }
        return properties as React.CSSProperties;
    }, [draft.tokens, activeProfiles, mode, families]);

    // The draft's images and fonts, mounted for the preview and released with it.
    const [packageCss, setPackageCss] = useState('');
    useEffect(() => {
        if (surface === 'login') {
            setPackageCss('');
            return undefined;
        }
        const mounted = mountPackage(
            draft.manifest.id,
            draft.manifest,
            draft.files,
            PREVIEW_SCOPE
        );
        setPackageCss(mounted.css);
        return () => mounted.dispose();
    }, [draft.manifest, draft.files, surface]);

    /*
     * The recipe's own density, not a two-value approximation of it: `MediaShelf` speaks the full
     * `compact | comfortable | spacious` vocabulary, and clamping `spacious` here would have made
     * the Studio's density control look inert in its own preview.
     *
     * `MediaGrid` (the library surface) still has only two densities, so `spacious` maps to
     * `comfortable` there — the library recipe is not bound yet, and widening a second primitive is
     * not this change's business.
     */
    const { shelfDensity: density, shelves } = presentation.page.home;
    const gridDensity = density === 'compact' ? 'compact' : 'comfortable';

    // The SAME function the live Home route calls, deliberately. A preview that ordered sections
    // its own way would be a picture of a Home that does not exist.
    const homeSections = toRenderedHomeSections(
        presentation.page.home.sections
    );

    // Built once, above the layout branch — the same construction the live route uses, and the
    // reason grid and shelf preview the same set of cards at the same aspect.
    /*
     * The primitives below read the presentation from context, like everywhere else in the app.
     * Without this provider they read the APPLIED theme's — the preview then showed a draft's tokens
     * with the live theme's cards, tabs and headings, and a recipe edit could look inert here while
     * working after Apply. `value` is the provider's documented escape hatch for a nested,
     * local presentation: it never repaints the document behind it.
     */
    const textSlots = draft.manifest.text?.slots;
    const context = useMemo(
        // THEME-A2: the draft's text slots, the only layer the preview has.
        () => ({
            presentation,
            fallbacks: [],
            activatable: true,
            text: [textSlots]
        }),
        [presentation, textSlots]
    );

    // The draft's own CSS, scoped to this preview. Not on the sign-in surface: the real sign-in
    // page is protected and never receives theme CSS, and the preview must not suggest otherwise.
    const source = draft.manifest.renderers?.web?.source;
    const sourceCss = useMemo(() => {
        if (source?.kind !== 'css' || surface === 'login') return '';
        const result = compileWebSource(source.css, PREVIEW_SCOPE, {
            families
        });
        return result.ok ? result.css : '';
    }, [source, surface, families]);

    const libraryCards = PREVIEW_LIBRARY_ITEMS.map((item) => (
        <MediaCard
            key={item.id}
            title={item.title}
            subtitle={item.subtitle}
            imageAspect={presentation.page.library.cardAspect}
            placeholderIcon={
                <span aria-hidden='true'>{item.title.charAt(0)}</span>
            }
        />
    ));

    return (
        <PresentationProvider value={context}>
            <div
                className={`rf-studio-preview rf-studio-preview--${profile}`}
                style={{ ...style, maxWidth: PROFILE_WIDTH[profile] }}
                data-rf-theme={draft.basedOn.id}
                data-rf-mode={mode}
                data-rf-profile={getProfileAttribute(activeProfiles)}
                data-rf-reduced-motion={reducedMotion ? 'true' : undefined}
                data-rf-studio-preview=''
                data-testid='theme-studio-preview'
            >
                {(sourceCss || packageCss) && (
                    <style>{packageCss + sourceCss}</style>
                )}
                <nav
                    className={`rf-studio-preview__nav rf-studio-preview__nav--${presentation.navigation.shell}`}
                    aria-label='Preview navigation'
                >
                    {PREVIEW_NAV_ITEMS.map((navItem, index) => (
                        <span
                            key={navItem.id}
                            className='rf-studio-preview__nav-item'
                            data-active={index === 0 ? 'true' : undefined}
                        >
                            {presentation.navigation.labels === 'never'
                                ? navItem.label.charAt(0)
                                : navItem.label}
                        </span>
                    ))}
                </nav>

                <HeaderPreview
                    compact={profile === 'touch'}
                    header={resolveHeader(
                        presentation.header,
                        presentation.surface.variant
                    )}
                />

                <div className='rf-studio-preview__body'>
                    {surface === 'home' && (
                        <div
                            data-testid='theme-studio-preview-home'
                            className='rf-studio-preview__home'
                        >
                            {homeSections.map((section) => {
                                if (section === 'hero') {
                                    return (
                                        <div
                                            key='hero'
                                            className='rf-studio-preview__home-hero'
                                            data-rf-preview-section='hero'
                                        >
                                            <span className='rf-studio-preview__title'>
                                                {PREVIEW_HERO_ITEM.title}
                                            </span>
                                            <span className='rf-studio-preview__tagline'>
                                                {PREVIEW_HERO_ITEM.subtitle}
                                            </span>
                                        </div>
                                    );
                                }

                                const shelf = PREVIEW_HOME_SHELVES[section];
                                return (
                                    <div
                                        key={section}
                                        data-rf-preview-section={section}
                                    >
                                        <PreviewShelf
                                            section={section}
                                            density={density}
                                            layout={shelves[section]?.layout}
                                        >
                                            {shelf.items.map((item) => (
                                                <MediaCard
                                                    key={item.id}
                                                    title={item.title}
                                                    shape={
                                                        shelves[section]?.shape
                                                    }
                                                    subtitle={item.subtitle}
                                                    imageAspect={
                                                        presentation.mediaCard
                                                            .imageAspect
                                                    }
                                                    progressPercent={
                                                        presentation.mediaCard
                                                            .progressStyle ===
                                                        'bar'
                                                            ? item.progressPercent
                                                            : undefined
                                                    }
                                                    placeholderIcon={
                                                        <span aria-hidden='true'>
                                                            {item.title.charAt(
                                                                0
                                                            )}
                                                        </span>
                                                    }
                                                />
                                            ))}
                                        </PreviewShelf>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {surface === 'library' && (
                        <div
                            data-testid='theme-studio-preview-library'
                            data-rf-library-layout={
                                presentation.page.library.layout
                            }
                            data-rf-library-card-aspect={
                                presentation.page.library.cardAspect
                            }
                            data-rf-library-filters={
                                presentation.page.library.filters
                            }
                        >
                            <Tabs
                                items={[
                                    { id: 'browse', label: 'Browse' },
                                    { id: 'collections', label: 'Collections' },
                                    { id: 'genres', label: 'Genres' }
                                ]}
                                value={0}
                                onChange={noop}
                                aria-label='Preview library sections'
                            />

                            {/*
                             * The filter placement, as a still life: the live route's controls behind a
                             * single trigger, or laid out in the bar. Deliberately NOT a mounted
                             * `FilterDrawer` — the preview is a picture, and an openable dialog inside
                             * it would be a second, interactive copy of a control whose real behaviour
                             * (focus, Escape, query invariance) is asserted on the route itself.
                             */}
                            <div className='rf-studio-preview__library-filters'>
                                {presentation.page.library.filters ===
                                'drawer' ? (
                                    <span className='rf-studio-preview__filter-chip'>
                                        Filters
                                    </span>
                                ) : (
                                    PREVIEW_LIBRARY_FILTERS.map((filter) => (
                                        <span
                                            key={filter}
                                            className='rf-studio-preview__filter-chip'
                                        >
                                            {filter}
                                        </span>
                                    ))
                                )}
                            </div>

                            {presentation.page.library.layout === 'shelf' ? (
                                <MediaShelf
                                    title='Preview library items'
                                    density={density}
                                >
                                    {libraryCards}
                                </MediaShelf>
                            ) : (
                                <MediaGrid
                                    context='library'
                                    density={gridDensity}
                                    aria-label='Preview library items'
                                >
                                    {libraryCards}
                                </MediaGrid>
                            )}
                        </div>
                    )}

                    {surface === 'login' && (
                        <div
                            className='rf-studio-preview__login'
                            data-rf-preview-login
                        >
                            <LoginView
                                users={[...PREVIEW_LOGIN_USERS]}
                                onSignIn={noop}
                                rememberDefault
                                onForgotPassword={noop}
                                onSelectServer={noop}
                            />
                        </div>
                    )}

                    {surface === 'itemDetails' && (
                        <div className='rf-studio-preview__detail'>
                            <Surface
                                variant={presentation.surface.variant}
                                className='rf-studio-preview__hero'
                            >
                                <h2 className='rf-studio-preview__title'>
                                    {PREVIEW_DETAIL.title}
                                </h2>
                                <p className='rf-studio-preview__tagline'>
                                    {PREVIEW_DETAIL.tagline}
                                </p>
                                <p className='rf-studio-preview__overview'>
                                    {PREVIEW_DETAIL.overview}
                                </p>
                                <PreviewOverviewToggle />
                            </Surface>
                            <Surface
                                variant={presentation.surface.variant}
                                className='rf-studio-preview__facts'
                            >
                                <dl
                                    data-rf-facts={
                                        presentation.page.itemDetails.facts
                                    }
                                >
                                    {PREVIEW_DETAIL.facts.map((fact) => (
                                        <div
                                            key={fact.label}
                                            className='rf-studio-preview__fact'
                                        >
                                            <dt>{fact.label}</dt>
                                            <dd>{fact.value}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </Surface>
                            <section className='rf-studio-preview__detail-section'>
                                <SectionTitle className='rf-studio-preview__section-title'>
                                    Cast
                                </SectionTitle>
                                <MediaGrid
                                    context='people'
                                    aria-label='Preview cast'
                                >
                                    {PREVIEW_DETAIL.cast.map((person) => (
                                        <MediaCard
                                            key={person.id}
                                            title={person.name}
                                            subtitle={person.role}
                                            imageAspect='poster'
                                            placeholderIcon={
                                                <span aria-hidden='true'>
                                                    {person.name.charAt(0)}
                                                </span>
                                            }
                                        />
                                    ))}
                                </MediaGrid>
                            </section>
                        </div>
                    )}
                </div>
            </div>
        </PresentationProvider>
    );
};

/**
 * A Home shelf whose heading is resolved exactly as Home resolves it (`useSlotText`, same slot, same
 * key), from the draft's text slots — so a text edit is visible here before Apply. The sample library
 * name stands in for a real one.
 */
const HOME_SHELF_TEXT = {
    continueWatching: ['home.continueWatching.title', 'HeaderContinueWatching'],
    nextUp: ['home.nextUp.title', 'NextUp'],
    latestMedia: ['home.latestMedia.title', 'LatestFromLibrary'],
    libraries: ['home.libraries.title', 'HeaderMyMedia']
} as const;
const SAMPLE_LIBRARY = { libraryName: 'Films' };

const PreviewShelf: FC<{
    section: keyof typeof HOME_SHELF_TEXT;
    density: MediaShelfProps['density'];
    layout: MediaShelfProps['layout'];
    children: React.ReactNode;
}> = ({ section, density, layout, children }) => {
    const [slot, key] = HOME_SHELF_TEXT[section];
    const title = useSlotText(
        slot,
        key,
        section === 'latestMedia' ? SAMPLE_LIBRARY : undefined
    );
    return (
        <MediaShelf
            title={title.text}
            titleLang={title.langAttribute}
            density={density}
            layout={layout}
        >
            {children}
        </MediaShelf>
    );
};

/** The synopsis toggle's two labels, as the details page resolves them. */
const PreviewOverviewToggle: FC = () => {
    const [expanded, setExpanded] = useState(false);
    const expand = useSlotText(
        'details.overview.expand.label',
        'ShowMore',
        undefined,
        'action'
    );
    const collapse = useSlotText(
        'details.overview.collapse.label',
        'ShowLess',
        undefined,
        'action'
    );
    const label = expanded ? collapse : expand;
    const toggle = useCallback(() => setExpanded((open) => !open), []);
    return (
        <button
            type='button'
            className='rf-studio-preview__overview-toggle'
            onClick={toggle}
            lang={label.langAttribute}
        >
            {label.text}
        </button>
    );
};

/**
 * The preview's tab strip and sign-in page are still lifes, not controls — the surface selector
 * above drives them, and the sign-in page signs nobody in.
 */
function noop() {
    /* intentionally empty */
}

export default PreviewCanvas;
