import { describe, expect, it, vi } from 'vitest';

import { EPUB } from 'lib/foliate-js/epub.js';

/** What we corrected in the copy of foliate-js, and would lose with a newer one. */
describe('the copied reader', () => {
    const open = async (attributes: string, metadata: string) => {
        const files: Record<string, string> = {
            'META-INF/container.xml':
                '<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
            'book.opf': `<package xmlns="http://www.idpf.org/2007/opf" version="3.0" ${attributes}><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Low Tide</dc:title>${metadata}</metadata><manifest><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/></spine></package>`
        };
        return new EPUB({
            loadText: async (name: string) => files[name] ?? null,
            loadBlob: async () => null,
            getSize: () => 1,
            sha1: undefined
        }).init();
    };

    it('keeps the series of an EPUB 3, and the one that calibre writes', async () => {
        const { metadata: kept } = await open(
            '',
            '<meta property="belongs-to-collection" id="c">The Lamps</meta><meta refines="#c" property="collection-type">series</meta><meta refines="#c" property="group-position">2</meta>'
        );
        expect(kept?.belongsTo.series).toMatchObject({
            name: 'The Lamps',
            position: '2'
        });
        const { metadata: written } = await open(
            '',
            '<meta name="calibre:series" content="The Bells"/><meta name="calibre:series_index" content="3"/>'
        );
        expect(written?.belongsTo.series).toEqual({
            name: 'The Bells',
            position: 3
        });
    });

    it('reads several prefixes on one line', async () => {
        const { rendition } = await open(
            'prefix="foaf: http://xmlns.com/foaf/spec/ r: http://www.idpf.org/vocab/rendition/#"',
            '<meta property="r:layout">pre-paginated</meta>'
        );
        expect(rendition).toMatchObject({ layout: 'pre-paginated' });
    });

    it('does not make an address of a link without one', async () => {
        const parts: Blob[] = [];
        const make = vi.fn((part: Blob) => `blob:${parts.push(part)}`);
        URL.createObjectURL = make;
        // It makes a sheet of its own as soon as it is there.
        const { makeFB2 } = await import('lib/foliate-js/fb2.js');
        const book = await makeFB2(
            new Blob([
                '<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0" xmlns:l="http://www.w3.org/1999/xlink"><body><section id="one"><p><a>nowhere</a> <a l:href="#one">somewhere</a></p></section></body></FictionBook>'
            ])
        );
        await book.sections[0].load();
        const text = await parts.at(-1)!.text();
        expect(text).toContain('nowhere');
        expect(text).toContain('href="#one"');
        expect(text).not.toContain('null');
    });
});
