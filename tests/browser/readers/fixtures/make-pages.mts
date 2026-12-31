#!/usr/bin/env node
/**
 * Writes the comics and the PDF the reader is tested with, the same byte for byte each time.
 *
 *     node tests/browser/readers/fixtures/make-pages.mts
 *
 * comic.cbz -- twelve pages in two chapters. The sixth is a picture over two pages, the ninth is damaged,
 *              and macOS left a file. The red of a page is ten times its number.
 * comic.cbr, comic.cbt -- the same, in the other archives comics come in
 * manga.cbz -- six pages, read from right to left
 * strip.cbz -- three long pictures, made for a phone
 * named.cbz -- a RAR, whatever its name says
 * tables.pdf -- twelve pages: contents, links, a picture that no browser knows, letters it does not bring
 * empty.pdf -- without a page
 *
 * Two are made of these with other programs, and kept:
 *
 *     7z x comic.cbz -opages && 7z a -t7z comic.cb7 ./pages/*
 *     gs -q -dBATCH -dNOPAUSE -sDEVICE=pdfwrite -sUserPassword=tide -sOwnerPassword=tide \
 *        -sOutputFile=locked.pdf tables.pdf
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';

import { buildZip } from './zip.mjs';

/** 32 by 32, in JPEG 2000: made with Pillow. */
const JPEG_2000 =
    'AAAADGpQICANCocKAAAAFGZ0eXBqcDIgAAAAAGpwMiAAAAAtanAyaAAAABZpaGRyAAAAIAAAACAAAwcHAAAAAAAPY29scgEAAAAAABAAAACzanAyY/9P/1EALwAAAAAAIAAAACAAAAAAAAAAAAAAACAAAAAgAAAAAAAAAAAAAwcBAQcBAQcBAf9SAAwAAAABAAUEBAAB/1wAE0BASEhQSEhQSEhQSEhQSEhQ/2QAJQABQ3JlYXRlZCBieSBPcGVuSlBFRyB2ZXJzaW9uIDIuNS40/5AACgAAAAAALAAB/5PPtAgET8+0CAifz7QIBy+AgICAgICAgICAgICAgID/2Q==';

/* ---------------------------------------------------------------- comics -- */

interface Entry {
    name: string;
    data: Buffer;
}

/** A picture of one colour. */
function png(width: number, height: number, color: number[]) {
    const chunk = (type: string, data: Buffer) => {
        const body = Buffer.concat([Buffer.from(type), data]);
        const size = Buffer.alloc(4);
        size.writeUInt32BE(data.length);
        const check = Buffer.alloc(4);
        check.writeUInt32BE(crc32(body));
        return Buffer.concat([size, body, check]);
    };
    const header = Buffer.alloc(13);
    header.writeUInt32BE(width, 0);
    header.writeUInt32BE(height, 4);
    header.set([8, 2], 8); // 8 bits, RGB
    const line = Buffer.from([0, ...Array(width).fill(color).flat()]);
    return Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        chunk('IHDR', header),
        // Not compressed: that would depend on the version of zlib.
        chunk(
            'IDAT',
            deflateSync(Buffer.concat(Array(height).fill(line)), { level: 0 })
        ),
        chunk('IEND', Buffer.alloc(0))
    ]);
}

const pageOf = (number: number, width = 20, height = 30) =>
    png(width, height, [number * 10, 80, 120]);

const comicInfo = (rest: string) =>
    Buffer.from(
        `<?xml version="1.0"?>\n<ComicInfo><Title>Gulls</Title>${rest}</ComicInfo>\n`
    );

const comic = [
    // In no order, as archives are.
    ...[10, 2, 1, 12, 3, 11, 4, 5, 7, 8].map((number) => ({
        name: `Gulls/page ${number}.png`,
        data: pageOf(number)
    })),
    { name: 'Gulls/page 6.PNG', data: pageOf(6, 40, 30) },
    { name: 'Gulls/page 9.png', data: Buffer.from('not a picture') },
    { name: '__MACOSX/Gulls/._page 1.png', data: Buffer.from('macOS') },
    {
        name: 'ComicInfo.xml',
        data: comicInfo(
            '<Pages><Page Image="1" Bookmark="The Pier"/><Page Image="6" Bookmark="The Storm"/></Pages>'
        )
    }
];

const manga = [1, 2, 3, 4, 5, 6].map((number) => ({
    name: `${String(number).padStart(3, '0')}.png`,
    data: pageOf(number)
}));
manga.push({
    name: 'ComicInfo.xml',
    data: comicInfo('<Manga>YesAndRightToLeft</Manga>')
});

const strip = [1, 2, 3].map((number) => ({
    name: `${number}.png`,
    data: pageOf(number, 20, 200)
}));

function buildTar(entries: Entry[]) {
    const blocks = entries.flatMap(({ name, data }) => {
        const header = Buffer.alloc(512);
        const octal = (value: number, length: number) =>
            `${value.toString(8).padStart(length - 1, '0')}\0`;
        header.write(name, 0);
        header.write(octal(0o644, 8), 100);
        header.write(octal(0, 8), 108);
        header.write(octal(0, 8), 116);
        header.write(octal(data.length, 12), 124);
        header.write(octal(0, 12), 136);
        header.write('        ', 148);
        header.write('0', 156);
        header.write('ustar\x0000', 257);
        const sum = header.reduce((total, byte) => total + byte, 0);
        header.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148);
        return [header, data, Buffer.alloc((512 - (data.length % 512)) % 512)];
    });
    return Buffer.concat([...blocks, Buffer.alloc(1024)]);
}

/** RAR 4, with what it holds as it is. */
function buildRar(entries: Entry[]) {
    const block = (type: number, flags: number, rest: Buffer) => {
        const header = Buffer.alloc(7 + rest.length);
        header.writeUInt8(type, 2);
        header.writeUInt16LE(flags, 3);
        header.writeUInt16LE(header.length, 5);
        rest.copy(header, 7);
        header.writeUInt16LE(crc32(header.subarray(2)) & 0xffff, 0);
        return header;
    };
    return Buffer.concat([
        Buffer.from('Rar!\x1a\x07\x00', 'latin1'),
        block(0x73, 0, Buffer.alloc(6)),
        ...entries.flatMap(({ name, data }) => {
            const path = Buffer.from(name);
            const file = Buffer.alloc(25 + path.length);
            file.writeUInt32LE(data.length, 0);
            file.writeUInt32LE(data.length, 4);
            file.writeUInt8(3, 8); // written on Unix
            file.writeUInt32LE(crc32(data), 9);
            file.writeUInt32LE(0x21_0000, 13); // 1980-01-01
            file.writeUInt8(20, 17);
            file.writeUInt8(0x30, 18); // stored
            file.writeUInt16LE(path.length, 19);
            file.writeUInt32LE(0o100644, 21);
            path.copy(file, 25);
            return [block(0x74, 0x8000, file), data];
        }),
        block(0x7b, 0x4000, Buffer.alloc(0))
    ]);
}

/* ------------------------------------------------------------------- PDF -- */

const PAGES = 12;
const PORTRAIT = [612, 792];

function buildPdf() {
    const objects: Buffer[] = [];
    /** Returns the number of the object, which is what the others call it. */
    const add = (body: string | Buffer) =>
        objects.push(
            typeof body === 'string' ? Buffer.from(body, 'latin1') : body
        );
    const addStream = (entries: string, data: string | Buffer) =>
        add(
            Buffer.concat([
                Buffer.from(
                    `<< ${entries} /Length ${data.length} >>\nstream\n`
                ),
                typeof data === 'string' ? Buffer.from(data) : data,
                Buffer.from('\nendstream')
            ])
        );
    const write = (number: number, body: string) => {
        objects[number - 1] = Buffer.from(body, 'latin1');
    };

    const catalog = add('');
    const tree = add('');
    const pages = Array.from({ length: PAGES }, () => add(''));
    const font = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
    const described = add(
        '<< /Type /FontDescriptor /FontName /Shio /Flags 4 /FontBBox [0 -200 1000 900] /ItalicAngle 0 /Ascent 900 /Descent -200 /CapHeight 700 /StemV 80 >>'
    );
    const kanji = add(
        `<< /Type /Font /Subtype /CIDFontType0 /BaseFont /Shio /FontDescriptor ${described} 0 R /CIDSystemInfo << /Registry (Adobe) /Ordering (Japan1) /Supplement 2 >> >>`
    );
    const japanese = add(
        `<< /Type /Font /Subtype /Type0 /BaseFont /Shio /Encoding /UniJIS-UTF16-H /DescendantFonts [${kanji} 0 R] >>`
    );
    const picture = addStream(
        '/Type /XObject /Subtype /Image /Width 32 /Height 32 /Filter /JPXDecode',
        Buffer.from(JPEG_2000, 'base64')
    );
    const inside = add(
        `<< /Type /Annot /Subtype /Link /Rect [72 640 272 670] /Border [0 0 0] /Dest [${pages[6]} 0 R /Fit] >>`
    );
    const outside = add(
        '<< /Type /Annot /Subtype /Link /Rect [72 590 272 620] /Border [0 0 0] /A << /S /URI /URI (https://outside.example/tide) >> >>'
    );

    for (const [index, page] of pages.entries()) {
        const drawn = [
            `BT /F1 24 Tf 72 700 Td (Tide tables, page ${index + 1}) Tj ET`
        ];
        if (index === 0)
            drawn.push('BT /F1 18 Tf 72 650 Td (To the flow) Tj ET');
        if (index === 3) drawn.push('q 400 0 0 400 106 150 cm /P Do Q');
        // Shio: the tide.
        if (index === 4) drawn.push('BT /F2 48 Tf 72 500 Td <6F6E6C50> Tj ET');
        const content = addStream('', drawn.join('\n'));
        const [width, height] = index === 5 ? [792, 612] : PORTRAIT;
        write(
            page,
            `<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${width} ${height}] ` +
                `/Resources << /Font << /F1 ${font} 0 R /F2 ${japanese} 0 R >> /XObject << /P ${picture} 0 R >> >> ` +
                `${index ? '' : `/Annots [${inside} 0 R ${outside} 0 R] `}/Contents ${content} 0 R >>`
        );
    }

    const outline = add('');
    const [ebb, low, flow, harbour] = [add(''), add(''), add(''), add('')];
    write(outline, `<< /First ${ebb} 0 R /Last ${harbour} 0 R /Count 4 >>`);
    write(
        ebb,
        `<< /Title (1. Ebb) /Parent ${outline} 0 R /Next ${flow} 0 R /First ${low} 0 R /Last ${low} 0 R /Count 1 /Dest [${pages[1]} 0 R /Fit] >>`
    );
    write(low, `<< /Title (Low water) /Parent ${ebb} 0 R /Dest /low >>`);
    write(
        flow,
        `<< /Title (2. Flow) /Parent ${outline} 0 R /Prev ${ebb} 0 R /Next ${harbour} 0 R /Dest [${pages[6]} 0 R /Fit] >>`
    );
    write(
        harbour,
        `<< /Title (The harbour) /Parent ${outline} 0 R /Prev ${flow} 0 R /A << /S /URI /URI (https://outside.example/harbour) >> >>`
    );
    write(
        tree,
        `<< /Type /Pages /Count ${PAGES} /Kids [${pages.map((page) => `${page} 0 R`).join(' ')}] >>`
    );
    write(
        catalog,
        `<< /Type /Catalog /Pages ${tree} 0 R /Outlines ${outline} 0 R /Dests << /low [${pages[2]} 0 R /Fit] >> >>`
    );

    return packPdf(objects, catalog);
}

function packPdf(objects: Buffer[], catalog: number) {
    const parts = [Buffer.from('%PDF-1.5\n')];
    let size = parts[0].length;
    const offsets = objects.map((body, index) => {
        const offset = size;
        const part = Buffer.concat([
            Buffer.from(`${index + 1} 0 obj\n`),
            body,
            Buffer.from('\nendobj\n')
        ]);
        parts.push(part);
        size += part.length;
        return offset;
    });
    parts.push(
        Buffer.from(
            `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets
                .map(
                    (offset) => `${String(offset).padStart(10, '0')} 00000 n \n`
                )
                .join(
                    ''
                )}trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${size}\n%%EOF\n`
        )
    );
    return Buffer.concat(parts);
}

for (const [name, content] of Object.entries({
    'comic.cbz': buildZip(comic),
    'comic.cbr': buildRar(comic),
    'comic.cbt': buildTar(comic),
    'manga.cbz': buildZip(manga),
    'strip.cbz': buildZip(strip),
    'named.cbz': buildRar(manga),
    'tables.pdf': buildPdf(),
    'empty.pdf': packPdf(
        [
            Buffer.from('<< /Type /Catalog /Pages 2 0 R >>'),
            Buffer.from('<< /Type /Pages /Count 0 /Kids [] >>')
        ],
        1
    )
}))
    writeFileSync(join(import.meta.dirname, name), content);
