/// <reference types="vite/client" />
import { readFileSync } from 'node:fs';

import type { Plugin } from 'vite';
import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';

/**
 * Load `.html` as a default-exported string, the way webpack's `asset/source` does in
 * `webpack.common.js`.
 *
 * Legacy view templates and dialog templates are imported as modules by production code
 * (`import template from './foo.template.html'`). Without this, vite hands the file to its JS
 * import analysis and every test that transitively reaches one of them dies with "content contains
 * invalid JS syntax" — a bundler-parity gap, not a defect in the code under test. Matching the
 * bundler here is what lets a legacy controller be exercised as-is.
 */
function htmlAsString(): Plugin {
    return {
        name: 'tesserafin:html-as-string',
        enforce: 'pre',
        load(id) {
            const path = id.split('?')[0];
            if (!path.endsWith('.html')) return null;
            return `export default ${JSON.stringify(readFileSync(path, 'utf8'))};`;
        }
    };
}

export default defineConfig({
    plugins: [tsconfigPaths(), htmlAsString()],
    test: {
        coverage: {
            include: ['src']
        },
        environment: 'jsdom',
        // Playwright takes the `*.spec.ts` files, and node the tests of `scripts` and `tools`.
        include: ['{src,tests,tesserafin-design}/**/*.test.{js,ts,tsx}'],
        restoreMocks: true
    }
});
