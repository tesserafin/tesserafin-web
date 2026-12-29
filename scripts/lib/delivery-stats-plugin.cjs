/**
 * Writes what the first load downloads, for `npm run verify:delivery-budget`: the chunks index.html
 * asks for, and those the boot modules import as soon as they run. Each one comes with its files
 * and with the modules of this repository it holds.
 *
 * `webpack --json` has all of it, in 530 MB that Node cannot read back.
 */
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { dirname, join } = require('node:path');

const unique = (values) => [...new Set(values)].sort();

/** The scripts and style sheets of an HTML page, by the name of their file. Webpack drops the quotes it can. */
function filesOfPage(html) {
    return [...html.matchAll(/<(script|link)\b[^>]*>/gi)]
        .filter(
            ([tag, name]) =>
                name.toLowerCase() === 'script' ||
                /\srel="?stylesheet\b/i.test(tag)
        )
        .map(([tag]) => /\s(?:src|href)=(?:"([^"]+)"|([^\s">]+))/i.exec(tag))
        .filter(Boolean)
        .map(([, quoted, bare]) => quoted ?? bare)
        .map((url) =>
            decodeURIComponent(url.split('?')[0]).replace(/^\.?\//, '')
        );
}

/** Webpack merges modules into one, and names only the first of them. */
function sourceModules(module) {
    const members = [...(module.modules ?? [])];
    return members.length > 0 ? members.flatMap(sourceModules) : [module];
}

const nameOf = (module, { requestShortener }) =>
    module?.readableIdentifier(requestShortener).replaceAll('\\', '/');

/** The chunks of the page, each with the files the page asks for. */
function pageChunks({ chunks, outputOptions }) {
    // As it was written: webpack renames style sheets after their tags are made
    const page = readFileSync(join(outputOptions.path, 'index.html'), 'utf8');
    const found = new Map();
    for (const file of filesOfPage(page)) {
        const chunk = [...chunks].find(({ files }) => files.has(file));
        if (!chunk) {
            throw new Error(
                `index.html asks for ${file}, which no chunk contains`
            );
        }
        found.set(chunk, [...(found.get(chunk) ?? []), file]);
    }
    return found;
}

/** The chunks the boot modules import, each with the requests that import it. */
function importedChunks(compilation, bootModules) {
    const found = new Map();
    for (const { chunks, origins } of compilation.chunkGroups) {
        const imports = origins
            .filter(({ module }) =>
                bootModules.includes(nameOf(module, compilation))
            )
            .map(({ request }) => request);
        if (imports.length === 0) continue;
        for (const chunk of chunks) {
            found.set(chunk, [...(found.get(chunk) ?? []), ...imports]);
        }
    }
    return found;
}

/** The modules of a chunk that come from this repository. */
function modulesOf(chunk, compilation) {
    return unique(
        [...compilation.chunkGraph.getChunkModulesIterable(chunk)]
            .flatMap(sourceModules)
            .map((module) => nameOf(module, compilation))
            .filter(
                (name) =>
                    name.startsWith('./') && !name.includes('node_modules')
            )
    );
}

class DeliveryStatsPlugin {
    /**
     * @param {{ outputPath: string, bootModules: string[] }} options
     */
    constructor(options) {
        this.options = options;
    }

    apply(compiler) {
        const { outputPath, bootModules } = this.options;
        compiler.hooks.done.tap('DeliveryStatsPlugin', ({ compilation }) => {
            if (compilation.errors.length > 0) return;

            const page = pageChunks(compilation);
            const imported = importedChunks(compilation, bootModules);
            const stats = {
                initial: [...page].map(([chunk, files]) => ({
                    files: unique(files),
                    modules: modulesOf(chunk, compilation)
                })),
                startup: [...imported]
                    .filter(([chunk]) => !page.has(chunk))
                    .map(([chunk, imports]) => ({
                        imports: unique(imports),
                        files: unique(chunk.files),
                        modules: modulesOf(chunk, compilation)
                    }))
            };
            mkdirSync(dirname(outputPath), { recursive: true });
            writeFileSync(outputPath, `${JSON.stringify(stats, null, 4)}\n`);
        });
    }
}

module.exports = { DeliveryStatsPlugin };
