import { type Book, BookError } from './book';
import { guardBook } from './guardBook';

/** Fonts are scrambled this way in books nobody locked. */
const SCRAMBLED_FONTS = new Set([
    'http://www.idpf.org/2008/embedding',
    'http://ns.adobe.com/pdf/enc#RC'
]);

const textOf = (bytes: Uint8Array) => String.fromCharCode(...bytes);

async function bytesOf(file: Blob, from: number, to: number) {
    return new Uint8Array(await file.slice(from, to).arrayBuffer());
}

async function readZip(file: Blob) {
    const { BlobReader, BlobWriter, TextWriter, ZipReader, configure } =
        await import('@zip.js/zip.js/lib/zip-core-native.js');
    configure({ useWebWorkers: false });
    const entries = new Map(
        (await new ZipReader(new BlobReader(file)).getEntries()).flatMap(
            (entry) => (entry.directory ? [] : [[entry.filename, entry]])
        )
    );
    return {
        names: [...entries.keys()],
        loadText: (name: string) =>
            entries.get(name)?.getData(new TextWriter()) ?? null,
        loadBlob: (name: string, type?: string) =>
            entries.get(name)?.getData(new BlobWriter(type)) ?? null,
        getSize: (name: string) => entries.get(name)?.uncompressedSize ?? 0
    };
}

/**
 * What scrambled fonts are unscrambled with. Over plain HTTP the browser has none: the fonts stay
 * unreadable, and the text is shown in another.
 */
const sha1 = async (text: string) =>
    new Uint8Array(
        (await globalThis.crypto.subtle?.digest(
            'SHA-1',
            new TextEncoder().encode(text)
        )) ?? 1
    );

type Zip = Awaited<ReturnType<typeof readZip>>;

/** Whether the text itself is encrypted, by whichever shop. */
async function isLocked(zip: Zip) {
    const encryption = await zip.loadText('META-INF/encryption.xml');
    if (!encryption) return false;
    const methods = new DOMParser()
        .parseFromString(encryption, 'application/xml')
        .getElementsByTagNameNS('*', 'EncryptionMethod');
    return [...methods].some(
        (method) => !SCRAMBLED_FONTS.has(method.getAttribute('Algorithm') ?? '')
    );
}

async function openZip(file: Blob): Promise<Book> {
    const zip = await readZip(file);
    if (zip.names.includes('META-INF/container.xml')) {
        if (await isLocked(zip)) throw new BookError('protected');
        const { EPUB } = await import('lib/foliate-js/epub.js');
        const reader = new EPUB({ ...zip, sha1 });
        return (await reader.init()) as unknown as Book;
    }

    const inner = zip.names.find((name) => /\.fb2$/i.test(name));
    const book = inner && (await zip.loadBlob(inner));
    if (!book) throw new BookError('unknown');
    return openFictionBook(book);
}

async function openFictionBook(file: Blob): Promise<Book> {
    const { makeFB2 } = await import('lib/foliate-js/fb2.js');
    return (await makeFB2(file)) as unknown as Book;
}

async function openKindle(file: Blob): Promise<Book> {
    // The first record says how the text is encrypted: 0 is not at all.
    const header = new DataView(await file.slice(78, 82).arrayBuffer());
    const start = header.getUint32(0);
    const record = new DataView(
        await file.slice(start, start + 14).arrayBuffer()
    );
    if (record.getUint16(12)) throw new BookError('protected');

    const [{ MOBI }, { unzlibSync }] = await Promise.all([
        import('lib/foliate-js/mobi.js'),
        import('fflate')
    ]);
    return (await new MOBI({ unzlib: unzlibSync }).open(
        file
    )) as unknown as Book;
}

/** Reads a book. What it is, its content says: a name can lie. */
export async function openBook(file: Blob): Promise<Book> {
    const start = await bytesOf(file, 0, 1024);
    const head = textOf(start);
    let book: Book;
    if (head.startsWith('PK\x03\x04')) book = await openZip(file);
    else if (head.slice(60, 68) === 'BOOKMOBI') book = await openKindle(file);
    // Kindle's newest format, as its shop sends it.
    else if (head.slice(1, 7) === 'DRMION') throw new BookError('protected');
    else if (
        new TextDecoder(encodingOf(start))
            .decode(start)
            .includes('<FictionBook')
    )
        book = await openFictionBook(file);
    else throw new BookError('unknown');

    if (!book.sections?.length) throw new BookError('unknown');
    return guardBook(book);
}

/** What the first two bytes say of a text: without them it is UTF-8, or close enough for its first tag. */
const encodingOf = ([first, second]: Uint8Array) => {
    if (first === 0xff && second === 0xfe) return 'utf-16le';
    if (first === 0xfe && second === 0xff) return 'utf-16be';
    return 'utf-8';
};
