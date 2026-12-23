// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';

import { parseAst, transformWithEsbuild } from 'vite';
import { expect, it } from 'vitest';

const FUNCTIONS = new Set([
    'ArrowFunctionExpression',
    'FunctionDeclaration',
    'FunctionExpression'
]);

interface Node {
    type: string;
    callee?: Node & { name?: string; property?: { name?: string } };
    arguments?: Array<{ value?: unknown }>;
}

const isNode = (value: unknown): value is Node =>
    typeof (value as Node | null)?.type === 'string';

/** The keys translated by the code that runs as soon as the module loads. */
function keysTranslatedOnLoad(node: Node): unknown[] {
    if (FUNCTIONS.has(node.type)) return [];

    const callee = node.callee?.property?.name ?? node.callee?.name ?? '';
    const own = /^translate/.test(callee) ? [node.arguments?.[0]?.value] : [];

    return Object.values(node)
        .flat()
        .filter(isNode)
        .reduce((keys, child) => keys.concat(keysTranslatedOnLoad(child)), own);
}

/**
 * The router fetches the code of a page while the dictionary is still loading, so a text translated
 * by a module as it loads can stay a raw key on screen. It would not follow a change of language
 * either.
 */
it('translates texts when they are shown, not when a module loads', async () => {
    const translated: Record<string, unknown[]> = {};

    await Promise.all(
        readdirSync('src', { recursive: true, encoding: 'utf8' })
            .filter((file) => /^(?!.*\.(test|d)\.).*\.[jt]sx?$/.test(file))
            .map(async (path) => {
                const file = `src/${path}`;
                const source = readFileSync(file, 'utf8');
                if (!/\btranslate\w*\(/.test(source)) return;

                const { code } = await transformWithEsbuild(source, file, {
                    loader: file.endsWith('x') ? 'tsx' : 'ts',
                    sourcemap: false
                });
                const keys = keysTranslatedOnLoad(parseAst(code) as Node);
                if (keys.length) translated[file] = keys;
            })
    );

    expect(translated).toEqual({});
});
