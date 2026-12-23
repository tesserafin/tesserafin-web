// @vitest-environment jsdom
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('components/autoFocuser', () => ({ default: { autoFocus: vi.fn() } }));
vi.mock('components/viewManager/viewManager', () => ({
    default: { hideView: vi.fn() }
}));

import { setServerName } from 'utils/documentTitle';
import Page, { type PageProps } from './Page';

let container: HTMLDivElement;
let root: Root;

const show = (props: Partial<PageProps>) =>
    act(() => root.render(<Page id='page' {...props} />));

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
});
