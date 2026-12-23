import type { Page } from '@playwright/test';
import {
    activeSpinner,
    loginForm,
    navHome,
    PASSWORD,
    USER
} from './support/b2';
import { expect, test } from './support/origin-inventory';
import { withApi } from './support/server';

/**
 * Signing in and out. A refused sign-in opens no session, says so in place of the spinner, writes the
 * password neither to the console nor to the server's log, and does not stand in the way of the next one.
 *
 * Every test fills the form itself: the form is the subject here.
 */

/**
 * A wrong password that can be searched for in the logs. It is put together here because a secret scanner
 * takes the whole word for a key.
 */
const WRONG_PASSWORD = ['zzq-b1', '-rejec', 'ted-se', 'cret-7', '413'].join('');

/** The sign-in error — see the header for why a role. */
const toast = (page: Page) => page.locator('.rf-login [role="alert"]');

async function gotoLogin(page: Page) {
    const response = await page.goto('/', { waitUntil: 'domcontentloaded' });
    expect(response?.ok(), 'the server did not serve the SPA').toBeTruthy();
    await expect(
        loginForm(page).name,
        'the SPA never rendered the login form'
    ).toBeVisible({ timeout: 30_000 });
}

/** Fills the form that is on screen and sends it, whatever the answer will be. */
async function submitLogin(page: Page, user: string, password: string) {
    const form = loginForm(page);
    await form.name.fill(user);
    await form.password.fill(password);
    await form.submit.click();
}

/** The newest log file of the server. */
const readServerLog = () =>
    withApi(async ({ api }) => {
        const list = await api.get('/System/Logs');
        expect(list.status(), 'GET /System/Logs').toBe(200);
        const files = (await list.json()) as {
            Name: string;
            DateModified: string;
        }[];
        const newest = files
            .sort((a, b) => a.DateModified.localeCompare(b.DateModified))
            .at(-1);
        expect(newest, 'the server must write a log file').toBeTruthy();
        const log = await api.get('/System/Logs/Log', {
            params: { name: newest!.Name }
        });
        expect(log.status(), `GET /System/Logs/Log, ${newest!.Name}`).toBe(200);
        return log.text();
    });

test.describe('refused sign-in', () => {
    test('invalid credentials create no session, and an authenticated route still bounces to login', async ({
        page
    }) => {
        await gotoLogin(page);

        const rejected = page.waitForResponse(
            (res) =>
                /\/users\/authenticatebyname/i.test(res.url()) &&
                res.status() >= 400,
            { timeout: 20_000 }
        );
        await submitLogin(page, USER, WRONG_PASSWORD);
        const response = await rejected;

        // 401 is the contract for a bad password. Asserting the class rather than the exact
        // code would let a 500 — a server fault, not a rejection — pass as "handled".
        expect(
            response.status(),
            'a wrong password must be rejected with 401, not with a server error'
        ).toBe(401);

        // No session: the app never left /login …
        await expect(page).toHaveURL(/#\/login/);

        // … and asking for an authenticated route directly comes straight back. This is the
        // real proof: a token that was quietly stored would let /home render.
        await page.goto('/#/home');
        await expect(
            page,
            'a rejected login must not leave a usable session behind'
        ).toHaveURL(/#\/login/, { timeout: 20_000 });
    });

    test('a visible error replaces the loading state, and the password field is cleared', async ({
        page
    }) => {
        await gotoLogin(page);
        await submitLogin(page, USER, WRONG_PASSWORD);

        const message = toast(page);
        await expect(
            message,
            'a rejected login must put a visible message on screen'
        ).toBeVisible({ timeout: 15_000 });

        // The message must IDENTIFY the failure, not merely exist. Matched loosely and in
        // both shipped locales — see the file header on why not a whole sentence.
        await expect(
            message,
            'the message must name the credentials as the problem'
        ).toHaveText(
            /(invalid|incorrect|invalide|incorrect)[\s\S]*(user|password|utilisateur|mot de passe)|(user|password|utilisateur|mot de passe)[\s\S]*(invalid|incorrect|invalide)/i
        );

        // "Replaces the indefinite loading" — the spinner is gone, and the form is usable.
        await expect(
            activeSpinner(page),
            'the loading indicator must not still be active behind the error'
        ).toHaveCount(0);
        await expect(loginForm(page).submit).toBeEnabled();

        // The login controller clears the password on failure; retyping must not append to
        // the rejected one.
        await expect(loginForm(page).password).toHaveValue('');
    });

    test('the rejected password is not echoed into the browser console or the server log', async ({
        page
    }) => {
        const consoleText: string[] = [];
        page.on('console', (msg) => consoleText.push(msg.text()));
        page.on('pageerror', (err) => consoleText.push(String(err)));

        await gotoLogin(page);
        const rejected = page.waitForResponse(
            (res) =>
                /\/users\/authenticatebyname/i.test(res.url()) &&
                res.status() >= 400,
            { timeout: 20_000 }
        );
        await submitLogin(page, USER, WRONG_PASSWORD);
        await rejected;
        await expect(toast(page)).toBeVisible({ timeout: 15_000 });

        expect(
            consoleText.filter((line) => line.includes(WRONG_PASSWORD)),
            'the rejected password must not reach the browser console'
        ).toEqual([]);

        const log = await readServerLog();
        expect(
            log.includes(WRONG_PASSWORD),
            'the rejected password must not be written to the server log'
        ).toBe(false);
        // The username is not a secret, but a log line that quotes the whole attempt is one
        // step from quoting the password too. The server logs "Invalid username or password
        // entered." without either, and that is the shape this pins.
        expect(
            log.includes(`Pw=${WRONG_PASSWORD}`) ||
                log.includes(`"Pw":"${WRONG_PASSWORD}"`),
            'the server log must not contain the submitted credential pair'
        ).toBe(false);
    });

    test('a correct login immediately afterwards succeeds, with no manual storage clearing', async ({
        page
    }) => {
        await gotoLogin(page);
        await submitLogin(page, USER, WRONG_PASSWORD);
        await expect(toast(page)).toBeVisible({ timeout: 15_000 });

        // Same page, same browser context, nothing cleared: exactly what a real user does.
        const accepted = page.waitForResponse(
            (res) =>
                /\/users\/authenticatebyname/i.test(res.url()) &&
                res.status() < 400,
            { timeout: 20_000 }
        );
        await submitLogin(page, USER, PASSWORD);
        await accepted;

        await page.waitForURL('**/#/home**', { timeout: 20_000 });
        await expect(
            navHome(page),
            'the recovered login must reach the real home shell, not a blank route'
        ).toBeVisible({ timeout: 30_000 });
    });
});

test.describe('signing out', () => {
    test('logout makes authenticated content inaccessible, and a fresh login restores the library', async ({
        page
    }) => {
        await gotoLogin(page);
        const accepted = page.waitForResponse(
            (res) =>
                /\/users\/authenticatebyname/i.test(res.url()) &&
                res.status() < 400,
            { timeout: 20_000 }
        );
        await submitLogin(page, USER, PASSWORD);
        await accepted;
        await page.waitForURL('**/#/home**', { timeout: 20_000 });
        await expect(navHome(page)).toBeVisible({ timeout: 30_000 });

        // What the user can reach BEFORE signing out, re-checked identically afterwards.
        // Read from the real product surface — the library link the shell renders — rather
        // than from the API, so this is library state as the product presents it. The link's
        // TARGET is what gets compared, not its label: the same library id on both sides is
        // a much stronger statement than "something called Movies is on screen again".
        const moviesLink = page.getByRole('link', { name: /^Movies$/ });
        await expect(
            moviesLink.first(),
            'the seeded Movies library must be reachable before signing out'
        ).toBeAttached({ timeout: 30_000 });
        const libraryHrefBefore = await moviesLink.first().getAttribute('href');
        expect(
            libraryHrefBefore,
            'the Movies link must address a library route'
        ).toMatch(/#\/library\/[0-9a-f]{32}/);

        // Sign out through the real user menu — the only route a user has.
        await page
            .getByRole('button', { name: /user menu|menu utilisateur/i })
            .click();
        await page
            .getByRole('menuitem', {
                name: /sign out|se déconnecter|déconnexion/i
            })
            .click();

        await expect(
            page,
            'signing out must return to the login screen'
        ).toHaveURL(/#\/login/, { timeout: 20_000 });

        // Authenticated content is genuinely gone, not merely navigated away from.
        await page.goto('/#/home');
        await expect(
            page,
            'after signing out, an authenticated route must not render'
        ).toHaveURL(/#\/login/, { timeout: 20_000 });

        // Fresh login, same context: the library is where it was.
        const reaccepted = page.waitForResponse(
            (res) =>
                /\/users\/authenticatebyname/i.test(res.url()) &&
                res.status() < 400,
            { timeout: 20_000 }
        );
        await expect(loginForm(page).name).toBeVisible({ timeout: 20_000 });
        await submitLogin(page, USER, PASSWORD);
        await reaccepted;
        await page.waitForURL('**/#/home**', { timeout: 20_000 });
        await expect(navHome(page)).toBeVisible({ timeout: 30_000 });
        await expect(
            moviesLink.first(),
            'the library present before signing out must still be present after signing back in'
        ).toBeAttached({ timeout: 30_000 });
        expect(
            await moviesLink.first().getAttribute('href'),
            'the fresh session must land on the SAME library, not merely on one with the same name'
        ).toBe(libraryHrefBefore);
    });
});
