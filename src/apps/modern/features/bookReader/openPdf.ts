import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';

import { appRouter } from 'components/router/appRouter';
import globalize from 'lib/globalize';

import {
    type Book,
    BookError,
    type Chapter,
    type Sheet,
    sheetSections
} from './book';

/** Safari draws nothing on a larger canvas. */
const MOST_PIXELS = 2 ** 24;

/** Where in the document something leads: a name, or a page and a place on it. */
type Destination = string | unknown[] | null;

interface Entry {
    title: string;
    dest: Destination;
    /** An address outside. PDF.js gives one only to the web, to mail and to a telephone. */
    url: string | null;
    items: Entry[];
}

const addressOf = (dest: Destination) =>
    dest ? `#${encodeURIComponent(JSON.stringify(dest))}` : undefined;

const chapterOf = ({ title, dest, url, items }: Entry): Chapter => ({
    label: title,
    href: addressOf(dest) ?? url ?? undefined,
    subitems: items.length ? items.map(chapterOf) : null
});

/** The number of the page an address leads to, or -1. */
async function findPage(pdf: PDFDocumentProxy, address?: string) {
    if (!address) return -1;
    try {
        const written = JSON.parse(decodeURIComponent(address.slice(1)));
        const place =
            typeof written === 'string'
                ? await pdf.getDestination(written)
                : written;
        const page = place?.[0];
        return typeof page === 'number' ? page : await pdf.getPageIndex(page);
    } catch {
        // It names a page that is not there.
        return -1;
    }
}

type Library = typeof import('pdfjs-dist');

async function loadSheet(
    { TextLayer }: Library,
    pdf: PDFDocumentProxy,
    index: number
): Promise<Sheet> {
    const page = await pdf.getPage(index + 1);
    const size = page.getViewport({ scale: 1 });
    const element = document.createElement('div');
    element.className = 'rf-pdf';
    // Over the picture: what can be selected, searched, and read aloud.
    const text = document.createElement('div');
    text.className = 'rf-pdf__text';
    element.append(text);
    const words = new TextLayer({
        textContentSource: page.streamTextContent(),
        container: text,
        viewport: size
    });

    const addLinks = async () => {
        for (const link of await page.getAnnotations()) {
            const href = link.url ?? addressOf(link.dest);
            if (link.subtype !== 'Link' || !href) continue;
            const [left, bottom, right, top] = link.rect;
            const [x1, y1] = size.convertToViewportPoint(left, bottom);
            const [x2, y2] = size.convertToViewportPoint(right, top);
            const anchor = document.createElement('a');
            anchor.href = href;
            anchor.setAttribute(
                'aria-label',
                link.url ?? globalize.translate('BookLink')
            );
            Object.assign(anchor.style, {
                left: `${(Math.min(x1, x2) / size.width) * 100}%`,
                top: `${(Math.min(y1, y2) / size.height) * 100}%`,
                width: `${(Math.abs(x2 - x1) / size.width) * 100}%`,
                height: `${(Math.abs(y2 - y1) / size.height) * 100}%`
            });
            element.append(anchor);
        }
    };

    let task: RenderTask | undefined;
    let drawnAt = 0;
    let isWritten = false;
    return {
        element,
        width: size.width,
        height: size.height,
        draw: async (scale) => {
            element.style.setProperty('--total-scale-factor', String(scale));
            if (!isWritten) {
                isWritten = true;
                Promise.all([words.render(), addLinks()]).catch((error) => {
                    // The picture has it all, for the eye.
                    if (error?.name !== 'AbortException')
                        console.warn('[bookPlayer] a page without text', error);
                });
            }

            const sharpness = Math.min(
                scale * window.devicePixelRatio,
                Math.sqrt(MOST_PIXELS / (size.width * size.height))
            );
            if (sharpness === drawnAt) return;
            drawnAt = sharpness;
            task?.cancel();
            const viewport = page.getViewport({ scale: sharpness });
            const canvas = document.createElement('canvas');
            canvas.width = Math.floor(viewport.width);
            canvas.height = Math.floor(viewport.height);
            const own = page.render({ canvas, viewport });
            task = own;
            try {
                await own.promise;
            } catch (error) {
                // Another size was asked for since, or the page is gone.
                if (task !== own || drawnAt !== sharpness) return;
                drawnAt = 0;
                throw error;
            }
            element.querySelector(':scope > canvas')?.remove();
            element.prepend(canvas);
        },
        destroy: () => {
            drawnAt = 0;
            task?.cancel();
            words.cancel();
            page.cleanup();
        }
    };
}

/**
 * Opens a PDF, from an address or from its bytes. From an address it asks for the pages one looks at
 * first, where the server can send a part of a file.
 */
export async function openPdf(
    source: { url: string } | { data: ArrayBuffer }
): Promise<Book> {
    // The build for browsers that are a little older: the other needs those of this very year.
    const library = (await import(
        'pdfjs-dist/legacy/build/pdf.mjs'
    )) as unknown as Library;
    const { GlobalWorkerOptions, getDocument } = library;
    // `webpack.common.js` puts them there.
    const files = `${appRouter.baseUrl()}/libraries/pdfjs`;
    GlobalWorkerOptions.workerSrc = `${files}/pdf.worker.min.mjs`;

    const opening = getDocument({
        ...source,
        // For the documents that do not bring their letters, or have pictures no browser knows.
        cMapUrl: `${files}/cmaps/`,
        standardFontDataUrl: `${files}/standard_fonts/`,
        wasmUrl: `${files}/wasm/`,
        iccUrl: `${files}/iccs/`
    });
    try {
        const pdf = await opening.promise;
        if (!pdf.numPages) throw new BookError('unknown');
        const [outline, preferences] = await Promise.all([
            pdf.getOutline().catch(() => null),
            pdf.getViewerPreferences().catch(() => null)
        ]);
        return {
            sections: sheetSections(pdf.numPages),
            toc: ((outline ?? []) as Entry[]).map(chapterOf),
            dir: preferences?.get('Direction') === 'R2L' ? 'rtl' : 'ltr',
            rendition: { layout: 'pre-paginated' },
            isExternal: (href) => !href.startsWith('#'),
            resolveHref: async (href) => ({ index: await findPage(pdf, href) }),
            splitTOCHref: async (href) => [await findPage(pdf, href), null],
            getTOCFragment: () => null,
            loadSheet: (index) => loadSheet(library, pdf, index),
            destroy: () => {
                opening.destroy().catch(() => undefined);
            }
        };
    } catch (error) {
        opening.destroy().catch(() => undefined);
        throw (error as Error).name === 'PasswordException'
            ? new BookError('password')
            : error;
    }
}
