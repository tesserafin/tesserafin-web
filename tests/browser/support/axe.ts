import type { Page } from '@playwright/test';

import { formatViolations, scanPage } from '../../e2e/support/axe';
import { expect } from '../../support/test';

interface Scope {
    /** The part of the page to look at. All of it by default. */
    within?: string;
    /** Rules known to be broken there. */
    except?: string[];
}

/** Fails when the page breaks an accessibility rule. */
export async function expectAccessible(
    page: Page,
    { within, except = [] }: Scope = {}
): Promise<void> {
    const result = await scanPage(page, within ? [within] : undefined);
    // A scan that applied no rule would not find anything either.
    expect(result.passCount).toBeGreaterThan(0);
    expect(
        result.violations.filter(({ id }) => !except.includes(id)),
        formatViolations(result)
    ).toEqual([]);
}
