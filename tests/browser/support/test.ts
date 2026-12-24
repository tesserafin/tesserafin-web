/** The `test` of the suites that need a server: `serve()` starts one, for the page of the test or another. */
import type { Page } from '@playwright/test';

import { expect, test as base } from '../../support/test';
import { Server, type ServerOptions } from './server';

const PHONE = { width: 390, height: 844 };

export type Serve = (
    options?: ServerOptions & { on?: Page }
) => Promise<Server>;

export const test = base.extend<{ serve: Serve }>({
    serve: async ({ page }, use) => {
        const servers: Server[] = [];
        await use(async ({ on = page, ...options } = {}) => {
            const { width } = on.viewportSize() ?? { width: 0 };
            if (options.layout === 'mobile' && width > 600)
                await on.setViewportSize(PHONE);
            const server = await Server.start(on, options);
            servers.push(server);
            return server;
        });
        expect(
            servers.flatMap(({ undeclared }) => undeclared),
            'questions without an answer'
        ).toEqual([]);
    }
});

export { expect };
