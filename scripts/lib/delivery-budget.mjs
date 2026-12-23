import { gzipSync } from 'node:zlib';

/**
 * What a visitor downloads for some chunks. Each file is compressed on its own, as it is sent.
 *
 * @param {{ files: string[] }[]} chunks
 * @param {(name: string) => Buffer} readFile
 */
export function weigh(chunks, readFile) {
    const names = new Set(chunks.flatMap((chunk) => chunk.files));
    const list = [...names]
        .map((name) => {
            const content = readFile(name);
            return {
                name,
                rawKiB: content.length / 1024,
                gzipKiB: gzipSync(content).length / 1024
            };
        })
        .sort((a, b) => b.gzipKiB - a.gzipKiB);
    const total = (unit) => list.reduce((sum, file) => sum + file[unit], 0);
    return {
        list,
        files: list.length,
        rawKiB: total('rawKiB'),
        gzipKiB: total('gzipKiB')
    };
}

function overCeilings(weights, ceilings) {
    return Object.entries(ceilings).flatMap(([tier, units]) =>
        Object.entries(units)
            .filter(([unit, ceiling]) => weights[tier][unit] > ceiling)
            .map(
                ([unit, ceiling]) =>
                    `${tier}.${unit} is ${Math.ceil(weights[tier][unit])}, over its ceiling of ${ceiling}`
            )
    );
}

/** The modules a rule keeps out of the first load, and that are in it. */
function trespassers({ id, pattern, reason }, chunks) {
    const matches = new RegExp(pattern);
    return chunks
        .map(({ files, modules }) => ({
            files,
            found: modules.filter((name) => matches.test(name))
        }))
        .filter(({ found }) => found.length > 0)
        .map(
            ({ files, found }) =>
                `"${id}" is in the first load, in ${files.join(', ')}: ${found.join(', ')}. ${reason}`
        );
}

/** Names of the budget that no longer stand for anything, and so would let everything pass. */
function deadNames({ bootModules, protectedModules }, stats, sources) {
    const inPage = new Set(stats.initial.flatMap(({ modules }) => modules));
    return [
        ...bootModules
            .filter((name) => !inPage.has(name))
            .map(
                (name) =>
                    `boot module ${name} is not in the page: was it renamed?`
            ),
        ...protectedModules
            .filter(
                ({ pattern }) =>
                    !sources.some((name) => new RegExp(pattern).test(name))
            )
            .map(
                ({ id }) =>
                    `the pattern of "${id}" matches no file of src: was it renamed?`
            )
    ];
}

/**
 * Compares a build with webpack.delivery-budget.json.
 *
 * @param {object} options
 * @param {object} options.budget
 * @param {{ initial: object[], startup: object[] }} options.stats What DeliveryStatsPlugin wrote.
 * @param {(name: string) => Buffer} options.readFile Reads a file of the build.
 * @param {string[]} options.sources The files of `src`, named as webpack names modules.
 */
export function checkDelivery({ budget, stats, readFile, sources }) {
    const firstLoad = [...stats.initial, ...stats.startup];
    const weights = {
        initial: weigh(stats.initial, readFile),
        startup: weigh(firstLoad, readFile)
    };
    return {
        weights,
        problems: [
            ...overCeilings(weights, budget.ceilings),
            ...budget.protectedModules.flatMap((rule) =>
                trespassers(rule, firstLoad)
            ),
            ...deadNames(budget, stats, sources)
        ]
    };
}
