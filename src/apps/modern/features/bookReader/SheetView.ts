import globalize from 'lib/globalize';

import type { Book, Place, Sheet } from './book';

export type Way = 'left' | 'right' | 'up' | 'down';

/** How large the pages can be, in parts of what fits. */
const ZOOMS = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5];
const LARGEST = ZOOMS[ZOOMS.length - 1];

/** Two pages go side by side where neither gets smaller than this for it. */
const PAIR_LOSS = 0.9;

/** How many times taller than wide the pictures are that go on downwards, as those made for a phone. */
const STRIP = 2.5;
const STRIP_WIDTH = 800;

/** How far around the pages on the screen others are kept. */
const KEPT = 4;

/** How long a page that is not drawn yet may keep the one before it on the screen. */
const PATIENCE = 400;

interface Point {
    x: number;
    y: number;
}

const wait = (delay: number) =>
    new Promise<void>((resolve) => setTimeout(resolve, delay));

const middleOf = ([one, two]: TouchList | Touch[]): Point => ({
    x: (one.clientX + two.clientX) / 2,
    y: (one.clientY + two.clientY) / 2
});

const distanceOf = ([one, two]: TouchList | Touch[]) =>
    Math.hypot(one.clientX - two.clientX, one.clientY - two.clientY);

/** In place of a picture that is damaged, or in a format this browser does not know. */
function missingSheet(): Sheet {
    const element = document.createElement('p');
    element.className = 'rf-sheets__missing';
    element.textContent = globalize.translate('BookPageMissing');
    return { element, width: 700, height: 1000 };
}

/**
 * The pages of a book made of pictures: one, or two side by side where there is room. It says `relocate`
 * as the renderers of `lib/foliate-js` do, `zoom` when the size changes, and `swipe` with the side of
 * the page that a finger asks for: the right one, when it goes to the left.
 */
export class SheetView extends HTMLElement {
    #book!: Book;
    #spread = document.createElement('div');
    #sheets = new Map<number, Promise<Sheet>>();
    #frames = new Map<Sheet, HTMLElement>();
    /** The pages that could not be loaded: asked for again when one comes back to them. */
    #missing = new Set<number>();
    /** The pages on the screen, by their place in the book. */
    #shown: number[] = [];
    #onScreen: Sheet[] = [];
    #zoom = 1;
    /** The last way to somewhere: an earlier one that ends after it changes nothing. */
    #journey = 0;
    #drawing?: ReturnType<typeof setTimeout>;
    #observer = new ResizeObserver(() => this.#onResize());

    open(book: Book) {
        this.#book = book;
        this.className = 'rf-sheets';
        // Its insides go by the direction of the book, not by that of the application.
        this.dir = 'ltr';
        this.#spread.className = 'rf-sheets__spread';
        this.append(this.#spread);
        this.#observer.observe(this);
        this.#listen();
    }

    destroy() {
        this.#journey++;
        this.#observer.disconnect();
        clearTimeout(this.#drawing);
        for (const index of [...this.#sheets.keys()]) this.#forget(index);
    }

    /** It has no document of its own: its pages are in that of the application. */
    getContents() {
        return [];
    }

    get zoom() {
        return this.#zoom;
    }

    get canGrow() {
        return this.#zoom < LARGEST;
    }

    get canShrink() {
        return this.#zoom > 1;
    }

    async goTo({ index }: Place) {
        const journey = this.#setOff();
        // The first page is a cover: the second faces the third.
        const isSecond =
            index > 1 && index % 2 === 0 && (await this.#isPair(index - 1));
        await this.#show(isSecond ? index - 1 : index, journey);
    }

    async next() {
        const next = (this.#shown.at(-1) ?? -1) + 1;
        if (next < this.#book.sections.length)
            await this.#show(next, this.#setOff());
    }

    async prev() {
        const last = (this.#shown[0] ?? 0) - 1;
        if (last < 0) return;
        const journey = this.#setOff();
        const isSecond = await this.#isPair(last - 1);
        await this.#show(isSecond ? last - 1 : last, journey);
    }

    /** The other way round, for a book that does not say how it is read. */
    turnAround() {
        this.#arrange();
    }

    /** One step larger or smaller. */
    step(way: -1 | 1) {
        const next =
            way > 0
                ? ZOOMS.find((zoom) => zoom > this.#zoom + 0.01)
                : ZOOMS.filter((zoom) => zoom < this.#zoom - 0.01).at(-1);
        if (next) this.#zoomTo(next);
    }

    /** Moves over the page. Not if it ends there. */
    pan(way: Way) {
        const isAcross = way === 'left' || way === 'right';
        const isBack = way === 'left' || way === 'up';
        const [at, seen, whole] = isAcross
            ? [this.scrollLeft, this.clientWidth, this.scrollWidth]
            : [this.scrollTop, this.clientHeight, this.scrollHeight];
        const room = isBack ? at : whole - seen - at;
        if (room < 2) return false;
        const step = Math.min(room, seen * 0.6) * (isBack ? -1 : 1);
        this.scrollBy({
            [isAcross ? 'left' : 'top']: step,
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
                ? 'instant'
                : 'smooth'
        });
        return true;
    }

    #sheet(index: number) {
        let sheet = this.#sheets.get(index);
        if (!sheet) {
            sheet = (
                this.#book.loadSheet?.(index) ?? Promise.reject(new Error())
            ).catch((error: unknown) => {
                console.warn('[bookPlayer] a page cannot be shown', error);
                this.#missing.add(index);
                return missingSheet();
            });
            this.#sheets.set(index, sheet);
        }
        return sheet;
    }

    #forget(index: number) {
        this.#sheets
            .get(index)
            ?.then((sheet) => {
                this.#frames.delete(sheet);
                sheet.destroy?.();
            })
            .catch(() => undefined);
        this.#sheets.delete(index);
    }

    /** How many pixels a unit of the first page takes when all of them fit. */
    #fit(sheets: Sheet[]) {
        const { width, height } = this.getBoundingClientRect();
        const [{ height: tall }] = sheets;
        const wide = sheets.reduce(
            (sum, sheet) => sum + (sheet.width * tall) / sheet.height,
            0
        );
        if (tall > wide * STRIP)
            // Beside it there is a scroll bar.
            return Math.min(width - 24, STRIP_WIDTH) / wide;
        return Math.min(width / wide, height / tall);
    }

    /** Whether that page and the next are shown together. */
    async #isPair(first: number) {
        if (first < 1 || first + 1 >= this.#book.sections.length) return false;
        const left = await this.#sheet(first);
        const fits = (two: Sheet) =>
            two.width < two.height &&
            this.#fit([left, two]) >= this.#fit([left]) * PAIR_LOSS;
        // Where two like this one have no room, the other is not waited for.
        return (
            left.height <= left.width * STRIP &&
            fits(left) &&
            fits(await this.#sheet(first + 1))
        );
    }

    #setOff() {
        for (const index of this.#missing) this.#forget(index);
        this.#missing.clear();
        return ++this.#journey;
    }

    async #show(first: number, journey: number) {
        if (journey !== this.#journey) return;
        const shown = (await this.#isPair(first))
            ? [first, first + 1]
            : [first];
        const sheets = await Promise.all(
            shown.map((index) => this.#sheet(index))
        );
        if (journey !== this.#journey) return;
        await Promise.race([this.#draw(sheets), wait(PATIENCE)]);
        if (journey !== this.#journey) return;

        this.#shown = shown;
        this.#onScreen = sheets;
        this.#arrange();
        this.scrollTo({
            top: 0,
            left: this.#book.dir === 'rtl' ? this.scrollWidth : 0,
            behavior: 'instant'
        });
        this.dispatchEvent(
            new CustomEvent('relocate', {
                detail: { index: first, last: shown.at(-1), range: null }
            })
        );
        this.#prepare(journey).catch(() => undefined);
    }

    /** Gets ready what is likely to be seen next, and lets go of what is far. */
    async #prepare(journey: number) {
        const [first] = this.#shown;
        const last = this.#shown.at(-1) ?? first;
        for (const index of [...this.#sheets.keys()])
            if (index < first - KEPT || index > last + KEPT)
                this.#forget(index);

        const next = last + 1;
        const { length } = this.#book.sections;
        if (next < length) {
            const pages = (await this.#isPair(next))
                ? [next, next + 1]
                : [next];
            const sheets = await Promise.all(
                pages.map((index) => this.#sheet(index))
            );
            if (journey === this.#journey) await this.#draw(sheets);
        }
        if (journey === this.#journey && first > 0) this.#sheet(first - 1);
    }

    /** How large each page is, side by side: as tall as the first. */
    #scalesOf(sheets: Sheet[]) {
        const scale = this.#fit(sheets) * this.#zoom;
        return sheets.map(({ height }) => (scale * sheets[0].height) / height);
    }

    async #draw(sheets: Sheet[]) {
        const scales = this.#scalesOf(sheets);
        await Promise.all(
            sheets.map((sheet, at) =>
                sheet.draw?.(scales[at]).catch((error: unknown) => {
                    console.warn('[bookPlayer] a page is not drawn', error);
                })
            )
        );
    }

    #frameOf(sheet: Sheet, index: number) {
        let frame = this.#frames.get(sheet);
        if (!frame) {
            frame = document.createElement('div');
            frame.className = 'rf-sheets__page';
            frame.setAttribute('role', 'group');
            frame.setAttribute(
                'aria-label',
                globalize.translate(
                    'PaginationPageLabel',
                    index + 1,
                    this.#book.sections.length
                )
            );
            frame.append(sheet.element);
            this.#frames.set(sheet, frame);
        }
        return frame;
    }

    /** Puts the pages in their places, in their size. */
    #arrange() {
        const sheets = this.#onScreen;
        if (!sheets.length) return;
        const scales = this.#scalesOf(sheets);
        const frames = sheets.map((sheet, at) => {
            const frame = this.#frameOf(sheet, this.#shown[at]);
            frame.style.width = `${Math.floor(sheet.width * scales[at])}px`;
            frame.style.height = `${Math.floor(sheet.height * scales[at])}px`;
            return frame;
        });
        // Read aloud in their order, on whichever side they are.
        this.#spread.style.flexDirection =
            this.#book.dir === 'rtl' ? 'row-reverse' : 'row';
        if (
            frames.length !== this.#spread.children.length ||
            frames.some((frame, at) => frame !== this.#spread.children[at])
        )
            this.#spread.replaceChildren(...frames);
    }

    #drawSoon() {
        clearTimeout(this.#drawing);
        this.#drawing = setTimeout(() => {
            this.#draw(this.#onScreen).catch(() => undefined);
        }, 150);
    }

    #onResize() {
        const [first] = this.#shown;
        if (first === undefined) return;
        this.#arrange();
        this.#drawSoon();
        // Turned on its side, a screen has room for two.
        const journey = this.#journey;
        this.#isPair(first)
            .then((isPair) => {
                if (journey !== this.#journey || this.#shown[0] !== first)
                    return;
                if (isPair !== this.#shown.length > 1)
                    return this.#show(first, this.#setOff());
            })
            .catch(() => undefined);
    }

    /** Changes the size, and keeps in its place what is at a point of the screen. */
    #zoomTo(zoom: number, point?: Point) {
        const next = Math.min(LARGEST, Math.max(1, zoom));
        if (next === this.#zoom) return;
        const view = this.getBoundingClientRect();
        const { x, y } = point ?? {
            x: view.left + view.width / 2,
            y: view.top + view.height / 2
        };
        const before = this.#spread.getBoundingClientRect();
        const across = (x - before.left) / before.width;
        const down = (y - before.top) / before.height;
        this.#zoom = next;
        this.#arrange();
        const after = this.#spread.getBoundingClientRect();
        this.scrollBy({
            left: after.left + across * after.width - x,
            top: after.top + down * after.height - y,
            behavior: 'instant'
        });
        this.#drawSoon();
        this.dispatchEvent(new CustomEvent('zoom'));
    }

    #listen() {
        // Two fingers on a touch pad come as this.
        this.addEventListener(
            'wheel',
            (event) => {
                if (!event.ctrlKey) return;
                event.preventDefault();
                this.#zoomTo(this.#zoom * Math.exp(-event.deltaY / 300), {
                    x: event.clientX,
                    y: event.clientY
                });
            },
            { passive: false }
        );

        let pinch: { distance: number; zoom: number } | undefined;
        let start: (Point & { canPan: boolean }) | undefined;
        let tap: (Point & { time: number }) | undefined;
        this.addEventListener(
            'touchstart',
            (event) => {
                const { touches } = event;
                if (touches.length === 2) {
                    event.preventDefault();
                    start = undefined;
                    pinch = { distance: distanceOf(touches), zoom: this.#zoom };
                } else if (touches.length === 1) {
                    const [{ clientX, clientY }] = touches;
                    start = {
                        x: clientX,
                        y: clientY,
                        canPan: this.scrollWidth > this.clientWidth + 2
                    };
                }
            },
            { passive: false }
        );
        this.addEventListener(
            'touchmove',
            (event) => {
                if (!pinch || event.touches.length !== 2) return;
                event.preventDefault();
                this.#zoomTo(
                    (pinch.zoom * distanceOf(event.touches)) / pinch.distance,
                    middleOf(event.touches)
                );
            },
            { passive: false }
        );
        this.addEventListener('touchend', (event) => {
            if (event.touches.length < 2) pinch = undefined;
            if (!start || event.touches.length) return;
            const [{ clientX: x, clientY: y }] = event.changedTouches;
            const across = x - start.x;
            const down = y - start.y;
            const { canPan } = start;
            start = undefined;
            if (
                Math.abs(across) > 50 &&
                Math.abs(across) > 2 * Math.abs(down)
            ) {
                tap = undefined;
                if (!canPan)
                    this.dispatchEvent(
                        new CustomEvent('swipe', {
                            detail: across < 0 ? 'right' : 'left'
                        })
                    );
                return;
            }
            if (Math.hypot(across, down) > 10) return;

            // Two taps in the middle: at the sides they turn two pages.
            const { left, width } = this.getBoundingClientRect();
            const place = (x - left) / width;
            const isSecond =
                tap &&
                event.timeStamp - tap.time < 350 &&
                Math.hypot(x - tap.x, y - tap.y) < 40;
            if (isSecond && place > 1 / 3 && place < 2 / 3) {
                tap = undefined;
                this.#zoomTo(this.#zoom > 1 ? 1 : 2.5, { x, y });
            } else tap = { x, y, time: event.timeStamp };
        });
    }
}

customElements.define('rf-sheets', SheetView);
