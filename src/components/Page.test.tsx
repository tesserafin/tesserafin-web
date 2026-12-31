// @vitest-environment jsdom
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    onTestFinished,
    vi
} from 'vitest';

vi.mock('components/autoFocuser', () => ({ default: { autoFocus: vi.fn() } }));
vi.mock('components/viewManager/viewManager', () => ({
    default: { hideView: vi.fn() }
}));
const layout = vi.hoisted(() => ({ tv: false }));
vi.mock('components/layoutManager', () => ({ default: layout }));

import { setServerName } from 'utils/documentTitle';
import Page, { type PageProps } from './Page';

let container: HTMLDivElement;
let root: Root;

const show = ({ key, ...props }: Partial<PageProps> & { key?: string }) =>
    act(() => root.render(<Page key={key} id='page' {...props} />));

beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
    container = document.body.appendChild(document.createElement('div'));
    root = createRoot(container);
    setServerName('Living room');
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('Page', () => {
    it('names the browser tab, and follows a title that arrives later', () => {
        show({});
        expect(document.title).toBe('Living room');

        show({ title: 'A user' });
        expect(document.title).toBe('A user');
    });

    it('starts at the top, once', () => {
        show({});
        show({ title: 'A user' });
        expect(window.scrollTo).toHaveBeenCalledExactlyOnceWith(0, 0);
    });

    describe('gives the focus to its heading', () => {
        // The browser announces the first page by itself.
        beforeEach(() => show({}));

        it('when it opens, also from a link that stays on the screen', () => {
            const link = document.body.appendChild(
                document.createElement('button')
            );
            link.focus();
            show({ key: 'next', children: <h1>Movies</h1> });
            expect(document.activeElement?.textContent).toBe('Movies');
            link.remove();
        });

        it('when it has one, and again for another title', async () => {
            show({ key: 'next' });
            expect(document.activeElement).toBe(document.body);

            const said: string[] = [];
            container.addEventListener('focusin', ({ target }) =>
                said.push((target as HTMLElement).textContent)
            );
            show({ key: 'next', title: 'One', children: <h1>One</h1> });
            show({ key: 'next', title: 'Two', children: <h1>Two</h1> });
            await vi.waitFor(() => expect(said.at(-1)).toBe('Two'));
            expect(said[0]).toBe('One');
        });

        it('once nothing hides it', async () => {
            // The document of a test gives the focus to what a browser would not.
            const focus = vi
                .spyOn(HTMLElement.prototype, 'focus')
                .mockImplementation(() => {});
            const heading = <h1>Movies</h1>;
            show({ key: 'next', children: <div hidden>{heading}</div> });
            expect(document.activeElement).toBe(document.body);

            focus.mockRestore();
            show({ key: 'next', children: <div>{heading}</div> });
            await vi.waitFor(() =>
                expect(document.activeElement?.textContent).toBe('Movies')
            );
        });

        it('that is not hidden, wherever it stands among them', () => {
            const { focus } = HTMLElement.prototype;
            vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(
                function (this: HTMLElement, options) {
                    if (!this.closest('[hidden]')) focus.call(this, options);
                }
            );
            show({
                key: 'next',
                children: (
                    <>
                        <h1 hidden>Loading</h1>
                        <h1>Movies</h1>
                    </>
                )
            });
            expect(document.activeElement?.textContent).toBe('Movies');
        });

        it('unless something in it has it already', () => {
            show({
                key: 'next',
                children: (
                    <>
                        <h1>Search</h1>
                        {/* biome-ignore lint/a11y/noAutofocus: as the search has. */}
                        <input autoFocus />
                    </>
                )
            });
            expect(document.activeElement?.tagName).toBe('INPUT');
        });

        it.each(['keydown', 'pointerdown'])(
            'unless the viewer did something while it was on its way (%s)',
            async (act) => {
                const menu = document.body.appendChild(
                    document.createElement('button')
                );
                onTestFinished(() => menu.remove());
                show({ key: 'next' });
                menu.dispatchEvent(new Event(act, { bubbles: true }));
                menu.focus();
                show({ key: 'next', children: <h1>Movies</h1> });
                // The page is told of the change after this turn.
                await new Promise((resolve) => setTimeout(resolve));
                expect(document.activeElement).toBe(menu);
            }
        );

        it('not on a television', () => {
            layout.tv = true;
            show({ key: 'next', children: <h1>Movies</h1> });
            expect(document.activeElement).toBe(document.body);
            layout.tv = false;
        });
    });
});
