// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';

import { setDocumentTitle, setServerName } from './documentTitle';

describe('the title of the browser tab', () => {
    beforeEach(() => {
        setDocumentTitle(undefined);
        setServerName(undefined);
    });

    it('is the product name until a server answers', () => {
        expect(document.title).toBe('Tesserafin');
    });

    it('is the name of the server on a page without a title', () => {
        setServerName('Living room');
        expect(document.title).toBe('Living room');
    });

    it('is the title of the page, whichever comes first', () => {
        setDocumentTitle('Search');
        setServerName('Living room');
        expect(document.title).toBe('Search');
    });

    it.each([undefined, null, ''])(
        'does not keep the previous title when the next page gives %j',
        (title) => {
            setServerName('Living room');
            setDocumentTitle('Search');
            setDocumentTitle(title);
            expect(document.title).toBe('Living room');
        }
    );
});
