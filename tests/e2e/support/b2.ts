import { expect, type Page } from '@playwright/test';

import { ownTheme } from '../../support/ownTheme';

import {
    itemIdByTitle,
    MOVIE_TITLE,
    PASSWORD,
    signInToApi,
    USER,
    withApi
} from './server';

export { adminUserId, BASE_URL, MOVIE_TITLE, PASSWORD, USER } from './server';

/**
 * What the specs that drive the whole app share: form factors, themes, sign-in and the ways to the
 * places they visit.
 *
 * Desktop and mobile stand on either side of MUI's `md` breakpoint (900 px), which decides between the
 * permanent sidebar and the drawer. TV is a layout, not a size: 1920x1080 alone is a desktop, see
 * `applyFormFactor`.
 */

export const VIEWPORTS = {
    desktop: { width: 1440, height: 900 },
    mobile: { width: 390, height: 844 },
    tv: { width: 1920, height: 1080 }
} as const;

export type FormFactor = keyof typeof VIEWPORTS;

/** The two shipped main themes B2 signs off. */
export const THEMES = {
    classic: 'official.classic',
    glass: 'official.glass'
} as const;

export type ThemeName = keyof typeof THEMES;

/**
 * Puts a resume position on the seeded movie through the server's own API, and returns the undo.
 *
 * Sections that re-present "the thing to continue" — Continue Watching, the Home hero — render
 * nothing on a rig where nothing is in progress, and `ci/serve-e2e.sh` seeds exactly that rig. A
 * test about those sections has to bring the state it is about, or it asserts on an empty page.
 */
export async function seedResumePosition(): Promise<() => Promise<void>> {
    const session = await signInToApi();
    const movie = await itemIdByTitle(session, MOVIE_TITLE);
    const moveTo = (PlaybackPositionTicks: number) =>
        session.api.post(`/UserItems/${movie}/UserData`, {
            params: { userId: session.userId },
            data: { PlaybackPositionTicks }
        });

    const saved = await moveTo(5_000_000);
    expect(saved.ok(), 'the resume position must be accepted').toBe(true);

    return async () => {
        await moveTo(0);
        await session.api.dispose();
    };
}

/**
 * Applies the form factor.
 *
 * FOR TV, THROUGH THE PRODUCT'S OWN SETTING, not by writing the class. `components/layoutManager`
 * owns `layout-tv` on `<html>`: it reads `appSettings.get('layout')` at boot and then ADDS or
 * REMOVES the class for every mode. Writing the class directly survives a client-side route change
 * but is wiped by the next document load, when the manager runs again and puts `layout-desktop`
 * back — so a run that reloaded would silently continue as desktop at 1920x1080 and photograph a
 * desktop layout labelled "tv". That was observed, and it is why this sets the setting instead.
 *
 * `appSettings.#getKey` gives device-scoped settings a bare key, so the storage key is `layout`.
 * The init script runs before every document, so the choice survives reloads too.
 */
export async function applyFormFactor(page: Page, factor: FormFactor) {
    await page.setViewportSize(VIEWPORTS[factor]);
    await page.addInitScript((wantTv) => {
        if (wantTv) window.localStorage.setItem('layout', 'tv');
        else window.localStorage.removeItem('layout');
    }, factor === 'tv');
    // The init script only fires on the NEXT document. If a page is already open, put the setting
    // in place now as well so a caller that applies the form factor mid-test is not a no-op.
    await page
        .evaluate((wantTv) => {
            if (wantTv) window.localStorage.setItem('layout', 'tv');
            else window.localStorage.removeItem('layout');
        }, factor === 'tv')
        .catch(() => undefined);
}

/**
 * Asserts the TV layout is genuinely live, and fails loudly if it is not.
 *
 * Every TV claim in this suite depends on it: the `remote` profile of a theme (this exact class, in
 * `src/themes/platform/themeCss.ts`), the 10-foot type and target sizes, and the TV-specific CSS in
 * `src/styles/librarybrowser.scss`. Without this check a TV test
 * that lost the layout would still pass, having proved something about desktop.
 */
export async function expectTvLayout(page: Page) {
    await expect(
        page.locator('html'),
        'the TV layout must be live — otherwise this is a desktop run at a TV resolution'
    ).toHaveClass(/layout-tv/, { timeout: 20_000 });
}

/**
 * THE SHELL IS NOT ONE SHELL.
 *
 * Under the desktop and mobile layouts the modern shell renders Home as a `tab` and the libraries
 * and Search as `link`s. Under the TV layout `components/layoutManager` selects the legacy 10-foot
 * shell, where the same destinations are `button`s. A selector written for one silently fails
 * against the other, so every navigation helper below accepts both roles rather than assuming the
 * modern shell everywhere.
 */
const HOME_NAME = /^(home|accueil)$/i;
const SEARCH_NAME = /search|rechercher/i;
const LIBRARY_NAME = /^(movies|films)$/i;

function anyRole(page: Page, name: RegExp) {
    return page
        .getByRole('tab', { name })
        .or(page.getByRole('link', { name }))
        .or(page.getByRole('button', { name }))
        .first();
}

/** The Home destination, whichever shell is live. */
export const navHome = (page: Page) => anyRole(page, HOME_NAME);
/** The Search control, whichever shell is live. */
export const navSearch = (page: Page) => anyRole(page, SEARCH_NAME);
/** Opens the seeded Movies library, which a narrow header or dock may have put under « More ». */
export async function openLibrary(page: Page) {
    const place = page
        .locator('[data-rf-slot="nav"] a')
        .filter({ hasText: LIBRARY_NAME })
        .first();
    await expect(place, 'the navigation must have the library').toBeAttached({
        timeout: 15_000
    });
    if (await place.evaluate((link) => link.matches('[inert]'))) {
        await page
            .locator('[data-rf-slot="nav"]')
            .first()
            .getByRole('button', { name: /^(more|plus)$/i })
            .click();
        await page
            .locator('[role="menuitem"], [data-rf-nav="menu"] a')
            .filter({ hasText: LIBRARY_NAME })
            .first()
            .click();
    } else {
        await place.click();
    }
    await page.waitForURL(/#\/library/, { timeout: 25_000 });
}

/**
 * The first real search result: the card's focusable link to `#/details`, in every shell (DEBT-WEB-1
 * retired the 10-foot `button.card[data-id]`). A card with actions or secondary links also carries an
 * artwork link out of the tab order (`tabindex="-1"`); that one is excluded. Activated by focus and
 * Enter, for the reason `search.spec.ts` gives: a pointer on the artwork's centre would hit the hover
 * overlay's Play button.
 */
export function searchResultCard(page: Page) {
    return page
        .locator(
            '.rf-search__results:not(:has(#rf-search-Suggestions)) a[href*="#/details"]:not([tabindex="-1"])'
        )
        .first();
}

/** The visible fields of the sign-in page. */
export const loginForm = (page: Page) => ({
    name: page.locator('#txtManualName:visible'),
    password: page.locator('#txtManualPassword:visible'),
    submit: page.locator('button[type="submit"]:visible').first()
});

/**
 * The app's loading indicator while it is on. Its element stays in the page for good.
 */
export const activeSpinner = (page: Page) =>
    page.locator('.rf-page-loading:not([hidden])');

/** Opens the app and signs in through its form, unless the browser is signed in already. */
export async function signIn(page: Page, user = USER, password = PASSWORD) {
    const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
    expect(response?.ok(), 'the server did not serve the SPA').toBeTruthy();
    const form = loginForm(page);
    await expect(form.name.or(navHome(page)).first()).toBeVisible({
        timeout: 25_000
    });
    if (page.url().includes('/login')) {
        const accepted = page.waitForResponse(
            (res) =>
                /\/users\/authenticatebyname/i.test(res.url()) &&
                res.status() < 400,
            { timeout: 15_000 }
        );
        await form.name.fill(user);
        await form.password.fill(password);
        await form.submit.click();
        await accepted;
        await page.waitForURL('**/#/home**', { timeout: 15_000 });
    }
    await expect(
        navHome(page),
        'the shell must present a Home destination after sign-in'
    ).toBeVisible({ timeout: 25_000 });
}

/**
 * Opens the seeded movie's detail page by CLIENT-SIDE navigation from the authenticated shell.
 *
 * WHY NOT `page.goto('/#/details?id=…')`. A deep-linked hash is a full document load, and in a
 * full-suite run one was observed landing on the sign-in page instead: the shell had authenticated,
 * the reload discarded the session, and the detail page rendered as `Please sign in`. That is a
 * setup step failing, not the subject of any B2 test, and it made a green run indistinguishable
 * from a red one for the wrong reason. Search-and-activate is the path a user takes anyway, it is
 * what `b2-responsive.spec.ts` already drives, and it keeps the document alive throughout.
 */
export async function openItemDetail(page: Page) {
    const searchControl = navSearch(page);
    await expect(searchControl, 'the shell must offer Search').toBeVisible({
        timeout: 25_000
    });
    await searchControl.click();
    await page.waitForURL('**/#/search**', { timeout: 15_000 });
    const field = page.locator('.rf-search__field input:visible').first();
    await expect(field).toBeVisible({ timeout: 15_000 });
    await field.fill(MOVIE_TITLE);
    const card = searchResultCard(page);
    await expect(card, 'the seeded movie must be findable').toBeVisible({
        timeout: 25_000
    });
    // Focus and Enter, for the reason `search.spec.ts` documents: the card's hover overlay
    // intercepts pointer events and its Resume button would start playback instead.
    await card.focus();
    await card.press('Enter');
    await page.waitForURL('**/#/details?id=**', { timeout: 25_000 });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({
        timeout: 25_000
    });
}

/**
 * Every path the player reads media bytes from: the file, the HLS playlists and segments, and the
 * progressive stream of its session. Subtitles and trickplay images are elsewhere, under `/Videos`.
 */
export const MEDIA_BYTES =
    /\/Playback\/Sessions\/[^/]+\/(File|Hls\/|Progressive)/i;

/**
 * The item page's primary play control, found the way a user finds it: the button in the action
 * bar whose accessible name is "Play", or "Resume" once the item has a position.
 *
 * The migrated Item Details route no longer renders the legacy `.mainDetailButtons .btnPlay`
 * (DetailActionBar.tsx renders plain buttons named by their translated label), so a class selector
 * waits for a control that is never there. The name is localized and rigs run in English or in
 * French, hence both spellings. Anchored on both ends: "Play from beginning" and "Play trailer"
 * sit in the same bar. Scoped to the action bar because cards further down the page carry play
 * overlays of their own.
 */
export function detailPlayControl(page: Page) {
    return page
        .locator('[data-detail-section="mainDetailButtons"]')
        .getByRole('button', { name: /^(Play|Resume|Lire|Reprendre)$/ });
}

/**
 * Starts playback from the item detail page and leaves the player on screen, paused.
 *
 * TWO THINGS MAKE THE NAIVE VERSION FLAKY, and both were observed against the release candidate.
 *
 * 1. THE FIXTURE IS TWO SECONDS LONG. `synthesize_fixtures` in `ci/verify-release-pair.sh` builds a
 *    2 s clip, so the player can reach `#/video`, finish, and restore the detail view before a
 *    `waitForURL` registered AFTER the click ever looks. Under the TV layout the extra layout work
 *    made that window close every time, and the log showed exactly that: `playbackstart` followed
 *    immediately by `playbackstop` and `tryRestoreView` back to `/details`. The navigation wait is
 *    therefore armed BEFORE the control is activated.
 * 2. Once there, the clip keeps running. Pausing it is what makes every later assertion — the OSD
 *    controls, the layout measurement, the accessibility scan — about a player that is still on
 *    screen rather than one that ended mid-assertion.
 *
 * The control is found by `detailPlayControl`, which see.
 */
export async function openPlayer(page: Page) {
    const play = detailPlayControl(page);
    await expect(
        play,
        'the item detail page must offer a play control'
    ).toBeVisible({ timeout: 25_000 });

    const reachedPlayer = page.waitForURL(/#\/video/, { timeout: 30_000 });
    await play.click();
    await reachedPlayer;

    await expect(
        page.locator('video'),
        'the player must reach a real video surface'
    ).toBeVisible({ timeout: 30_000 });

    // Hold the player open. `loop` is belt and braces for the case where the pause lands after the
    // clip has already ended.
    await page.evaluate(() => {
        const video = document.querySelector('video');
        if (!video) return;
        video.loop = true;
        video.pause();
    });
}

/** The theme whose tokens the page is using: its id counts only once a colour comes with it. */
export async function shownTheme(page: Page): Promise<string> {
    return page.evaluate(() => {
        const root = document.documentElement;
        const colour = getComputedStyle(root).getPropertyValue(
            '--rf-color-background'
        );
        return (colour && root.dataset.rfTheme) || '';
    });
}

/**
 * Gives whoever signs in on this page a theme of their own with this presentation, from the next
 * document on. The last one given is the one shown.
 */
export async function useOwnTheme(page: Page, presentation: unknown) {
    const users = await withApi(async ({ api }) => {
        const answer = await api.get('/Users');
        expect(answer.status(), 'GET /Users').toBe(200);
        return (await answer.json()) as { Id: string }[];
    });
    await page.addInitScript(
        (entries) => {
            for (const [key, value] of entries)
                localStorage.setItem(key, value);
        },
        ownTheme(
            presentation,
            users.map(({ Id }) => Id)
        )
    );
}

/**
 * Selects a theme the way the product persists it — the user-scoped `<userId>-appTheme` key
 * `appSettings` owns — and reloads so the theme is applied by the real boot path.
 *
 * The settled state waited on is THE THEME, not the Home tab. Waiting on the Home tab would
 * make this helper only usable on the home route, and a caller that switched theme after
 * navigating elsewhere would fail on the helper's assumption rather than on its own subject.
 */
export async function useTheme(page: Page, userId: string, theme: ThemeName) {
    await page.evaluate(
        ([key, value]) => window.localStorage.setItem(key, value),
        [`${userId}-appTheme`, THEMES[theme]] as const
    );
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect
        .poll(() => shownTheme(page), {
            timeout: 25_000,
            message: `the ${theme} theme must be shown after the reload`
        })
        .toBe(THEMES[theme]);
    // The theme can be live before the shell has rendered, and a caller that navigated
    // immediately afterwards found no Search control. The app bar's Search entry is present on
    // every route in both shells, so it is the settle condition that does not assume a route.
    await expect(
        navSearch(page),
        'the shell must have rendered after the theme reload'
    ).toBeVisible({ timeout: 25_000 });
}

export interface LayoutReport {
    /** documentElement.scrollWidth minus clientWidth. Above zero means the page scrolls sideways. */
    horizontalOverflowPx: number;
    /** Visible, interactive elements whose box lies wholly or partly outside the viewport. */
    offscreenControls: string[];
    /** Visible dialogs whose box is not fully inside the viewport. */
    clippedDialogs: string[];
}

/**
 * The responsive usability check, expressed as measurements rather than as a picture.
 *
 * A pixel snapshot fails on a font hint and passes on a control that scrolled off the right edge.
 * These three are the failures that actually make a form factor unusable: the page scrolls
 * sideways, a control cannot be reached, or a dialog is cut off. Each is read from real layout
 * boxes in the live document.
 */
export async function measureLayout(page: Page): Promise<LayoutReport> {
    return page.evaluate(() => {
        const describe = (el: Element): string => {
            const tag = el.tagName.toLowerCase();
            const id = el.id ? `#${el.id}` : '';
            const cls =
                typeof el.className === 'string' && el.className
                    ? `.${el.className.trim().split(/\s+/).slice(0, 3).join('.')}`
                    : '';
            const label =
                el.getAttribute('aria-label') ??
                (el.textContent ?? '').trim().slice(0, 30);
            return `${tag}${id}${cls}${label ? ` "${label}"` : ''}`;
        };

        const isVisible = (el: Element): boolean => {
            const style = window.getComputedStyle(el);
            if (
                style.display === 'none' ||
                style.visibility === 'hidden' ||
                style.opacity === '0'
            ) {
                return false;
            }
            const box = el.getBoundingClientRect();
            return box.width > 0 && box.height > 0;
        };

        const root = document.documentElement;
        const viewportWidth = root.clientWidth;
        const viewportHeight = root.clientHeight;

        const interactive = Array.from(
            document.querySelectorAll(
                'a[href], button, input:not([type="hidden"]), select, textarea, [role="button"], [role="tab"], [role="link"], [role="menuitem"]'
            )
        ).filter(isVisible);

        const offscreenControls: string[] = [];
        for (const el of interactive) {
            const box = el.getBoundingClientRect();
            // A control inside a scrollable region is reachable by scrolling that region, so
            // only elements outside the viewport with no scrollable ancestor count. The cheap,
            // robust form of that test: the element's own left/right edge outside the viewport
            // while no ancestor scrolls horizontally.
            const outsideX = box.right <= 0 || box.left >= viewportWidth;
            const outsideY = box.bottom <= 0 || box.top >= viewportHeight;
            if (!outsideX && !outsideY) continue;
            // What does not fit in a header or a dock is behind its « More ».
            if (el.closest('[inert]')) continue;
            let scrollableAncestor = false;
            let node: Element | null = el.parentElement;
            while (node && node !== document.body) {
                const style = window.getComputedStyle(node);
                const scrolls =
                    /(auto|scroll)/.test(style.overflowX) ||
                    /(auto|scroll)/.test(style.overflowY);
                if (scrolls && node.scrollWidth > node.clientWidth + 1) {
                    scrollableAncestor = true;
                    break;
                }
                if (scrolls && node.scrollHeight > node.clientHeight + 1) {
                    scrollableAncestor = true;
                    break;
                }
                node = node.parentElement;
            }
            // Vertical page scroll is normal; only a control off the horizontal axis, or one
            // below a page that does not scroll, is unreachable.
            const pageScrollsVertically = root.scrollHeight > root.clientHeight;
            if (outsideY && !outsideX && pageScrollsVertically) continue;
            if (!scrollableAncestor) offscreenControls.push(describe(el));
        }

        const clippedDialogs: string[] = [];
        for (const dialog of Array.from(
            document.querySelectorAll(
                '[role="dialog"], [role="alertdialog"], dialog[open]'
            )
        ).filter(isVisible)) {
            const box = dialog.getBoundingClientRect();
            if (
                box.left < -1 ||
                box.top < -1 ||
                box.right > viewportWidth + 1 ||
                box.bottom > viewportHeight + 1
            ) {
                clippedDialogs.push(
                    `${describe(dialog)} box=${Math.round(box.left)},${Math.round(box.top)} ${Math.round(box.width)}x${Math.round(box.height)} viewport=${viewportWidth}x${viewportHeight}`
                );
            }
        }

        return {
            horizontalOverflowPx: Math.max(
                0,
                root.scrollWidth - root.clientWidth
            ),
            offscreenControls: offscreenControls.slice(0, 10),
            clippedDialogs
        };
    });
}

/**
 * Reads {@link measureLayout} until two consecutive reads agree.
 *
 * Layout that is still animating is not layout. The Glass drawer slides in over ~200 ms, so a
 * single read taken the moment a link becomes visible can catch every entry still translated off
 * the left edge and report controls as unreachable that are, half a frame later, perfectly
 * reachable. Polling to a settled state is what makes the assertion about the design rather than
 * about the transition.
 */
export async function measureLayoutStable(
    page: Page,
    attempts = 12
): Promise<LayoutReport> {
    let previous = JSON.stringify(await measureLayout(page));
    for (let i = 0; i < attempts; i += 1) {
        await page.waitForTimeout(120);
        const current = await measureLayout(page);
        const serialised = JSON.stringify(current);
        if (serialised === previous) return current;
        previous = serialised;
    }
    return JSON.parse(previous) as LayoutReport;
}

export interface FocusReport {
    tag: string;
    role: string | null;
    accessibleName: string;
    /** True when the focused element paints something the eye can see as focus. */
    focusVisible: boolean;
    /** The computed properties that differ between the focused and the unfocused state. */
    focusIndicators: string[];
    outlineWidthPx: number;
    boxShadow: string;
}

/**
 * The computed properties a focus indicator can realistically be painted with, including the ones
 * the repository's own components use (`outline`) and the ones MUI uses (background, box-shadow,
 * and a pseudo-element overlay).
 */
const FOCUS_PROPERTIES = [
    'boxShadow',
    'backgroundColor',
    'backgroundImage',
    'borderColor',
    'borderWidth',
    'color',
    'textDecorationLine',
    'transform',
    'filter',
    'opacity'
] as const;

/**
 * Describes what currently has focus, including whether the focus is actually VISIBLE.
 *
 * VISIBILITY IS A DIFFERENCE, NOT A PROPERTY. Asserting a non-zero outline would call MUI's
 * background-based indicator invisible, and `theme-glass-selection.spec.ts` already establishes
 * that a background change is an accepted indicator in this codebase. Asserting `:focus-visible`
 * matches would prove only that the selector applies, not that anything was painted.
 *
 * So the focused element's computed style — including its `::before` and `::after` — is compared
 * against the SAME element with focus removed. The comparison is taken against the element itself
 * rather than a sibling, so a difference cannot be attributed to the two elements simply being
 * styled differently, and focus is restored immediately afterwards.
 *
 * A DIFFERENCE ONLY COUNTS IF IT CAN PAINT. `outline-*` is folded into one derived value first,
 * because the shell's MUI controls were observed changing `outline-offset` from `0px` to `1px`
 * while `outline-style` stayed `none` and `outline-width` stayed `0px` — a computed difference that
 * draws precisely nothing. Comparing the individual longhands would call that a visible focus
 * indicator, which is the exact false pass this gate exists to prevent.
 */
export async function describeFocus(page: Page): Promise<FocusReport> {
    return page.evaluate(
        async (properties) => {
            const el = document.activeElement as HTMLElement | null;
            if (!el || el === document.body) {
                return {
                    tag: el ? el.tagName.toLowerCase() : 'none',
                    role: null,
                    accessibleName: '',
                    focusVisible: false,
                    focusIndicators: [],
                    outlineWidthPx: 0,
                    boxShadow: 'none'
                };
            }

            /**
             * `none` unless the outline would actually be drawn. An offset or a colour on an
             * outline whose style is `none` or whose width is `0` paints nothing.
             */
            const paintedOutline = (style: CSSStyleDeclaration): string => {
                const width = Number.parseFloat(style.outlineWidth || '0') || 0;
                if (width <= 0 || style.outlineStyle === 'none') return 'none';
                return `${style.outlineWidth} ${style.outlineStyle} ${style.outlineColor} offset ${style.outlineOffset}`;
            };

            const snapshot = (): Record<string, string> => {
                const out: Record<string, string> = {};
                for (const pseudo of [null, '::before', '::after'] as const) {
                    const style = window.getComputedStyle(el, pseudo);
                    const prefix = pseudo ?? '';
                    out[`${prefix}outline`] = paintedOutline(style);
                    for (const property of properties) {
                        out[`${prefix}${property}`] = style[
                            property as keyof CSSStyleDeclaration
                        ] as string;
                    }
                    if (pseudo) out[`${prefix}content`] = style.content;
                }
                return out;
            };

            const focused = snapshot();
            // Remove focus, re-read, then put it straight back. `preventScroll` keeps the page from
            // jumping, which would change the very layout other assertions are about to measure.
            el.blur();
            const justLeft = snapshot();
            // Material says the focus with a class, which React takes away a moment later: up to a
            // second on a busy computer. And on a television a page takes back a focus that is lost.
            let focusIndicators: string[] = [];
            for (let frame = 0; frame < 60; frame++) {
                await new Promise((done) => requestAnimationFrame(done));
                const isBack = document.activeElement === el;
                const unfocused = isBack ? justLeft : snapshot();
                focusIndicators = Object.keys(focused).filter(
                    (key) => focused[key] !== unfocused[key]
                );
                if (isBack || (frame > 0 && focusIndicators.length)) break;
            }
            el.focus({ preventScroll: true });

            const outlineWidthPx =
                focused.outline === 'none'
                    ? 0
                    : Number.parseFloat(focused.outline) || 0;
            // The legacy 10-foot shell names its icon buttons with `title`, the modern shell with
            // `aria-label`, and text buttons with their content. Reading only `aria-label` reported
            // the TV app bar's controls as unnamed when the accessibility tree names them fine.
            const labelledBy = el.getAttribute('aria-labelledby');
            const labelledByText = labelledBy
                ? labelledBy
                      .split(/\s+/)
                      .map(
                          (id) => document.getElementById(id)?.textContent ?? ''
                      )
                      .join(' ')
                      .trim()
                : '';
            const name =
                (el.getAttribute('aria-label') ?? '').trim() ||
                labelledByText ||
                (el.getAttribute('title') ?? '').trim() ||
                el.innerText?.trim().slice(0, 60) ||
                '';
            return {
                tag: el.tagName.toLowerCase(),
                role: el.getAttribute('role'),
                accessibleName: name,
                focusVisible: focusIndicators.length > 0,
                focusIndicators,
                outlineWidthPx,
                boxShadow: focused.boxShadow || 'none'
            };
        },
        FOCUS_PROPERTIES as unknown as string[]
    );
}

/** Presses Tab n times and returns what held focus after each press. */
export async function tabThrough(
    page: Page,
    steps: number
): Promise<FocusReport[]> {
    const seen: FocusReport[] = [];
    for (let i = 0; i < steps; i += 1) {
        await page.keyboard.press('Tab');
        seen.push(await describeFocus(page));
    }
    return seen;
}
