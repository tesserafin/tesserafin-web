import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Page } from '@playwright/test';

/**
 * Puts axe on the page and scans it.
 *
 * The engine is a file of this repository, see `tests/e2e/vendor/README.md`, and is refused when its hash
 * is not {@link AXE_SHA256}. No rule is turned off; a caller can only narrow the scan to a part of the page.
 */

/** From the root of the repository: the suite is compiled to CommonJS, which has no `import.meta`. */
const AXE_PATH = resolve(process.cwd(), 'tests', 'e2e', 'vendor', 'axe.min.js');

/** axe-core 4.12.1, `package/axe.min.js` from the official npm tarball. */
export const AXE_SHA256 =
    '66a8aaa95a8b044a7fd74a5435873bf04ff65a1ca75567c921b7509742085a14';
export const AXE_VERSION = '4.12.1';

export type AxeImpact = 'minor' | 'moderate' | 'serious' | 'critical';

export interface AxeViolation {
    id: string;
    impact: AxeImpact | null;
    help: string;
    nodes: string[];
}

export interface AxeResult {
    /** The engine version axe itself reports, cross-checked against {@link AXE_VERSION}. */
    engineVersion: string;
    violations: AxeViolation[];
    /** Violation counts keyed by impact, including impacts with zero occurrences. */
    bySeverity: Record<AxeImpact, number>;
    /** Rules that ran and found nothing wrong — proof the scan was not a no-op. */
    passCount: number;
    /** Rules axe could not decide, reported rather than dropped. */
    incompleteCount: number;
}

let cachedSource: string | null = null;

/** Reads the vendored engine and refuses it unless the content hash is the pinned one. */
function axeSource(): string {
    if (cachedSource !== null) return cachedSource;
    const source = readFileSync(AXE_PATH, 'utf8');
    const actual = createHash('sha256')
        .update(readFileSync(AXE_PATH))
        .digest('hex');
    if (actual !== AXE_SHA256) {
        throw new Error(
            `tests/e2e/vendor/axe.min.js does not match its pinned SHA-256.\n` +
                `  expected ${AXE_SHA256}\n` +
                `  actual   ${actual}\n` +
                'The accessibility engine is pinned by content. If the update is intended, ' +
                'change AXE_SHA256 and tests/e2e/vendor/README.md in the same commit.'
        );
    }
    cachedSource = source;
    return source;
}

/**
 * Injects axe into the live page and scans it.
 *
 * @param include Optional CSS selectors to scan instead of the whole document. Omit it for a full
 *   page scan; pass one only when the test's own comment says why a narrower scope is the honest
 *   scope for that state.
 */
export async function scanPage(
    page: Page,
    include?: string[]
): Promise<AxeResult> {
    await page.addScriptTag({ content: axeSource() });

    const raw = await page.evaluate(async (includeSelectors) => {
        // biome-ignore lint/suspicious/noExplicitAny: axe attaches itself to window at runtime.
        const axe = (window as any).axe;
        if (!axe) {
            throw new Error(
                'axe did not attach to window — the engine was not injected'
            );
        }
        const context =
            includeSelectors && includeSelectors.length > 0
                ? { include: includeSelectors.map((s) => [s]) }
                : undefined;
        // `runOnly` restricts to the WCAG 2.0/2.1 A and AA rule sets plus axe's own
        // best-practice set. It is a scope statement, not an exclusion: every rule inside those
        // sets runs, and nothing is individually disabled.
        const options = {
            runOnly: {
                type: 'tag',
                values: [
                    'wcag2a',
                    'wcag2aa',
                    'wcag21a',
                    'wcag21aa',
                    'best-practice'
                ]
            },
            resultTypes: ['violations', 'incomplete']
        };
        const results = context
            ? await axe.run(context, options)
            : await axe.run(options);
        return {
            engineVersion: String(results.testEngine?.version ?? 'unknown'),
            passCount: Array.isArray(results.passes)
                ? results.passes.length
                : 0,
            incompleteCount: Array.isArray(results.incomplete)
                ? results.incomplete.length
                : 0,
            violations: (results.violations ?? []).map(
                // biome-ignore lint/suspicious/noExplicitAny: axe's own result shape.
                (v: any) => ({
                    id: String(v.id),
                    impact: v.impact ?? null,
                    help: String(v.help),
                    // `target` is a selector array; joining keeps the record readable and
                    // carries no user data, no token and no media path.
                    nodes: (v.nodes ?? [])
                        // biome-ignore lint/suspicious/noExplicitAny: axe's own node shape.
                        .map((n: any) => (n.target ?? []).join(' '))
                        .slice(0, 8)
                })
            )
        };
    }, include);

    const bySeverity: Record<AxeImpact, number> = {
        minor: 0,
        moderate: 0,
        serious: 0,
        critical: 0
    };
    for (const violation of raw.violations) {
        if (violation.impact && violation.impact in bySeverity) {
            bySeverity[violation.impact as AxeImpact] += 1;
        }
    }

    return { ...raw, bySeverity } as AxeResult;
}

/** A one-line-per-violation rendering, safe to paste into an issue comment. */
export function formatViolations(result: AxeResult): string {
    if (result.violations.length === 0) return 'none';
    return result.violations
        .map(
            (v) =>
                `${v.impact ?? 'unknown'} · ${v.id} · ${v.help} · ${v.nodes.length} node(s): ${v.nodes.join(', ')}`
        )
        .join('\n');
}
