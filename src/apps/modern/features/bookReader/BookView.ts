import type { Book, Chapter, Place } from './book';
import { SheetView, type Way } from './SheetView';
import { SectionProgress, TOCProgress } from 'lib/foliate-js/progress.js';

/** What a book says of a page: where in its section, and how much of it the page is. */
interface Relocation {
    index: number;
    fraction?: number;
    size?: number;
    /** The last of the pages on the screen, where these are pictures. */
    last?: number;
    range: Range | null;
}

interface Renderer extends HTMLElement {
    open: (book: Book) => void;
    goTo: (place: Place) => Promise<void>;
    next: () => Promise<void>;
    prev: () => Promise<void>;
    getContents: () => { doc: Document }[];
    setStyles?: (styles: string[]) => void;
    destroy: () => void;
}

export interface Where {
    /** From 0 to 1, which is the last page. */
    progress: number;
    chapter?: Chapter;
    /** The pages on the screen, from 0, for a book that has them. */
    pages?: { first: number; last: number };
}

/** The last page of a section is still in it, however near its end. */
const LAST_OF_SECTION = 0.999;

/**
 * A book laid out in pages, in `host`. It says `relocate` with a `Where` when another page is shown, and
 * `document` with the `Document` of a section that comes, for the keys pressed in it. Of a book made of
 * pictures, it says `zoom` when their size changes.
 */
export class BookView extends EventTarget {
    readonly book: Book;
    where: Where = { progress: 0 };
    /** Where the reader was before each jump. */
    #trail: number[] = [];
    #renderer?: Renderer;
    #progress: SectionProgress;
    #chapters = new TOCProgress();
    #styles: string[] = [];
    #isDestroyed = false;
    /** The place the line is dragged to, and the way there. */
    #sought?: number;
    #seeking?: Promise<void>;
    #wished?: 'next' | 'prev';
    #turning?: Promise<void>;

    constructor(book: Book) {
        super();
        this.book = book;
        this.#progress = new SectionProgress(book.sections, 1500, 1600);
    }

    get isFixed() {
        return this.book.rendition?.layout === 'pre-paginated';
    }

    /** The documents on the screen. */
    get documents() {
        return (this.#renderer?.getContents() ?? []).map(({ doc }) => doc);
    }

    get isRightToLeft() {
        return this.book.dir === 'rtl';
    }

    /** For a comic that does not say how it is read. */
    set isRightToLeft(isRightToLeft) {
        this.book.dir = isRightToLeft ? 'rtl' : 'ltr';
        this.sheets?.turnAround();
    }

    /** The pages, where these are pictures. */
    get sheets() {
        return this.#renderer instanceof SheetView ? this.#renderer : undefined;
    }

    async open(host: HTMLElement, progress: number) {
        const chapters = this.#findChapters().catch((error: unknown) => {
            console.warn('[bookPlayer] a book without its chapters', error);
        });
        // Those of a PDF may be at its end, which has to come first.
        if (this.book.loadSheet) chapters.then(() => this.#tellChapter());
        else await chapters;

        const Pages = await this.#choosePages();
        if (this.#isDestroyed) return;

        // Not by its tag: `webcomponents.js` takes the class from an element it did not register.
        const renderer = new Pages();
        this.#renderer = renderer as unknown as Renderer;
        renderer.addEventListener('load', (event) =>
            this.#onDocument((event as CustomEvent).detail)
        );
        renderer.addEventListener('relocate', (event) =>
            this.#onRelocate((event as CustomEvent).detail)
        );
        for (const name of ['zoom', 'swipe'])
            renderer.addEventListener(name, (event) =>
                this.dispatchEvent(
                    new CustomEvent(name, {
                        detail: (event as CustomEvent).detail
                    })
                )
            );
        // Its links are in the document of the application.
        if (renderer instanceof SheetView)
            renderer.addEventListener('click', (event) =>
                this.#onClick(event, this.where.pages?.first ?? 0)
            );
        host.append(renderer);
        this.#renderer.open(this.book);
        this.#renderer.setStyles?.(this.#styles);
        await this.#show(progress);
    }

    async #findChapters() {
        const { book } = this;
        if (!book.splitTOCHref || !book.getTOCFragment) return;
        await this.#chapters.init({
            toc: book.toc ?? [],
            ids: book.sections.map(({ id }) => id),
            splitHref: book.splitTOCHref.bind(book),
            getFragment: book.getTOCFragment.bind(book)
        });
    }

    #tellChapter() {
        const { pages } = this.where;
        if (pages && !this.#isDestroyed) this.#tellPages(pages);
    }

    async #choosePages() {
        if (this.book.loadSheet) return SheetView;
        return this.isFixed
            ? (await import('lib/foliate-js/fixed-layout.js')).FixedLayout
            : (await import('lib/foliate-js/paginator.js')).Paginator;
    }

    /** How the text looks: sheets that go before those of the book, and after. */
    setStyles(before: string, after: string, scale: number) {
        this.#styles = [before, after];
        this.#renderer?.setStyles?.(this.#styles);
        // A line has as many letters, whatever their size.
        this.#renderer?.setAttribute(
            'max-inline-size',
            `${Math.round(720 * scale)}px`
        );
    }

    next() {
        return this.#turnPage('next');
    }

    previous() {
        return this.#turnPage('prev');
    }

    /** A page that is still turning would not hear of the next: one more is remembered. */
    #turnPage(way: 'next' | 'prev') {
        this.#wished = way;
        this.#turning ??= this.#turnPages().finally(() => {
            this.#turning = undefined;
        });
        return this.#turning;
    }

    async #turnPages() {
        while (this.#wished) {
            const way = this.#wished;
            this.#wished = undefined;
            await this.#renderer?.[way]();
        }
    }

    /** The page on that side: a book in Arabic goes on to the left. */
    turn(side: 'left' | 'right') {
        return (side === 'right') === this.isRightToLeft
            ? this.previous()
            : this.next();
    }

    /** Moves over a page that is larger than the screen. Not if it ends there. */
    pan(way: Way) {
        return this.sheets?.pan(way) ?? false;
    }

    /** What one reads next: further down the page, or the page after it. */
    async readOn(step: -1 | 1) {
        if (this.pan(step > 0 ? 'down' : 'up')) return;
        await (step > 0 ? this.next() : this.previous());
    }

    async goToProgress(progress: number) {
        this.#leaveTrail();
        await this.#show(progress);
    }

    /** Follows a line as it is dragged: only the last place counts. */
    seek(progress: number) {
        this.#sought = progress;
        this.#seeking ??= this.#follow().finally(() => {
            this.#seeking = undefined;
        });
        return this.#seeking;
    }

    async #follow() {
        this.#leaveTrail();
        while (this.#sought !== undefined) {
            const progress = this.#sought;
            this.#sought = undefined;
            await this.#show(progress);
        }
    }

    /** Goes to a place in the book. What is outside opens beside it, if it is of the web. */
    async goToAddress(href: string) {
        if (this.book.isExternal?.(href)) {
            if (/^https?:/i.test(href))
                window.open(href, '_blank', 'noopener,noreferrer');
            return;
        }
        const place = await this.book.resolveHref(href);
        if (!place || place.index < 0) return;
        this.#leaveTrail();
        await this.#goTo(place);
    }

    get canGoBack() {
        return this.#trail.length > 0;
    }

    async goBack() {
        const progress = this.#trail.pop();
        if (progress !== undefined) await this.#show(progress);
    }

    destroy() {
        this.#isDestroyed = true;
        // The others can only leave what they have shown.
        if (this.sheets || this.#renderer?.getContents().length)
            this.#renderer?.destroy();
        this.#renderer?.remove();
        this.book.destroy?.();
    }

    #leaveTrail() {
        const { progress } = this.where;
        if (this.#trail.at(-1) !== progress) this.#trail.push(progress);
    }

    async #show(progress: number) {
        if (this.book.loadSheet) {
            const last = this.book.sections.length - 1;
            const index = Math.round(Math.min(1, progress) * last);
            await this.#goTo({ index });
            return;
        }
        // The end is the last page of the text, not of the notes behind it.
        const last = this.#progress.sizes.findLastIndex(
            (size: number) => size > 0
        );
        const [index, anchor] =
            progress >= 1 && last >= 0
                ? [last, 1]
                : this.#progress.getSection(progress);
        await this.#goTo({ index, anchor });
    }

    async #goTo(place: Place) {
        // While a page turns, the renderer goes nowhere else.
        await this.#turning;
        await this.#renderer?.goTo(place);
    }

    #tellPages(pages: { first: number; last: number }) {
        const end = this.book.sections.length - 1;
        this.where = {
            progress: pages.last >= end ? 1 : pages.first / end,
            chapter: this.#chapters.getProgress(pages.first, null) ?? undefined,
            pages
        };
        this.dispatchEvent(new CustomEvent('relocate', { detail: this.where }));
    }

    #onRelocate({ index, fraction = 0, size = 1, last, range }: Relocation) {
        if (last !== undefined) {
            this.#tellPages({ first: index, last });
            return;
        }
        const { sizes, sizeTotal } = this.#progress;
        const before = sizes
            .slice(0, index)
            .reduce((sum: number, one: number) => sum + one, 0);
        const own = sizes[index] ?? 0;
        // Of ten pages the last begins at nine tenths, and is where the section ends.
        const place =
            size < 1 ? Math.min(LAST_OF_SECTION, fraction / (1 - size)) : 0;
        const isEnd =
            before + own * Math.min(1, fraction + size) >=
                sizeTotal * (1 - 1e-6) ||
            // Two pages side by side are told by the first.
            (this.isFixed && index >= sizes.length - 2);

        this.where = {
            progress: isEnd ? 1 : (before + own * place) / sizeTotal,
            chapter: this.#chapters.getProgress(index, range) ?? undefined
        };
        this.dispatchEvent(new CustomEvent('relocate', { detail: this.where }));
    }

    #onDocument({ doc, index }: { doc: Document; index: number }) {
        const { language } = this.book.metadata ?? {};
        const first = Array.isArray(language) ? language[0] : language;
        // Hyphens and quotation marks follow it.
        if (first) doc.documentElement.lang ||= first;
        doc.addEventListener('click', (event) => this.#onClick(event, index));
        this.dispatchEvent(new CustomEvent('document', { detail: doc }));
    }

    #onClick(event: MouseEvent, index: number) {
        // Of another window: no `instanceof` holds.
        const link = (event.target as Element | null)?.closest?.('a[href]');
        if (!link) return;
        event.preventDefault();
        const written = link.getAttribute('href') ?? '';
        const href =
            this.book.sections[index]?.resolveHref?.(written) ?? written;
        this.goToAddress(href).catch((error: unknown) => {
            console.error('[bookPlayer] a link leads nowhere', error);
        });
    }
}
