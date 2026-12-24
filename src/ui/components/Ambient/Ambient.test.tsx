// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { Ambient, AmbientLayer } from './Ambient';

let container: HTMLDivElement;
let root: Root;

const show = (page: string, src?: string) =>
    act(() =>
        root.render(
            <>
                <AmbientLayer />
                {src ? <Ambient key={page} src={src} /> : null}
            </>
        )
    );

/** From the bottom up; a page without artwork is a `none`. */
const pictures = () =>
    [...container.querySelectorAll('.rf-ambient')].map(
        (picture) => picture.getAttribute('src') ?? 'none'
    );

const endFade = (index: number) =>
    act(() => {
        const picture = container.querySelectorAll('.rf-ambient')[index];
        // jsdom has no AnimationEvent: React listens to the prefixed name there.
        for (const name of ['animationend', 'webkitAnimationEnd'])
            picture.dispatchEvent(new Event(name, { bubbles: true }));
    });

describe('the ambient layer', () => {
    beforeEach(() => {
        container = document.body.appendChild(document.createElement('div'));
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
    });

    it('draws nothing for a page that asks for nothing', () => {
        show('home');
        expect(container.innerHTML).toBe('');
    });

    it('fades from one page to the next, and then drops the last picture', () => {
        show('film', 'a.jpg');
        show('other', 'b.jpg');
        expect(pictures()).toEqual(['a.jpg', 'b.jpg']);
        endFade(1);
        expect(pictures()).toEqual(['b.jpg']);
    });

    it('keeps the last artwork under a page that has yet to name its own', () => {
        show('film', 'a.jpg');
        show('loading');
        show('other', 'b.jpg');
        expect(pictures()).toEqual(['a.jpg', 'none', 'b.jpg']);
    });

    it('goes away once it has faded out', () => {
        show('film', 'a.jpg');
        show('settings');
        expect(pictures()).toEqual(['a.jpg', 'none']);
        endFade(1);
        expect(container.innerHTML).toBe('');
    });
});
