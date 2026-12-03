#!/usr/bin/env node
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const legacyPackages = ['@jellyfin/sdk', 'jellyfin-apiclient'];
const legacyImport =
    /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|^\s*import\s+)['"](?:@jellyfin\/sdk|jellyfin-apiclient)(?:\/[^'"]*)?['"]/m;
const extensions = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs']);
const failures = [];

function checkImports(folder) {
    for (const entry of readdirSync(path.join(root, folder), {
        withFileTypes: true
    })) {
        const relative = path.join(folder, entry.name);
        if (entry.isSymbolicLink()) {
            failures.push(
                `${relative}: cannot verify imports through a symlink`
            );
        } else if (entry.isDirectory()) {
            checkImports(relative);
        } else if (
            extensions.has(path.extname(relative)) &&
            legacyImport.test(readFileSync(path.join(root, relative), 'utf8'))
        ) {
            failures.push(`${relative}: import the Tesserafin SDK`);
        }
    }
}

const manifest = JSON.parse(
    readFileSync(path.join(root, 'package.json'), 'utf8')
);
const lock = JSON.parse(
    readFileSync(path.join(root, 'package-lock.json'), 'utf8')
);
for (const name of legacyPackages) {
    if (
        ['dependencies', 'devDependencies', 'optionalDependencies'].some(
            (key) => manifest[key]?.[name]
        ) ||
        Object.keys(lock.packages).some((entry) =>
            entry.endsWith(`node_modules/${name}`)
        )
    ) {
        failures.push(
            `${name}: remove the dependency and its installed resolution`
        );
    }
}
checkImports('src');
checkImports('tests');
if (failures.length) {
    for (const failure of failures) console.error(failure);
    process.exitCode = 1;
} else {
    console.log(
        'verify:legacy-sdk-imports - OK: no Jellyfin API imports or packages.'
    );
}
