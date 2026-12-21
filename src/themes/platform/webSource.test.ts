import { describe, expect, it } from 'vitest';

import {
    ACCOUNT_THEME_SCOPE,
    WEB_SOURCE_MAX_LENGTH,
    compileWebSource,
    localThemeScope,
    validateWebSource
} from './webSource';

const SCOPE =
    ':root[data-rf-local-theme="community.test"]:not([data-rf-protected])';

function compile(css: string) {
    return compileWebSource(css, SCOPE);
}

function compiled(css: string): string {
    const result = compile(css);
    if (!result.ok)
        throw new Error(
            result.issues.map((i) => `${i.line}: ${i.message}`).join('\n')
        );
    return result.css;
}

function refused(css: string): string {
    const result = compile(css);
    expect(result.ok).toBe(false);
    return result.ok ? '' : result.issues.map((i) => i.message).join('\n');
}

describe('compileWebSource: what a theme can do', () => {
    it('scopes a rule on a published slot', () => {
        expect(
            compiled('[data-rf-slot="media-card"] { border-radius: 0; }')
        ).toBe(
            `${SCOPE} [data-rf-slot="media-card"] {\n    border-radius: 0;\n}\n`
        );
    });

    it('compiles :root to the scope itself, for custom properties and page colours', () => {
        expect(
            compiled(':root { --rf-color-primary: #c8402a; --grain: 0.4; }')
        ).toBe(
            `${SCOPE} {\n    --rf-color-primary: #c8402a;\n    --grain: 0.4;\n}\n`
        );
    });

    it('accepts descendants, combinators, variants, ARIA state and pseudo-classes', () => {
        const css = compiled(
            '[data-rf-slot="media-shelf"] > [data-rf-slot="media-card"][data-rf-hover="lift"]:hover img,\n' +
                '[data-rf-slot="tabs"] [data-rf-slot="tab"][aria-selected="true"]:not(:first-child) { transform: translateY(-4px) scale(1.02); }'
        );
        expect(css).toContain(
            `${SCOPE} [data-rf-slot="media-shelf"] > [data-rf-slot="media-card"][data-rf-hover="lift"]:hover img`
        );
        expect(css).toContain('transform: translateY(-4px) scale(1.02)');
    });

    it('accepts drawn imagery: gradients, colour functions, filters, clip paths', () => {
        const css = compiled(
            '[data-rf-slot="home-hero"]::after { content: ""; background: repeating-linear-gradient(90deg, rgb(0 0 0 / 0) 0 18px, color-mix(in oklch, var(--rf-color-primary) 30%, transparent) 18px 26px); clip-path: polygon(0 0, 100% 0, 100% 80%, 0 100%); filter: saturate(1.4) blur(2px); }'
        );
        expect(css).toContain('content: ""');
        expect(css).toContain('repeating-linear-gradient(');
    });

    it('accepts font families with quoted names', () => {
        expect(
            compiled(
                '[data-rf-slot="surface"] h2 { font-family: "Newsreader", Georgia, serif; letter-spacing: -0.02em; }'
            )
        ).toContain('font-family: "Newsreader", Georgia, serif');
    });

    it('keeps @media, @supports and @container, scoped inside', () => {
        const css = compiled(
            '@media (min-width: 900px) and (prefers-color-scheme: dark) { @supports (backdrop-filter: blur(4px)) { [data-rf-slot="surface"] { backdrop-filter: blur(20px); } } }'
        );
        expect(css).toBe(
            `@media (min-width: 900px) and (prefers-color-scheme: dark) {\n@supports (backdrop-filter: blur(4px)) {\n${SCOPE} [data-rf-slot="surface"] {\n    backdrop-filter: blur(20px);\n}\n}\n}\n`
        );
    });

    it('drops comments without moving line numbers', () => {
        const result = compile(
            '/* a\n comment */\n[data-rf-slot="surface"] { colour: red; }'
        );
        expect(result.ok).toBe(true);
        const bad = compile(
            '/* a\n comment */\n[data-rf-slot="surface"] { color: url(x); }'
        );
        expect(bad.ok ? 0 : bad.issues[0].line).toBe(3);
    });
});

describe('compileWebSource: motion always yields to reduced motion', () => {
    it('moves animation and transition under prefers-reduced-motion and outside the app profile', () => {
        const css = compiled(
            '[data-rf-slot="media-card"] { color: red; transition: transform 500ms ease; animation: rise 1s both; }\n@keyframes rise { from { opacity: 0; animation-timing-function: ease-out; } to { opacity: 1; } }'
        );
        expect(css).toContain(
            `${SCOPE} [data-rf-slot="media-card"] {\n    color: red;\n}`
        );
        expect(css).toContain(
            `@media (prefers-reduced-motion: no-preference) {\n${SCOPE}:not([data-rf-reduced-motion]) [data-rf-slot="media-card"] {\n    transition: transform 500ms ease;\n    animation: rft-rise 1s both;\n}\n}`
        );
        expect(css).toContain(
            '@keyframes rft-rise {\n    from {\n        opacity: 0;\n        animation-timing-function: ease-out;\n    }'
        );
    });

    it("does not rename an identifier that is not one of the theme's keyframes", () => {
        expect(
            compiled(
                '[data-rf-slot="tab"] { animation: spin 1s linear infinite; }'
            )
        ).toContain('animation: spin 1s linear infinite');
    });
});

describe('compileWebSource: the boundary', () => {
    it.each([
        [
            'url()',
            '[data-rf-slot="surface"] { background: url(https://evil.example/x.png); }',
            'url() is not accepted'
        ],
        [
            'url() in a custom property',
            ':root { --x: url(/x.png); }',
            'url() is not accepted'
        ],
        [
            'image-set()',
            '[data-rf-slot="surface"] { background-image: image-set("x.png" 1x); }',
            'image-set() is not accepted'
        ],
        [
            'attr()',
            '[data-rf-slot="surface"]::after { width: attr(data-x px); }',
            'attr() is not accepted'
        ],
        [
            'expression()',
            '[data-rf-slot="surface"] { width: expression(alert(1)); }',
            'expression() is not accepted'
        ],
        [
            '@import',
            '@import "x.css";\n[data-rf-slot="surface"] { color: red; }',
            '@import is not accepted'
        ],
        [
            '@font-face',
            '@font-face { font-family: X; }',
            '@font-face is not accepted'
        ],
        [
            '@layer',
            '@layer base { [data-rf-slot="surface"] { color: red; } }',
            '@layer is not accepted'
        ],
        [
            'behavior',
            '[data-rf-slot="surface"] { behavior: x; }',
            '"behavior" may not be set'
        ],
        [
            '-moz-binding',
            '[data-rf-slot="surface"] { -moz-binding: none; }',
            '"-moz-binding" may not be set'
        ],
        [
            'all',
            '[data-rf-slot="surface"] { all: unset; }',
            '"all" may not be set'
        ],
        [
            '!important',
            '[data-rf-slot="surface"] { color: red !important; }',
            '!important is not accepted'
        ],
        [
            'backslash escape',
            '[data-rf-slot="surface"] { background: u\\72l(x); }',
            'Backslash escapes are not accepted'
        ],
        [
            '<',
            '[data-rf-slot="surface"] { color: red; } </style><script>',
            '"<" has no use'
        ],
        [
            'text in content',
            '[data-rf-slot="surface"]::before { content: "Session expired: call 0800"; }',
            'a theme decorates, it does not write text'
        ],
        [
            'content off a pseudo-element',
            '[data-rf-slot="surface"] { content: ""; }',
            'only accepted on ::before and ::after'
        ],
        [
            'quoted text outside fonts',
            '[data-rf-slot="surface"] { width: "x"; }',
            'Quoted text is not accepted'
        ],
        [
            'outline on focus',
            '[data-rf-slot="tab"]:focus-visible { outline: none; }',
            'the focus ring belongs to the app'
        ],
        [
            'outline-width on focus through :is()',
            '[data-rf-slot="tab"]:is(:focus) { outline-width: 0; }',
            'the focus ring belongs to the app'
        ],
        [
            'nested rules',
            '[data-rf-slot="surface"] { color: red; & img { color: blue; } }',
            'Nested rules are not accepted'
        ],
        [
            'unclosed block',
            '[data-rf-slot="surface"] { color: red;',
            'never closed'
        ],
        ['unclosed comment', '/* x', 'never closed'],
        [
            'too long',
            `:root { --x: ${'a'.repeat(WEB_SOURCE_MAX_LENGTH)}; }`,
            'the limit is'
        ]
    ])('refuses %s', (_label, css, message) => {
        expect(refused(css)).toContain(message);
    });

    it.each([
        [
            'a class',
            '.MuiButton-root { color: red; }',
            'classes and ids are internal'
        ],
        [
            'an id',
            '#root [data-rf-slot="surface"] { color: red; }',
            'classes and ids are internal'
        ],
        [
            'a selector with no slot',
            'button { display: none; }',
            'must name a published slot'
        ],
        [
            'an unpublished slot',
            '[data-rf-slot="login-form"] { display: none; }',
            'is not a published slot'
        ],
        [
            'the protected attribute',
            '[data-rf-protected] [data-rf-slot="surface"] { color: red; }',
            "belongs to the app's scope"
        ],
        [
            'the theme attribute',
            '[data-rf-theme="official.glass"] [data-rf-slot="surface"] { color: red; }',
            "belongs to the app's scope"
        ],
        [
            'an arbitrary attribute',
            '[data-rf-slot="surface"] input[value="a"] { color: red; }',
            'is not a published attribute'
        ],
        [
            'attribute operators',
            '[data-rf-slot^="sur"] { color: red; }',
            'attribute selectors are accepted'
        ],
        [
            'html and body',
            'body [data-rf-slot="surface"] { color: red; }',
            '<body> cannot be selected'
        ],
        [
            ':has()',
            '[data-rf-slot="surface"]:has(img) { color: red; }',
            ':has() is not an accepted'
        ],
        [
            ':root inside a selector',
            ':root [data-rf-slot="surface"] { color: red; }',
            ':root is not an accepted'
        ],
        [
            'an unknown pseudo-element',
            '[data-rf-slot="surface"]::part(x) { color: red; }',
            'is not an accepted pseudo-element'
        ],
        [
            'a pseudo-element mid-selector',
            '[data-rf-slot="surface"]::before img { color: red; }',
            'must end the selector'
        ],
        [
            'a leading combinator',
            '> [data-rf-slot="surface"] { color: red; }',
            'may not start with'
        ],
        [
            'combinators inside :not()',
            '[data-rf-slot="surface"]:not(a b) { color: red; }',
            'compound selectors only'
        ]
    ])('refuses %s', (_label, css, message) => {
        expect(refused(css)).toContain(message);
    });

    it('rejects the whole source when one rule fails, and reports every failing line', () => {
        const result = compile(
            '[data-rf-slot="surface"] { color: red; }\n.x { color: red; }\n[data-rf-slot="tab"] { background: url(x); }'
        );
        expect(result.ok).toBe(false);
        expect(result.ok ? [] : result.issues.map((i) => i.line)).toEqual([
            2, 3
        ]);
    });
});

describe('scopes', () => {
    it('builds the local scope only from a manifest-shaped id', () => {
        expect(localThemeScope('community.abyss')).toBe(
            ':root[data-rf-local-theme="community.abyss"]:not([data-rf-protected])'
        );
        expect(localThemeScope('x"] body, [y')).toBeNull();
    });

    it('keeps protected surfaces out of the account scope', () => {
        expect(ACCOUNT_THEME_SCOPE).toContain(':not([data-rf-protected])');
        expect(ACCOUNT_THEME_SCOPE).toContain(':not([data-rf-local-theme])');
    });
});

describe('validateWebSource', () => {
    it('accepts no source and kind none', () => {
        expect(validateWebSource(undefined)).toEqual([]);
        expect(validateWebSource({ kind: 'none' })).toEqual([]);
    });

    it('reports issues with their line, under the manifest path', () => {
        expect(
            validateWebSource({ kind: 'css', css: '\n.x { color: red; }' })
        ).toEqual([
            {
                path: '$.renderers.web.source.css',
                message:
                    'Line 2: ".x": classes and ids are internal and may change; address a published slot instead.'
            }
        ]);
    });

    it('requires the CSS text for kind css, and refuses it for kind none', () => {
        expect(validateWebSource({ kind: 'css' })).toHaveLength(1);
        expect(validateWebSource({ kind: 'none', css: '' })).toHaveLength(1);
    });
});
