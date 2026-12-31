import type { Book } from './book';

/**
 * A book is a small web site by somebody else, and its pages are of the origin of the application: a
 * script in one could act as the reader does. So none runs, and nothing is fetched from outside, which
 * would tell somebody who reads what, and when.
 */
const POLICY = [
    "default-src 'none'",
    'img-src blob: data:',
    'media-src blob: data:',
    'font-src blob: data:',
    "style-src blob: data: 'unsafe-inline'"
].join('; ');

/** What the policy would come too late for, or does not speak of. */
const UNWANTED = [
    'script',
    'iframe',
    'frame',
    'frameset',
    'object',
    'embed',
    'applet',
    'base',
    'meta[http-equiv]',
    'meta[charset]',
    'link:not([rel~="stylesheet" i])'
].join(',');

const HTML = 'text/html';
const XHTML = 'application/xhtml+xml';
const SVG = 'image/svg+xml';
const XHTML_NAMESPACE = 'http://www.w3.org/1999/xhtml';

const isScriptAddress = (name: string, value: string) =>
    /(^|:)(href|src|action|formaction)$/i.test(name) &&
    // biome-ignore lint/suspicious/noControlCharactersInRegex: browsers skip them in an address.
    /^(javascript|vbscript):/i.test(value.replace(/[\u0000-\u0020]/g, ''));

const parse = (source: string, type: string) =>
    new DOMParser().parseFromString(source, type as DOMParserSupportedType);

/** A page that is one drawing, in a document that can carry the policy. */
function wrapDrawing(drawing: Document) {
    const page = parse(
        `<html xmlns="${XHTML_NAMESPACE}"><head></head><body style="margin:0"></body></html>`,
        XHTML
    );
    const [, , width, height] =
        drawing.documentElement.getAttribute('viewBox')?.split(/[\s,]+/) ?? [];
    if (width && height) {
        const viewport = page.createElementNS(XHTML_NAMESPACE, 'meta');
        viewport.setAttribute('name', 'viewport');
        viewport.setAttribute('content', `width=${width}, height=${height}`);
        page.head.append(viewport);
    }
    page.body.append(page.importNode(drawing.documentElement, true));
    return page;
}

/** The document of a section without what could act, and the type it has now. */
export function guardDocument(source: string, type: string) {
    let kind = type.split(';')[0].trim().toLowerCase();
    let page = parse(source, kind === SVG || kind === XHTML ? kind : HTML);
    if (kind === SVG && !page.querySelector('parsererror')) {
        page = wrapDrawing(page);
        kind = XHTML;
    } else if (
        kind !== XHTML ||
        page.querySelector('parsererror') ||
        page.documentElement.namespaceURI !== XHTML_NAMESPACE
    ) {
        page = parse(source, HTML);
        kind = HTML;
    }

    for (const element of page.querySelectorAll(UNWANTED)) element.remove();
    for (const element of page.querySelectorAll('*')) {
        for (const { name, value } of [...element.attributes]) {
            if (/^on/i.test(name) || isScriptAddress(name, value))
                element.removeAttribute(name);
        }
    }

    const root = page.documentElement;
    const create = (name: string) =>
        page.createElementNS(XHTML_NAMESPACE, name);
    const head = page.head ?? create('head');
    if (!page.head) root.prepend(head);
    const policy = create('meta');
    policy.setAttribute('http-equiv', 'Content-Security-Policy');
    policy.setAttribute('content', POLICY);
    head.prepend(policy);

    if (kind === XHTML)
        return {
            text: new XMLSerializer().serializeToString(page),
            type: kind
        };

    const charset = create('meta');
    charset.setAttribute('charset', 'utf-8');
    head.prepend(charset);
    // Without its doctype a page keeps the layout of old, as its author saw it.
    return {
        text: `${page.doctype ? '<!DOCTYPE html>' : ''}${root.outerHTML}`,
        type: `${HTML};charset=utf-8`
    };
}

async function guardAddress(address: string | null) {
    if (!address) return address;
    const response = await fetch(address);
    const { text, type } = guardDocument(
        await response.text(),
        response.headers.get('Content-Type') ?? HTML
    );
    return URL.createObjectURL(new Blob([text], { type }));
}

/** Gives the sections of a book guarded documents. */
export function guardBook(book: Book): Book {
    for (const section of book.sections) {
        const { load, unload } = section;
        let guarded: Promise<string | null> | undefined;
        section.load = () => {
            guarded ??= Promise.resolve(load.call(section)).then(guardAddress);
            guarded.catch(() => {
                guarded = undefined;
            });
            return guarded;
        };
        section.unload = () => {
            guarded?.then(
                (address) => address && URL.revokeObjectURL(address),
                () => undefined
            );
            guarded = undefined;
            unload?.call(section);
        };
    }

    const { destroy } = book;
    book.destroy = () => {
        for (const section of book.sections) section.unload?.();
        destroy?.call(book);
    };
    return book;
}
