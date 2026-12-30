// @vitest-environment node
import {
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import HtmlWebpackPlugin from 'html-webpack-plugin';
import { afterAll, describe, expect, it } from 'vitest';
import webpack from 'webpack';

import { checkDelivery } from '../../scripts/lib/delivery-budget.mjs';
import { DeliveryStatsPlugin } from '../../scripts/lib/delivery-stats-plugin.cjs';

const folder = mkdtempSync(join(tmpdir(), 'delivery-budget-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

/** A production build of a few modules, with its statistics. */
async function build(sources: Record<string, string>) {
    const context = join(folder, 'src');
    const outputPath = join(folder, 'stats', 'stats.json');
    mkdirSync(context);
    for (const [name, source] of Object.entries(sources)) {
        writeFileSync(join(context, name), source);
    }

    const modules = await new Promise<string[]>((resolve, reject) => {
        webpack(
            {
                mode: 'production',
                context,
                entry: './index.js',
                output: { path: join(folder, 'dist') },
                plugins: [
                    new HtmlWebpackPlugin({ minify: false }),
                    new DeliveryStatsPlugin({
                        outputPath,
                        bootModules: ['./index.js']
                    })
                ]
            },
            (error, result) => {
                if (error || result?.hasErrors()) {
                    reject(error ?? new Error(result?.toString()));
                    return;
                }
                resolve(
                    (result?.toJson().modules ?? []).map(
                        ({ name }) => `${name}`
                    )
                );
            }
        );
    });
    return { modules, stats: JSON.parse(readFileSync(outputPath, 'utf8')) };
}

describe('the statistics of a build', () => {
    it('hold the page and what its boot module imports, with every module of theirs', async () => {
        const { modules, stats } = await build({
            'index.js':
                "import { open } from './shell.js'; open(); import('./fonts.js');",
            'shell.js':
                "export const open = () => { addEventListener('click', () => import('./studio.js')); };",
            'fonts.js':
                "import { list } from './fontList.js'; console.log(list);",
            'fontList.js': "export const list = ['Inter'];",
            'studio.js': "console.log('studio');"
        });

        // Webpack merged the modules of both chunks, and names only the first of each
        expect(modules).toEqual(
            expect.arrayContaining([
                './index.js + 1 modules',
                './fonts.js + 1 modules'
            ])
        );
        expect(stats).toEqual({
            initial: [
                { files: ['main.js'], modules: ['./index.js', './shell.js'] }
            ],
            startup: [
                {
                    imports: ['./fonts.js'],
                    files: [expect.stringMatching(/^\d+\.js$/)],
                    modules: ['./fontList.js', './fonts.js']
                }
            ]
        });
    });
});

describe('the delivery budget', () => {
    /** A build within its budget, down to the last byte. */
    const delivery = () => ({
        budget: {
            bootModules: ['./index.jsx'],
            ceilings: {
                initial: { files: 1, rawKiB: 2, gzipKiB: 1 },
                startup: { files: 2, rawKiB: 4, gzipKiB: 2 }
            },
            protectedModules: [
                {
                    id: 'studio',
                    pattern: '^\\./studio/',
                    reason: 'Few open it.'
                }
            ]
        },
        stats: {
            initial: [
                {
                    files: ['main.js'],
                    modules: ['./index.jsx', './studioLink.tsx']
                }
            ],
            startup: [
                {
                    imports: ['./fonts.scss'],
                    files: ['fonts.css'],
                    modules: ['./fonts.scss']
                }
            ]
        },
        sources: ['./index.jsx', './studio/page.tsx'],
        readFile: (_name: string) => Buffer.alloc(2048)
    });

    it('accepts a build within its ceilings', () => {
        const { problems, weights } = checkDelivery(delivery());

        expect(problems).toEqual([]);
        expect(weights.initial).toMatchObject({ files: 1, rawKiB: 2 });
        expect(weights.startup).toMatchObject({ files: 2, rawKiB: 4 });
    });

    it('counts a file once, however many chunks name it', () => {
        const input = delivery();
        input.stats.startup[0].files.push('main.js');

        expect(checkDelivery(input).problems).toEqual([]);
    });

    it.each([
        [
            'one file more in the page',
            (input: ReturnType<typeof delivery>) => {
                input.stats.initial[0].files.push('empty.js');
                input.readFile = (name) =>
                    Buffer.alloc(name === 'empty.js' ? 0 : 2048);
            },
            [
                'initial.files is 2, over its ceiling of 1',
                'startup.files is 3, over its ceiling of 2'
            ]
        ],
        [
            'a heavier import at start-up',
            (input: ReturnType<typeof delivery>) => {
                input.readFile = (name) =>
                    Buffer.alloc(name === 'fonts.css' ? 2049 : 2048);
            },
            ['startup.rawKiB is 5, over its ceiling of 4']
        ],
        [
            'files that compress badly',
            (input: ReturnType<typeof delivery>) => {
                let seed = 1;
                input.readFile = () =>
                    Buffer.from(
                        Array.from({ length: 2048 }, () => {
                            seed = (seed * 48271) % 2147483647;
                            return seed % 256;
                        })
                    );
            },
            [
                'initial.gzipKiB is 3, over its ceiling of 1',
                'startup.gzipKiB is 5, over its ceiling of 2'
            ]
        ],
        [
            'a protected module in the page',
            (input: ReturnType<typeof delivery>) => {
                input.stats.initial[0].modules.push('./studio/page.tsx');
            },
            [
                '"studio" is in the first load, in main.js: ./studio/page.tsx. Few open it.'
            ]
        ],
        [
            'a protected module in an import at start-up',
            (input: ReturnType<typeof delivery>) => {
                input.stats.startup[0].modules.push('./studio/page.tsx');
            },
            [
                '"studio" is in the first load, in fonts.css: ./studio/page.tsx. Few open it.'
            ]
        ],
        [
            'a protected module that was renamed',
            (input: ReturnType<typeof delivery>) => {
                input.sources = ['./index.jsx', './atelier/page.tsx'];
            },
            ['the pattern of "studio" matches no file of src: was it renamed?']
        ],
        [
            'a boot module that was renamed',
            (input: ReturnType<typeof delivery>) => {
                input.stats.initial[0].modules[0] = './main.jsx';
            },
            ['boot module ./index.jsx is not in the page: was it renamed?']
        ]
    ])('refuses %s', (_what, change, problems) => {
        const input = delivery();
        change(input);

        expect(checkDelivery(input).problems).toEqual(problems);
    });
});
