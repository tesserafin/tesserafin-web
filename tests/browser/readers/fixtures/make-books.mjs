#!/usr/bin/env node
/**
 * Writes the books the reader is tested with. All of their text is of this project.
 *
 *     node tests/browser/readers/fixtures/make-books.mjs
 *
 * novel.epub, novel.fb2, novel.fbz -- the same novel, in chapters with chapters in them, and a note
 * picture.epub -- a book of drawn pages, two of which are seen at once
 * hostile.epub -- a book that tries whatever a page can do to the application around it
 * locked.epub  -- a book as a shop locks it
 * gaps.epub    -- the novel without its first and its third chapter, which it still names
 *
 * The Kindle ones are made of novel.epub with calibre 8, and kept:
 *
 *     ebook-convert novel.epub novel.azw3
 *     ebook-convert novel.epub novel.mobi --mobi-file-type old
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { buildZip } from './zip.mjs';

const HERE = import.meta.dirname;

const SENTENCES = [
    'The lamp on the breakwater had not been lit since the ferry stopped coming.',
    'Ines counted the steps down to the water and found one fewer than the day before.',
    'Nobody in the harbour office could say who had ordered the new charts.',
    'He folded the letter along its old creases and put it back under the clock.',
    'By noon the wind had turned, and the boats turned with it.',
    'She had learned to tell the hour by the colour of the mud.',
    'There was a second key, and it opened nothing in the house.',
    'The gulls went quiet, which was worse than when they screamed.',
    'What the tide took on Monday it brought back on Friday, in another order.',
    'Tomas wrote the figures twice, once for the ledger and once for himself.',
    'A bell rang somewhere under the fog, too slow for a buoy.',
    'They walked home without speaking and were both glad of it.'
];

const paragraphs = (seed, count = 24) =>
    Array.from({ length: count }, (_, paragraph) =>
        Array.from(
            { length: 5 },
            (_, sentence) =>
                SENTENCES[
                    (seed * 5 +
                        paragraph * 7 +
                        sentence * 3 +
                        (paragraph >> 2)) %
                        SENTENCES.length
                ]
        ).join(' ')
    );

const PARTS = [
    { title: 'Part One: Ebb', chapters: ['The Missing Step', 'New Charts'] },
    { title: 'Part Two: Flood', chapters: ['The Second Key', 'A Slow Bell'] }
];

let count = 0;
const NOVEL = PARTS.map(({ title, chapters }) => ({
    title,
    chapters: chapters.map((name) => {
        count += 1;
        return {
            id: `chapter${count}`,
            title: `${count}. ${name}`,
            opening: `Here begins chapter ${count} of the novel.`,
            text: paragraphs(count)
        };
    })
}));
const CHAPTERS = NOVEL.flatMap(({ chapters }) => chapters);
const NOTE = 'The breakwater was never on any chart.';

/* ----------------------------------------------------------------- EPUB -- */

const CONTAINER = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/book.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>
`;

const page = (title, body, head = '') => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head><title>${title}</title>${head}</head>
${body}
</html>
`;

const contents = (list) =>
    page(
        'Contents',
        `<body><nav epub:type="toc"><h1>Contents</h1>${list}</nav></body>`
    );

/** `files`: name, type and content of each, whether it is a page one reads on to, and whether it is lost. */
function epub({ id, title, layout, files, others = {} }) {
    const items = files
        .map(
            ({ name, type, properties }, index) =>
                `    <item id="f${index}" href="${name}" media-type="${type}"${properties ? ` properties="${properties}"` : ''}/>`
        )
        .join('\n');
    const spine = files
        .flatMap(({ read }, index) =>
            read === undefined
                ? []
                : [
                      `    <itemref idref="f${index}"${read ? '' : ' linear="no"'}/>`
                  ]
        )
        .join('\n');
    const opf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="id">urn:tesserafin:${id}</dc:identifier>
    <dc:title>${title}</dc:title>
    <dc:creator>Tesserafin project</dc:creator>
    <dc:language>en</dc:language>
    <meta property="dcterms:modified">1980-01-01T00:00:00Z</meta>${
        layout ? `\n    <meta property="rendition:layout">${layout}</meta>` : ''
    }
  </metadata>
  <manifest>
${items}
  </manifest>
  <spine>
${spine}
  </spine>
</package>
`;
    return buildZip(
        Object.entries({
            // First, and not compressed: a reader looks for it at a fixed place.
            mimetype: 'application/epub+zip',
            'META-INF/container.xml': CONTAINER,
            ...others,
            'OEBPS/book.opf': opf,
            ...Object.fromEntries(
                files
                    .filter(({ isLost }) => !isLost)
                    .map(({ name, content }) => [`OEBPS/${name}`, content])
            )
        }).map(([name, content]) => ({ name, data: Buffer.from(content) }))
    );
}

const XHTML = 'application/xhtml+xml';
const SVG = 'image/svg+xml';

const novel = {
    id: 'novel',
    title: 'The Lamp at Low Water',
    files: [
        {
            name: 'contents.xhtml',
            type: XHTML,
            properties: 'nav',
            content: contents(
                `<ol>${NOVEL.map(
                    ({ title, chapters }) =>
                        `<li><a href="${chapters[0].id}.xhtml">${title}</a><ol>${chapters
                            .map(
                                (chapter) =>
                                    `<li><a href="${chapter.id}.xhtml#start">${chapter.title}</a></li>`
                            )
                            .join('')}</ol></li>`
                ).join('')}</ol>`
            )
        },
        {
            name: 'book.css',
            type: 'text/css',
            content:
                'body { font-family: serif; } p { margin: 0; text-indent: 1.5em; } .black { color: #000; }\n'
        },
        {
            name: 'lamp.svg',
            type: SVG,
            content:
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60" width="120" height="60"><rect width="120" height="60" fill="#246"/><circle cx="60" cy="24" r="12" fill="#fc6"/></svg>\n'
        },
        ...CHAPTERS.map(({ id, title, opening, text }, index) => ({
            name: `${id}.xhtml`,
            type: XHTML,
            read: true,
            content: page(
                title,
                `<body><h1 id="start">${title}</h1>
${index ? '' : '<p><img src="lamp.svg" alt="A lamp above dark water"/></p>\n'}<p class="black">${opening}${
                    index
                        ? ''
                        : ' <a id="call" epub:type="noteref" href="notes.xhtml#note">[1]</a>'
                }</p>
${text.map((one) => `<p>${one}</p>`).join('\n')}</body>`,
                '<link rel="stylesheet" type="text/css" href="book.css"/>'
            )
        })),
        {
            name: 'notes.xhtml',
            type: XHTML,
            read: false,
            content: page(
                'Notes',
                `<body><p id="note">${NOTE} <a href="chapter1.xhtml#call">Back</a></p></body>`
            )
        }
    ]
};

const drawing = (number) => ({
    name: `page${number}.svg`,
    type: SVG,
    read: true,
    content: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800"><rect width="600" height="800" fill="hsl(${number * 60} 60% 80%)"/><text x="300" y="400" font-size="60" text-anchor="middle">Drawing ${number}</text></svg>\n`
});

const picture = {
    id: 'picture',
    title: 'Six Drawings',
    layout: 'pre-paginated',
    files: [
        {
            name: 'contents.xhtml',
            type: XHTML,
            properties: 'nav',
            content: contents(
                '<ol><li><a href="page1.svg">Drawing 1</a></li></ol>'
            )
        },
        ...[1, 2, 3, 4, 5, 6].map(drawing)
    ]
};

/** Each of them leaves its name in the window of the application, or asks for something outside. */
const act = (name) =>
    `(top.acted = top.acted || []).push('${name}')`.replaceAll("'", '&#39;');

const hostile = {
    id: 'hostile',
    title: 'A Book With Intentions',
    files: [
        {
            name: 'contents.xhtml',
            type: XHTML,
            properties: 'nav',
            content: contents('<ol><li><a href="one.xhtml">One</a></li></ol>')
        },
        {
            name: 'act.js',
            type: 'text/javascript',
            content: "(top.acted = top.acted || []).push('script file');\n"
        },
        {
            name: 'inner.xhtml',
            type: XHTML,
            content: page(
                'Inner',
                `<body onload="${act('inner page')}"><script>${act('inner script')}</script></body>`
            )
        },
        {
            name: 'one.xhtml',
            type: XHTML,
            read: true,
            content: page(
                'One',
                `<body onload="${act('body handler')}">
<script>${act('script')}</script>
<script src="act.js"></script>
<p>The first page of a book with intentions.</p>
<p><img src="nothing.png" alt="" onerror="${act('image handler')}"/>
<img src="https://outside.example/pixel.png" alt=""/></p>
<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" onload="${act('drawing handler')}"><script>${act('drawing script')}</script></svg>
<iframe src="inner.xhtml"></iframe>
<iframe srcdoc="&lt;script&gt;top.acted = ['frame']&lt;/script&gt;"></iframe>
<object data="inner.xhtml" type="application/xhtml+xml"></object>
<p><a id="trap" href="javascript:${act('address')}">A link</a></p>
</body>`,
                `<meta http-equiv="refresh" content="1;url=https://outside.example/"/>
<base href="https://outside.example/"/>
<link rel="stylesheet" href="https://outside.example/book.css"/>
<style>@import url("https://outside.example/more.css"); body { background-image: url("https://outside.example/back.png") }</style>`
            )
        },
        {
            name: 'two.svg',
            type: SVG,
            read: true,
            content: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" onload="${act('page handler')}"><script>${act('page script')}</script><text y="50">Second page</text></svg>\n`
        }
    ]
};

const locked = {
    ...novel,
    id: 'locked',
    title: 'A Locked Book',
    others: {
        'META-INF/encryption.xml': `<?xml version="1.0" encoding="UTF-8"?>
<encryption xmlns="urn:oasis:names:tc:opendocument:xmlns:container" xmlns:enc="http://www.w3.org/2001/04/xmlenc#">
  <enc:EncryptedData>
    <enc:EncryptionMethod Algorithm="http://www.w3.org/2001/04/xmlenc#aes128-cbc"/>
    <enc:CipherData><enc:CipherReference URI="OEBPS/chapter1.xhtml"/></enc:CipherData>
  </enc:EncryptedData>
</encryption>
`
    }
};

const gaps = {
    ...novel,
    id: 'gaps',
    files: novel.files.map((file) => ({
        ...file,
        isLost: /^chapter[13]/.test(file.name)
    }))
};

/* ---------------------------------------------------------- FictionBook -- */

const fictionBook = `<?xml version="1.0" encoding="UTF-8"?>
<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0" xmlns:l="http://www.w3.org/1999/xlink">
  <description>
    <title-info>
      <genre>prose</genre>
      <author><first-name>Tesserafin</first-name><last-name>project</last-name></author>
      <book-title>${novel.title}</book-title>
      <lang>en</lang>
    </title-info>
    <document-info><id>tesserafin-novel</id></document-info>
  </description>
  <body>
${NOVEL.map(
    ({ title, chapters }) => `    <section>
      <title><p>${title}</p></title>
${chapters
    .map(
        (chapter) => `      <section>
        <title><p>${chapter.title}</p></title>
        <p>${chapter.opening}${chapter.id === 'chapter1' ? ' <a l:href="#note" type="note">[1]</a>' : ''}</p>
${chapter.text.map((one) => `        <p>${one}</p>`).join('\n')}
      </section>`
    )
    .join('\n')}
    </section>`
).join('\n')}
  </body>
  <body name="notes">
    <section id="note"><p>${NOTE}</p></section>
  </body>
</FictionBook>
`;

for (const [name, content] of Object.entries({
    'novel.epub': epub(novel),
    'novel.fb2': fictionBook,
    'novel.fbz': buildZip([
        { name: 'novel.fb2', data: Buffer.from(fictionBook) }
    ]),
    'picture.epub': epub(picture),
    'hostile.epub': epub(hostile),
    'locked.epub': epub(locked),
    'gaps.epub': epub(gaps)
}))
    writeFileSync(join(HERE, name), content);
