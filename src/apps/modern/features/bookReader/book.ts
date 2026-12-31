/** What a reader of `lib/foliate-js` makes of a file. */
export interface BookSection {
    id?: unknown;
    /** The address of the document, made for this page alone. */
    load: () => string | null | Promise<string | null>;
    unload?: () => void;
    size: number;
    /** `no`: a note or an appendix one comes to by a link only. */
    linear?: string | null;
    resolveHref?: (href: string) => string;
}

export interface Chapter {
    label?: string;
    href?: string;
    subitems?: Chapter[] | null;
}

/** A page that is a picture: of a comic, or of a PDF. */
export interface Sheet {
    element: HTMLElement;
    /** Its size, in a unit of its own. */
    width: number;
    height: number;
    /** Draws it for a size: how many pixels of the screen one of its units takes. */
    draw?: (scale: number) => Promise<void>;
    destroy?: () => void;
}

/** Where to go: a section, and the place in it. */
export interface Place {
    index: number;
    anchor?: unknown;
}

export interface Book {
    sections: BookSection[];
    toc?: Chapter[] | null;
    dir?: string | null;
    metadata?: { language?: string | string[] };
    rendition?: { layout?: string };
    resolveHref: (href: string) => Place | null | Promise<Place | undefined>;
    splitTOCHref?: (href?: string) => unknown;
    getTOCFragment?: (doc: Document, id: unknown) => Element | null;
    isExternal?: (href: string) => boolean;
    /** For a book made of pictures: each section is one, and has no document. */
    loadSheet?: (index: number) => Promise<Sheet>;
    destroy?: () => void;
}

/** The sections of a book made of pictures. */
export const sheetSections = (count: number): BookSection[] =>
    Array.from({ length: count }, (_, index) => ({
        id: index,
        load: () => null,
        size: 1
    }));

/** `protected`: its shop locked it. `password`: it asks for one. `unknown`: no format this reader knows. */
export type BookProblem = 'protected' | 'password' | 'unknown';

export class BookError extends Error {
    constructor(readonly problem: BookProblem) {
        super(`This book cannot be opened: ${problem}`);
        this.name = 'BookError';
    }
}
