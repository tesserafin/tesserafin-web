import { expect, type Page, type Response } from '@playwright/test';

/**
 * Waits for a call of the page to the server, and checks that it carried the session and succeeded.
 *
 * @param path What the path of the address must match.
 */
export async function waitAuthenticatedOk(
    page: Page,
    path: RegExp,
    method = 'GET'
): Promise<Response> {
    const response = await page.waitForResponse(
        (candidate) =>
            path.test(new URL(candidate.url()).pathname) &&
            candidate.request().method() === method,
        { timeout: 20_000 }
    );
    expect(
        await response.request().headerValue('authorization'),
        `${method} ${path} must carry the session token`
    ).toMatch(/^MediaBrowser .*Token="[^"]+"/);
    expect(
        response.status(),
        `${method} ${response.url()} must succeed`
    ).toBeLessThan(300);
    return response;
}

/** The same check, for a call that `action` causes. */
export async function expectAuthenticatedOk(
    page: Page,
    path: RegExp,
    method: string,
    action: () => Promise<unknown>
): Promise<Response> {
    const [response] = await Promise.all([
        waitAuthenticatedOk(page, path, method),
        action()
    ]);
    return response;
}

/** Opens a page of the dashboard. Only the hash changes: the document and its session stay. */
export async function openDashboardRoute(page: Page, route: string) {
    await page.evaluate((hash) => {
        window.location.hash = hash;
    }, `#/dashboard/${route}`);
}
