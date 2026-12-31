import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Book } from './book';
import { guardBook, guardDocument } from './guardBook';

const page = (head: string, body: string) =>
    `<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml"><head>${head}</head>${body}</html>`;
const XHTML = 'application/xhtml+xml';

const read = ({ text, type }: { text: string; type: string }) =>
    new DOMParser().parseFromString(
        text,
        type.split(';')[0] as DOMParserSupportedType
    );

describe('guardDocument', () => {
    it('puts its policy before anything of the book', () => {
        const guarded = guardDocument(
            page('<style>p { color: red }</style>', '<body><p>Text</p></body>'),
            XHTML
        );
        const [policy, style] = read(guarded).head.children;
        expect(guarded.type).toBe(XHTML);
        expect(policy.getAttribute('http-equiv')).toBe(
            'Content-Security-Policy'
        );
        expect(policy.getAttribute('content')).toContain("default-src 'none'");
        expect(style.localName).toBe('style');
    });

    it('removes what the policy comes too late for, and keeps the text', () => {
        const root = read(
            guardDocument(
                page(
                    '<meta http-equiv="refresh" content="0"/><base href="https://a.example/"/><link rel="prefetch" href="https://a.example/"/><link rel="stylesheet" href="blob:book"/>',
                    '<body onload="act()"><script>act()</script><iframe src="x"/><p id="p" ONCLICK="act()">Text <a href=" java&#10;script:act()">link</a> <a href="next.xhtml">next</a></p></body>'
                ),
                XHTML
            )
        );
        expect(
            root.querySelectorAll(
                'script, iframe, base, [http-equiv="refresh"], [rel="prefetch"]'
            )
        ).toHaveLength(0);
        expect(root.querySelectorAll('link')).toHaveLength(1);
        expect(root.body.attributes).toHaveLength(0);
        expect(root.querySelector('p')?.outerHTML).not.toContain('act()');
        expect(
            [...root.querySelectorAll('a')].map((a) => a.getAttribute('href'))
        ).toEqual([null, 'next.xhtml']);
        expect(root.body.textContent).toBe('Text link next');
    });

    it('reads as HTML what is no proper XHTML', () => {
        const guarded = guardDocument(
            '<p>One<p>Two<script>act()</script>',
            XHTML
        );
        expect(guarded.type).toBe('text/html;charset=utf-8');
        const root = read(guarded);
        expect(root.querySelectorAll('p')).toHaveLength(2);
        expect(root.querySelector('script')).toBeNull();
        expect(root.head.querySelector('[http-equiv]')).not.toBeNull();
    });

    it('gives a page that is a drawing a document, of the size of the drawing', () => {
        const guarded = guardDocument(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" onload="act()"><script>act()</script><text>Drawn</text></svg>',
            'image/svg+xml'
        );
        expect(guarded.type).toBe(XHTML);
        expect(guarded.text).not.toContain('act()');
        const root = read(guarded);
        expect(
            root.querySelector('[name="viewport"]')?.getAttribute('content')
        ).toBe('width=600, height=800');
        expect(root.querySelector('svg text')?.textContent).toBe('Drawn');
    });
});

describe('guardBook', () => {
    let count = 0;
    const made = new Map<string, Blob>();

    beforeEach(() => {
        count = 0;
        made.clear();
        vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
            const address = `blob:${++count}`;
            made.set(address, blob as Blob);
            return address;
        });
        vi.spyOn(URL, 'revokeObjectURL').mockImplementation((address) => {
            made.delete(address);
        });
        vi.stubGlobal(
            'fetch',
            vi.fn(
                async () =>
                    new Response(page('', '<body><p>Text</p></body>'), {
                        headers: { 'Content-Type': XHTML }
                    })
            )
        );
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    const bookOf = (load: () => Promise<string | null>) => {
        const unload = vi.fn();
        const book = {
            sections: [{ load, unload, size: 1 }],
            resolveHref: () => null,
            destroy: vi.fn()
        } satisfies Book;
        return { book: guardBook(book) as typeof book, unload };
    };

    it('gives one guarded address for a section, until it is unloaded', async () => {
        const { book, unload } = bookOf(async () => 'blob:book');
        const [section] = book.sections;
        const address = await section.load();
        expect(await section.load()).toBe(address);
        expect(made.size).toBe(1);

        section.unload();
        await vi.waitFor(() => expect(made.size).toBe(0));
        expect(unload).toHaveBeenCalledOnce();
        expect(await section.load()).not.toBe(address);
    });

    it('asks again for a section that failed', async () => {
        const load = vi
            .fn<() => Promise<string | null>>()
            .mockRejectedValueOnce(new Error('lost'))
            .mockResolvedValue('blob:book');
        const { book } = bookOf(load);
        await expect(book.sections[0].load()).rejects.toThrow('lost');
        await expect(book.sections[0].load()).resolves.toMatch(/^blob:/);
    });

    it('leaves nothing behind when the book is closed', async () => {
        const { book, unload } = bookOf(async () => 'blob:book');
        await book.sections[0].load();
        book.destroy();
        await vi.waitFor(() => expect(made.size).toBe(0));
        expect(unload).toHaveBeenCalledOnce();
    });
});
