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
    destroy?: () => void;
}

/** `protected`: its shop locked it. `unknown`: no format this reader knows. */
export type BookProblem = 'protected' | 'unknown';

export class BookError extends Error {
    constructor(readonly problem: BookProblem) {
        super(`This book cannot be opened: ${problem}`);
        this.name = 'BookError';
    }
}
