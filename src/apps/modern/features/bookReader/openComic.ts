import { type Book, type Chapter, sheetSections } from './book';

/** What holds the pages of a comic. */
export interface Archive {
    names: string[];
    loadText: (name: string) => Promise<string> | null;
    loadBlob: (name: string, type?: string) => Promise<Blob> | null;
}

/** Whether a page can be shown, the browser says: some know TIFF or JPEG XL. */
const PICTURES: Record<string, string> = {
    avif: 'image/avif',
    bmp: 'image/bmp',
    gif: 'image/gif',
    heic: 'image/heic',
    jfif: 'image/jpeg',
    jpe: 'image/jpeg',
    jpeg: 'image/jpeg',
    jpg: 'image/jpeg',
    jxl: 'image/jxl',
    png: 'image/png',
    svg: 'image/svg+xml',
    tif: 'image/tiff',
    tiff: 'image/tiff',
    webp: 'image/webp'
};

const typeOf = (name: string) =>
    PICTURES[name.slice(name.lastIndexOf('.') + 1).toLowerCase()];

/** Page 10 comes after page 9, however they are written. */
const { compare } = new Intl.Collator('en', { numeric: true });

/** The pages, in the order they are read. macOS adds files of its own to an archive. */
export const pagesOf = (names: string[]) =>
    names
        .filter((name) => typeOf(name) && !/(^|\/)(\.|__MACOSX\/)/.test(name))
        .sort(compare);

const folderOf = (name: string) => name.slice(0, name.lastIndexOf('/') + 1);

/** What `ComicInfo.xml` says of the pages: the format of the programs that sort comics. */
function readInfo(text: string, pages: number) {
    const info = new DOMParser().parseFromString(text, 'application/xml');
    const chapters = [...info.querySelectorAll('Pages > Page[Bookmark]')]
        .map((page) => ({
            label: page.getAttribute('Bookmark') ?? '',
            href: page.getAttribute('Image') ?? ''
        }))
        .filter(
            ({ label, href }) =>
                label && /^\d+$/.test(href) && Number(href) < pages
        );
    return {
        chapters,
        isRightToLeft:
            info.querySelector('Manga')?.textContent?.trim() ===
            'YesAndRightToLeft'
    };
}

/** A folder for each chapter, in a book that has several. */
function readFolders(pages: string[]): Chapter[] {
    const starts = pages.flatMap((name, index) =>
        index && folderOf(name) === folderOf(pages[index - 1])
            ? []
            : [{ folder: folderOf(name), index }]
    );
    return starts.length < 2
        ? []
        : starts.map(({ folder, index }) => ({
              label: folder.split('/').at(-2) ?? '',
              href: String(index)
          }));
}

async function loadPicture(file: Blob) {
    const element = new Image();
    const address = URL.createObjectURL(file);
    const destroy = () => URL.revokeObjectURL(address);
    try {
        await new Promise((resolve, reject) => {
            element.onload = resolve;
            element.onerror = () => reject(new Error('no picture'));
            element.src = address;
        });
    } catch (error) {
        destroy();
        throw error;
    }
    // Its place in the book is what one can say of it.
    element.alt = '';
    element.draggable = false;
    return {
        element,
        // A drawing may have no size of its own.
        width: element.naturalWidth || 1000,
        height: element.naturalHeight || 1500,
        // Unpacked before it is shown. Where that is refused, it is as it is shown.
        draw: () => element.decode().catch(() => undefined),
        destroy
    };
}

/** A comic is an archive of pictures. None if this one has no picture. */
export async function openComic(archive: Archive): Promise<Book | undefined> {
    const pages = pagesOf(archive.names);
    if (!pages.length) return;

    const infos = archive.names.filter((name) =>
        /(^|\/)ComicInfo\.xml$/i.test(name)
    );
    // Several, in their folders, each tell of a part.
    const infoName =
        infos.find((name) => !folderOf(name)) ??
        (infos.length === 1 ? infos[0] : undefined);
    let info: ReturnType<typeof readInfo> | undefined;
    try {
        const text = infoName && (await archive.loadText(infoName));
        if (text) info = readInfo(text, pages.length);
    } catch (error) {
        // The pages can be read without it.
        console.warn('[bookPlayer] what the comic says of itself', error);
    }

    return {
        sections: sheetSections(pages.length),
        toc: info?.chapters.length ? info.chapters : readFolders(pages),
        dir: info?.isRightToLeft ? 'rtl' : 'ltr',
        rendition: { layout: 'pre-paginated' },
        resolveHref: (href) => ({ index: Number(href) }),
        splitTOCHref: (href) => [Number(href), null],
        getTOCFragment: () => null,
        loadSheet: async (index) => {
            const name = pages[index];
            const file = await archive.loadBlob(name, typeOf(name));
            if (!file) throw new Error('the page is not in the archive');
            return loadPicture(file);
        }
    };
}
