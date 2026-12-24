/** Mounts the Item Details page on a fixture item, and reads what it shows and what it asked for. */
import './mocks';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, vi } from 'vitest';

import ItemDetailsPage from '../../../src/apps/modern/features/details/components/ItemDetailsPage';
import type { ThemePresentation } from '../../../src/themes/platform/contract';
import { resolvePresentation } from '../../../src/themes/platform/resolvePresentation';
import { PresentationProvider } from '../../../src/ui/presentation/PresentationContext';
import { ITEM_DETAILS_CASES } from './cases';
import {
    type Answers,
    apiClientAnswers,
    type Call,
    calls,
    libraryApi,
    libraryApiAnswers,
    recordingApi,
    serverConnections,
    undeclared
} from './outside';

(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

vi.setConfig({ testTimeout: 30_000 });

export const KINDS = ITEM_DETAILS_CASES.map(({ id }) => id);

export interface MountOptions {
    /** Fields put over the ones of the fixture. */
    item?: Record<string, unknown>;
    user?: Record<string, unknown>;
    lists?: Record<string, unknown[]>;
    params?: Record<string, string>;
    /** API answers put over the default ones. */
    answers?: Answers;
    /** The theme's presentation. Without one, the page is mounted with no provider at all. */
    presentation?: ThemePresentation;
    /** Reads the presentation from the record the application keeps in `localStorage`. */
    fromStorage?: boolean;
}

export interface Mounted {
    view: HTMLElement;
    queryClient: QueryClient;
}

let unmount: (() => void) | undefined;

/** Removes the page. Its effects would otherwise run on into the next mount. */
export function unmountPage(): void {
    unmount?.();
    unmount = undefined;
}

/** Waits for the reads the page starts, and for the ones those start in turn. */
export async function settle(turns = 12): Promise<void> {
    for (let i = 0; i < turns; i++) {
        await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    }
}

function withPresentation(
    page: React.ReactElement,
    { presentation, fromStorage }: MountOptions
): React.ReactElement {
    if (!presentation && !fromStorage) return page;
    return (
        <PresentationProvider
            value={
                presentation && {
                    presentation: resolvePresentation({ presentation })
                }
            }
        >
            {page}
        </PresentationProvider>
    );
}

/** Mounts the page on one kind of item. It replaces the page mounted before, and its calls. */
export async function mountItem(
    kind: string,
    options: MountOptions = {}
): Promise<Mounted> {
    unmountPage();

    const fixture = ITEM_DETAILS_CASES.find(({ id }) => id === kind);
    if (!fixture) throw new Error(`no fixture for "${kind}"`);
    const answers = {
        item: { ...fixture.item, ...options.item },
        user: { ...fixture.user, ...options.user },
        lists: { ...fixture.lists, ...options.lists }
    };
    const client = recordingApi({
        ...apiClientAnswers(answers),
        ...options.answers
    });
    serverConnections.getApiClient.mockReturnValue(client);
    serverConnections.currentApiClient.mockReturnValue(client);
    libraryApi.current = recordingApi(libraryApiAnswers(answers));

    const page = withPresentation(
        <ItemDetailsPage
            searchParams={new URLSearchParams(options.params ?? fixture.params)}
        />,
        options
    );

    // No retry and no cache: a request the page makes twice has to be seen twice.
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false, gcTime: 0, staleTime: 0 } }
    });
    const view = document.body.appendChild(document.createElement('div'));
    const root = createRoot(view);
    calls.length = 0;
    await act(async () => {
        root.render(
            <QueryClientProvider client={queryClient}>
                <HashRouter>{page}</HashRouter>
            </QueryClientProvider>
        );
    });
    unmount = () => {
        act(() => root.unmount());
        view.remove();
    };
    await settle();
    // The recording widget arrives through a dynamic import, inside an effect.
    if (view.querySelector('[data-detail-section="recordingFields"]')) {
        await waitForCall('getLiveTvProgram');
    }
    return { view, queryClient };
}

async function waitForCall(target: string): Promise<void> {
    for (let i = 0; i < 400; i++) {
        if (calls.some((call) => call.target === target)) break;
        await settle(1);
    }
    await settle(2);
}

beforeEach(() => {
    localStorage.clear();
    undeclared.length = 0;
});
afterEach(() => {
    unmountPage();
    expect(undeclared, 'API members with no answer').toEqual([]);
});

const values = (view: HTMLElement, attribute: string): string[] =>
    [...view.querySelectorAll(`[${attribute}]`)].map(
        (element) => element.getAttribute(attribute) ?? ''
    );

export const sectionsOf = (view: HTMLElement) =>
    values(view, 'data-detail-section');
/** The sections with the family of the recipe each belongs to. The page's header has none. */
export const familiesOf = (view: HTMLElement) =>
    [...view.querySelectorAll<HTMLElement>('[data-detail-section]')].map(
        ({ dataset }) => ({
            name: dataset.detailSection ?? '',
            family: dataset.rfSlot
        })
    );
export const actionsOf = (view: HTMLElement) =>
    values(view, 'data-detail-action');
/** The options of each selector, the chosen one between brackets. */
export const selectorsOf = (view: HTMLElement) =>
    [
        ...view.querySelectorAll<HTMLSelectElement>(
            'select[data-detail-select]'
        )
    ].map((select) => {
        const options = [...select.options].map(({ value }) =>
            value === select.value ? `[${value}]` : value
        );
        const state = select.disabled ? ' (disabled)' : '';
        return `${select.dataset.detailSelect}: ${options.join(' ')}${state}`;
    });
export const headingsOf = (view: HTMLElement) =>
    [...view.querySelectorAll('[data-detail-heading]')].map(
        (element) => element.textContent?.trim() ?? ''
    );
export const imagesOf = (view: HTMLElement) =>
    values(view, 'data-detail-image').concat(
        view.querySelector('[data-detail-backdrop]') ? ['backdrop'] : []
    );
export const linksOf = (view: HTMLElement) =>
    [...view.querySelectorAll('a[href]')].map(
        (element) => element.getAttribute('href') ?? ''
    );

export function actionButton(view: HTMLElement, name: string): HTMLElement {
    const action = view.querySelector<HTMLElement>(
        `[data-detail-action="${name}"]`
    );
    const button =
        action?.tagName === 'BUTTON' ? action : action?.querySelector('button');
    if (!button) throw new Error(`the page does not offer "${name}"`);
    return button;
}

/** The arguments of the last call to `target`. */
export const lastCall = (target: string) =>
    calls.filter((call) => call.target === target).at(-1)?.args;

export async function click(element: Element | null): Promise<void> {
    if (!(element instanceof HTMLElement)) throw new Error('nothing to click');
    await act(async () => {
        element.focus();
        element.click();
    });
    await settle(6);
}

export function selector(view: HTMLElement, name: string): HTMLSelectElement {
    const select = view.querySelector<HTMLSelectElement>(
        `[data-detail-select="${name}"]`
    );
    if (!select) throw new Error(`the page has no selector "${name}"`);
    return select;
}

export async function choose(
    view: HTMLElement,
    name: string,
    value: string
): Promise<void> {
    const select = selector(view, name);
    await act(async () => {
        select.value = value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await settle(2);
}

/** Members that read or build something without a request. */
const NOT_REQUESTS = new Set([
    'getCurrentUserId',
    'serverId',
    'getScaledImageUrl',
    'getUrl'
]);

/** One value of a call, short enough to read: an item is its id. */
function short(value: unknown): string {
    if (value instanceof Element) return `<${value.tagName.toLowerCase()}>`;
    if (Array.isArray(value)) return `[${value.map(short).join(', ')}]`;
    if (value && typeof value === 'object') {
        if (value === document) return 'document';
        if ('getCurrentUserId' in value) return '<api client>';
        if ('Id' in value) return `<${value.Id}>`;
        const fields = Object.entries(value)
            .filter(([, field]) => field !== undefined)
            .map(([name, field]) => `${name}: ${short(field)}`);
        return `{ ${fields.join(', ')} }`;
    }
    return typeof value === 'function' ? '<function>' : JSON.stringify(value);
}

/** What the calls ask for, sorted: independent reads have no order of their own. */
export const requestsOf = (made: Call[]): string[] =>
    made
        .filter(({ target }) => !NOT_REQUESTS.has(target))
        .map(({ target, args }) => `${target}(${args.map(short).join(', ')})`)
        .sort();
