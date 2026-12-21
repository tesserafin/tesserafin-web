/**
 * The Web source layer (RFC-0007 §7): a theme's own CSS, compiled through an isolated boundary.
 *
 * ## What this module is
 *
 * A pure function from untrusted CSS text to CSS the app may insert. It never touches the DOM, the
 * network or any global, so it runs the same in a test, in the importer and in the renderer. It is
 * an ALLOW-LIST compiler, not a sanitiser: the output is rebuilt from pieces that each passed a
 * check, and one failed check rejects the whole source — nothing is stripped and kept. That is the
 * same rule `validateManifest` applies to a manifest (RFC-0007 §6.2).
 *
 * ## The boundary, rule by rule (RFC-0007 §6.1)
 *
 * - **No network, no files.** No function that can fetch is accepted: `url()`, `image-set()`,
 *   `src()`, `attr()` and `@import` are not in the vocabulary, and backslash escapes are refused
 *   outright, so `u\72l(` cannot spell one either. Images and fonts arrive with theme packages
 *   (RFC-0007 §7.3), never through CSS.
 * - **No executable surface.** No `expression()`, `behavior` or `-moz-binding`, no `<` anywhere.
 * - **Stable selectors only.** A selector addresses published slots (`[data-rf-slot="…"]`),
 *   published `data-rf-*` variant attributes, a few ARIA state attributes, element names and an
 *   allow-listed set of pseudo-classes. Classes and ids are internal and unreachable: they are MUI
 *   output or BEM names that may change in any release (RFC-0007 §6.2, "no unstable selector").
 * - **Scoped.** Every rule is prefixed with the scope the caller passes, so a theme's CSS applies
 *   only while that theme is the active one, and only outside protected surfaces.
 * - **Protected surfaces.** Where trust is decided — sign-in, passkeys, the Theme Studio, the
 *   administration dashboard — the surface sets {@link PROTECTED_ATTRIBUTE} on `<html>` while it is
 *   mounted, and every compiled rule carries `:not([data-rf-protected])` at the root. A theme can
 *   therefore never hide, cover or restyle those screens, not even through an ancestor, and the
 *   Studio that removes a broken theme always stays usable. Tokens still apply there.
 * - **No invented text.** `content` accepts only an empty string, `none` or `normal`: decoration,
 *   never words a user could mistake for the app's own.
 * - **Accessibility.** Focus rules may not touch `outline*` (the renderer owns the focus ring);
 *   `!important` is refused, so the interaction profiles' inline overrides keep winning; and every
 *   `animation*` / `transition*` declaration is emitted only under
 *   `@media (prefers-reduced-motion: no-preference)` and outside `[data-rf-reduced-motion]`.
 * - **Bounded.** {@link WEB_SOURCE_MAX_LENGTH} characters, {@link MAX_RULES} rules, at-rules nested
 *   {@link MAX_DEPTH} deep.
 */

import { PROTECTED_ATTRIBUTE } from './protectedSurface';
import { rewriteFontStack } from './themePackage';

export { PROTECTED_ATTRIBUTE };

export const WEB_SOURCE_MAX_LENGTH = 32768;
const MAX_RULES = 1000;
const MAX_DEPTH = 3;

/** Keyframes are global in CSS; a theme's are renamed so they cannot replace the app's own. */
const KEYFRAMES_PREFIX = 'rft-';

/**
 * Every `data-rf-slot` value the app renders, and therefore every slot a theme may address.
 * `webSource.slots.test.ts` scans `src/` and fails when a slot is rendered and not listed here, or
 * listed and no longer rendered: publishing a slot is a decision, not a side effect.
 */
export const PUBLISHED_SLOTS: ReadonlySet<string> = new Set([
    'alpha-picker',
    'app-sidenav',
    'app-topnav',
    'filter-drawer',
    'floating-sidebar',
    'floating-sidebar-item',
    'home-composition',
    'home-hero',
    'library-composition',
    'media-card',
    'media-grid',
    'media-shelf',
    'pagination',
    'player-stats',
    'sort-select',
    'state-empty',
    'state-error',
    'state-loading',
    'subtitle-offset',
    'surface',
    'tab',
    'tabs',
    'track-menu'
]);

/** Attributes on `<html>` that the scope owns. A theme selecting on them could escape its scope. */
const SCOPE_ATTRIBUTES: ReadonlySet<string> = new Set([
    'data-rf-theme',
    'data-rf-mode',
    'data-rf-local-theme',
    'data-rf-account-theme',
    'data-rf-profile',
    'data-rf-reduced-motion',
    PROTECTED_ATTRIBUTE
]);

const STATE_ATTRIBUTES: ReadonlySet<string> = new Set([
    'aria-busy',
    'aria-checked',
    'aria-current',
    'aria-disabled',
    'aria-expanded',
    'aria-pressed',
    'aria-selected',
    'disabled'
]);

const PSEUDO_CLASSES: ReadonlySet<string> = new Set([
    'active',
    'checked',
    'disabled',
    'empty',
    'enabled',
    'first-child',
    'first-of-type',
    'focus',
    'focus-visible',
    'focus-within',
    'hover',
    'last-child',
    'last-of-type',
    'only-child',
    'only-of-type',
    'placeholder-shown'
]);

const NTH_PSEUDO_CLASSES: ReadonlySet<string> = new Set([
    'nth-child',
    'nth-last-child',
    'nth-of-type',
    'nth-last-of-type'
]);

const LIST_PSEUDO_CLASSES: ReadonlySet<string> = new Set([
    'is',
    'not',
    'where'
]);

const PSEUDO_ELEMENTS: ReadonlySet<string> = new Set([
    'after',
    'before',
    'marker',
    'placeholder',
    'selection',
    '-webkit-scrollbar',
    '-webkit-scrollbar-corner',
    '-webkit-scrollbar-thumb',
    '-webkit-scrollbar-track'
]);

/** Elements the scope already names, or that carry no presentation a theme should reach. */
const FORBIDDEN_ELEMENTS: ReadonlySet<string> = new Set([
    'base',
    'body',
    'head',
    'html',
    'iframe',
    'link',
    'meta',
    'noscript',
    'object',
    'script',
    'style',
    'template',
    'title'
]);

/** Value functions. None of them can name a resource. */
const VALUE_FUNCTIONS: ReadonlySet<string> = new Set([
    // colour
    'rgb',
    'rgba',
    'hsl',
    'hsla',
    'hwb',
    'lab',
    'lch',
    'oklab',
    'oklch',
    'color',
    'color-mix',
    'light-dark',
    // maths and references
    'var',
    'calc',
    'min',
    'max',
    'clamp',
    'round',
    'mod',
    'rem',
    'abs',
    'sign',
    // images that are drawn, never fetched
    'linear-gradient',
    'radial-gradient',
    'conic-gradient',
    'repeating-linear-gradient',
    'repeating-radial-gradient',
    'repeating-conic-gradient',
    // transforms
    'translate',
    'translatex',
    'translatey',
    'translatez',
    'translate3d',
    'rotate',
    'rotatex',
    'rotatey',
    'rotatez',
    'rotate3d',
    'scale',
    'scalex',
    'scaley',
    'scalez',
    'scale3d',
    'skew',
    'skewx',
    'skewy',
    'matrix',
    'matrix3d',
    'perspective',
    // filters
    'blur',
    'brightness',
    'contrast',
    'drop-shadow',
    'grayscale',
    'hue-rotate',
    'invert',
    'opacity',
    'saturate',
    'sepia',
    // shapes
    'inset',
    'circle',
    'ellipse',
    'polygon',
    // timing
    'cubic-bezier',
    'steps',
    'linear',
    // layout
    'minmax',
    'repeat',
    'fit-content'
]);

/** Functions that fetch. Named apart only to say where images and fonts come from instead. */
const RESOURCE_FUNCTIONS: ReadonlySet<string> = new Set([
    'image-set',
    'src',
    'url'
]);

/** Properties a theme may never set, whatever the value. */
const DENIED_PROPERTIES: ReadonlySet<string> = new Set([
    '-moz-binding',
    '-webkit-user-modify',
    'all',
    'behavior',
    'src'
]);

/** Properties whose value may hold a quoted string. `content` has its own, narrower rule. */
const STRING_PROPERTIES: ReadonlySet<string> = new Set([
    'font-family',
    'font-feature-settings',
    'font-variation-settings',
    'grid-template-areas',
    'quotes'
]);

export interface WebSourceIssue {
    /** 1-based line in the source the issue was found on. */
    line: number;
    message: string;
}

export type WebSourceCompilation =
    | { ok: true; css: string }
    | { ok: false; issues: readonly WebSourceIssue[] };

const FORBIDDEN_CHARACTER: Readonly<Record<string, string>> = {
    '\\': 'Backslash escapes are not accepted: write the character itself.',
    '<': 'The character "<" has no use in theme CSS and is not accepted.'
};

class StructuralError extends Error {
    constructor(
        message: string,
        readonly offset: number
    ) {
        super(message);
    }
}

interface CompiledSelectors {
    main: string[];
    motion: string[];
    /** Every selector ends on ::before or ::after, so `content` is meaningful. */
    generatedContent: boolean;
    /** At least one selector reacts to focus. */
    focus: boolean;
}

/**
 * Compiles a theme's CSS for insertion under `scope`.
 *
 * @param source Untrusted CSS text.
 * @param scope A trusted selector the caller builds (see {@link localThemeScope}). Every rule is
 *   nested under it; a `:root` rule compiles to the scope itself.
 */
export function compileWebSource(
    source: string,
    scope: string,
    { families = new Map() }: { families?: ReadonlyMap<string, string> } = {}
): WebSourceCompilation {
    return new Compiler(source, scope, families).run();
}

/** The scope of an applied local draft. `null` when the id could not be a manifest id. */
export function localThemeScope(themeId: string): string | null {
    if (!/^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/.test(themeId)) return null;
    return `:root[data-rf-local-theme="${themeId}"]:not([${PROTECTED_ATTRIBUTE}])`;
}

/**
 * The scope of an official theme's own CSS. Off as soon as a local or account theme covers it: a
 * copy carries its own CSS, and the two must not add up.
 */
export function officialThemeScope(themeId: string): string {
    return `:root[data-rf-theme="${themeId}"]:not([data-rf-local-theme]):not([data-rf-account-theme]):not([${PROTECTED_ATTRIBUTE}])`;
}

/** The scope of the account theme, which only applies when no local draft is applied. */
export const ACCOUNT_THEME_SCOPE = `:root[data-rf-theme]:not([data-rf-local-theme])[data-rf-account-theme]:not([${PROTECTED_ATTRIBUTE}])`;

/** The scope that validation compiles against. Validation never inserts its output. */
const VALIDATION_SCOPE = ':root[data-rf-validation]';

/**
 * What `validateManifest` asks: is this manifest's Web source acceptable? Returns issues shaped
 * for the Theme Studio, with the line in the source.
 */
export function validateWebSource(
    source: { kind: string; css?: unknown } | undefined
): { path: string; message: string }[] {
    if (!source) return [];
    const path = '$.renderers.web.source';
    if (source.kind === 'none') {
        return source.css === undefined
            ? []
            : [
                  {
                      path: `${path}.css`,
                      message: 'Source CSS is only read when kind is "css".'
                  }
              ];
    }
    if (typeof source.css !== 'string') {
        return [
            {
                path: `${path}.css`,
                message: 'A "css" source needs its CSS text.'
            }
        ];
    }
    const result = compileWebSource(source.css, VALIDATION_SCOPE);
    return result.ok
        ? []
        : result.issues.map((issue) => ({
              path: `${path}.css`,
              message: `Line ${issue.line}: ${issue.message}`
          }));
}

class Compiler {
    private readonly issues: WebSourceIssue[] = [];
    private readonly keyframes = new Set<string>();
    private readonly motionScope: string;
    private rules = 0;

    constructor(
        private readonly source: string,
        private readonly scope: string,
        private readonly families: ReadonlyMap<string, string>
    ) {
        this.motionScope = `${scope}:not([data-rf-reduced-motion])`;
    }

    run(): WebSourceCompilation {
        if (this.source.length > WEB_SOURCE_MAX_LENGTH) {
            return this.fail(
                0,
                `The CSS is ${this.source.length} characters long; the limit is ${WEB_SOURCE_MAX_LENGTH}.`
            );
        }
        const forbidden =
            /[\\<\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.exec(
                this.source
            );
        if (forbidden) {
            return this.fail(
                forbidden.index,
                FORBIDDEN_CHARACTER[forbidden[0]] ??
                    'Control characters are not accepted.'
            );
        }
        let stripped: string;
        try {
            stripped = stripComments(this.source);
        } catch (error) {
            if (error instanceof StructuralError)
                return this.fail(error.offset, error.message);
            throw error;
        }
        for (const match of stripped.matchAll(
            /@keyframes\s+([a-zA-Z_][\w-]*)/g
        )) {
            this.keyframes.add(match[1]);
        }
        let css: string;
        try {
            css = this.rulesIn(stripped, 0, stripped.length, 0);
        } catch (error) {
            if (error instanceof StructuralError)
                return this.fail(error.offset, error.message, stripped);
            throw error;
        }
        if (this.issues.length > 0) return { ok: false, issues: this.issues };
        return { ok: true, css };
    }

    private fail(
        offset: number,
        message: string,
        text = this.source
    ): WebSourceCompilation {
        return {
            ok: false,
            issues: [...this.issues, { line: lineAt(text, offset), message }]
        };
    }

    private issue(text: string, offset: number, message: string) {
        this.issues.push({ line: lineAt(text, offset), message });
    }

    private rulesIn(
        text: string,
        start: number,
        end: number,
        depth: number
    ): string {
        let out = '';
        let i = start;
        while (true) {
            i = skipWhitespace(text, i, end);
            if (i >= end) return out;
            if (++this.rules > MAX_RULES) {
                throw new StructuralError(`More than ${MAX_RULES} rules.`, i);
            }
            const ch = text[i];
            if (ch === '}')
                throw new StructuralError('A "}" closes nothing.', i);
            if (ch === ';') {
                i++;
                continue;
            }
            const preludeEnd = scanPrelude(text, i, end);
            if (ch === '@') {
                const { css, next } = this.atRule(
                    text,
                    i,
                    preludeEnd,
                    end,
                    depth
                );
                out += css;
                i = next;
                continue;
            }
            if (text[preludeEnd] !== '{') {
                throw new StructuralError(
                    'A selector must be followed by a "{" block.',
                    i
                );
            }
            const blockEnd = scanBlock(text, preludeEnd, end);
            out += this.styleRule(text, i, preludeEnd, blockEnd);
            i = blockEnd;
        }
    }

    private atRule(
        text: string,
        start: number,
        preludeEnd: number,
        end: number,
        depth: number
    ): { css: string; next: number } {
        const nameMatch = /^@([a-zA-Z-]+)/.exec(text.slice(start, preludeEnd));
        const name = nameMatch ? nameMatch[1].toLowerCase() : '';
        const prelude = text.slice(start + 1 + name.length, preludeEnd).trim();
        const refused =
            name === 'import' || name === 'font-face'
                ? `@${name} is not accepted: fonts and files come with theme packages, never through CSS.`
                : `@${name || '?'} is not accepted in theme CSS.`;
        if (text[preludeEnd] !== '{') {
            this.issue(text, start, refused);
            return {
                css: '',
                next: text[preludeEnd] === ';' ? preludeEnd + 1 : preludeEnd
            };
        }
        const blockEnd = scanBlock(text, preludeEnd, end);
        if (name === 'media' || name === 'supports' || name === 'container') {
            if (depth + 1 > MAX_DEPTH) {
                throw new StructuralError(
                    `At-rules may nest ${MAX_DEPTH} deep at most.`,
                    start
                );
            }
            if (!isSafeCondition(prelude)) {
                this.issue(
                    text,
                    start,
                    `This @${name} condition is not accepted: "${prelude}".`
                );
                return { css: '', next: blockEnd };
            }
            const inner = this.rulesIn(
                text,
                preludeEnd + 1,
                blockEnd - 1,
                depth + 1
            );
            return {
                css: `@${name} ${normaliseSpace(prelude)} {\n${inner}}\n`,
                next: blockEnd
            };
        }
        if (name === 'keyframes') {
            if (!/^[a-zA-Z_][\w-]*$/.test(prelude)) {
                this.issue(
                    text,
                    start,
                    `"${prelude}" is not a keyframes name.`
                );
                return { css: '', next: blockEnd };
            }
            const frames = this.keyframeBlocks(
                text,
                preludeEnd + 1,
                blockEnd - 1
            );
            return {
                css: `@keyframes ${KEYFRAMES_PREFIX}${prelude} {\n${frames}}\n`,
                next: blockEnd
            };
        }
        this.issue(text, start, refused);
        return { css: '', next: blockEnd };
    }

    private keyframeBlocks(text: string, start: number, end: number): string {
        let out = '';
        let i = start;
        while (true) {
            i = skipWhitespace(text, i, end);
            if (i >= end) return out;
            const preludeEnd = scanPrelude(text, i, end);
            if (text[preludeEnd] !== '{') {
                throw new StructuralError(
                    'A keyframe selector must be followed by a "{" block.',
                    i
                );
            }
            const blockEnd = scanBlock(text, preludeEnd, end);
            const selector = text.slice(i, preludeEnd).trim();
            const stops = selector
                .split(',')
                .map((stop) => stop.trim().toLowerCase());
            if (
                !stops.every((stop) =>
                    /^(from|to|(\d{1,2}(\.\d+)?|100)%)$/.test(stop)
                )
            ) {
                this.issue(
                    text,
                    i,
                    `"${selector}" is not a keyframe selector.`
                );
            }
            const body = text.slice(preludeEnd + 1, blockEnd - 1);
            const declarations = this.declarations(text, preludeEnd + 1, body, {
                main: [],
                motion: [],
                generatedContent: false,
                focus: false
            });
            // Inside a keyframe, `animation-timing-function` is a per-stop easing, not motion to gate.
            const all = [...declarations.main, ...declarations.motion];
            out += `    ${stops.join(', ')} {\n${all.map((d) => `        ${d};\n`).join('')}    }\n`;
            i = blockEnd;
        }
    }

    private styleRule(
        text: string,
        start: number,
        preludeEnd: number,
        blockEnd: number
    ): string {
        const selectorText = text.slice(start, preludeEnd);
        const body = text.slice(preludeEnd + 1, blockEnd - 1);
        if (/[{]/.test(stripStrings(body))) {
            this.issue(
                text,
                preludeEnd,
                'Nested rules are not accepted: write each selector in full.'
            );
            return '';
        }
        const selectors = this.selectors(text, start, selectorText);
        if (!selectors) return '';
        const { main, motion } = this.declarations(
            text,
            preludeEnd + 1,
            body,
            selectors
        );
        let out = '';
        if (main.length > 0) {
            out += `${selectors.main.join(',\n')} {\n${main.map((d) => `    ${d};\n`).join('')}}\n`;
        }
        if (motion.length > 0) {
            out += `@media (prefers-reduced-motion: no-preference) {\n${selectors.motion.join(',\n')} {\n${motion.map((d) => `    ${d};\n`).join('')}}\n}\n`;
        }
        return out;
    }

    private selectors(
        text: string,
        offset: number,
        selectorText: string
    ): CompiledSelectors | null {
        const list = splitTopLevel(selectorText, ',').map((s) =>
            normaliseSpace(s)
        );
        const compiled: CompiledSelectors = {
            main: [],
            motion: [],
            generatedContent: true,
            focus: false
        };
        for (const selector of list) {
            if (selector === '') {
                this.issue(text, offset, 'A selector list has an empty entry.');
                return null;
            }
            if (selector === ':root') {
                compiled.main.push(this.scope);
                compiled.motion.push(this.motionScope);
                compiled.generatedContent = false;
                continue;
            }
            const check = checkComplexSelector(selector);
            if (typeof check === 'string') {
                this.issue(text, offset, `"${selector}": ${check}`);
                return null;
            }
            compiled.main.push(`${this.scope} ${selector}`);
            compiled.motion.push(`${this.motionScope} ${selector}`);
            compiled.generatedContent &&= check.generatedContent;
            compiled.focus ||= check.focus;
        }
        return compiled;
    }

    private declarations(
        text: string,
        offset: number,
        body: string,
        selectors: CompiledSelectors
    ): { main: string[]; motion: string[] } {
        const main: string[] = [];
        const motion: string[] = [];
        for (const raw of splitTopLevel(body, ';')) {
            const declaration = raw.trim();
            if (declaration === '') continue;
            const colon = declaration.indexOf(':');
            if (colon <= 0) {
                this.issue(
                    text,
                    offset,
                    `"${declaration}" is not a declaration.`
                );
                continue;
            }
            const rawName = declaration.slice(0, colon).trim();
            const custom = rawName.startsWith('--');
            const name = custom ? rawName : rawName.toLowerCase();
            let value = normaliseSpace(declaration.slice(colon + 1));
            if (
                !(custom ? /^--[a-zA-Z0-9_-]+$/ : /^-?[a-z][a-z0-9-]*$/).test(
                    name
                )
            ) {
                this.issue(
                    text,
                    offset,
                    `"${rawName}" is not a property name.`
                );
                continue;
            }
            if (value === '') {
                this.issue(text, offset, `"${name}" has no value.`);
                continue;
            }
            const problem = this.checkDeclaration(
                name,
                value,
                custom,
                selectors
            );
            if (problem) {
                this.issue(text, offset, problem);
                continue;
            }
            if (name.startsWith('animation'))
                value = this.renameKeyframes(value);
            // A theme font is named by its declared family and registered under the theme's own
            // name (`packageRuntime.ts`): the compiler points the one at the other.
            if (name === 'font-family')
                value = rewriteFontStack(value, this.families);
            (name.startsWith('animation') || name.startsWith('transition')
                ? motion
                : main
            ).push(`${name}: ${value}`);
        }
        return { main, motion };
    }

    private checkDeclaration(
        name: string,
        value: string,
        custom: boolean,
        selectors: CompiledSelectors
    ): string | null {
        if (custom && /^--rf-(color-)?focus/.test(name)) {
            return `"${name}" is the focus ring's token: set it in the token editor, where its contrast is checked.`;
        }
        if (DENIED_PROPERTIES.has(name))
            return `"${name}" may not be set by a theme.`;
        if (name === 'content') {
            if (!selectors.generatedContent) {
                return '"content" is only accepted on ::before and ::after.';
            }
            return /^(""|''|none|normal)$/.test(value)
                ? null
                : '"content" may only be "", none or normal: a theme decorates, it does not write text.';
        }
        if (selectors.focus && name.startsWith('outline')) {
            return `"${name}" may not be set on a focus rule: the focus ring belongs to the app.`;
        }
        return checkValue(value, custom || STRING_PROPERTIES.has(name));
    }

    private renameKeyframes(value: string): string {
        return value.replace(
            /(^|[\s,])([a-zA-Z_][\w-]*)(?=$|[\s,])/g,
            (whole, lead: string, ident: string) =>
                this.keyframes.has(ident)
                    ? `${lead}${KEYFRAMES_PREFIX}${ident}`
                    : whole
        );
    }
}

/** Replaces each comment with spaces of the same length, keeping offsets and lines. */
function stripComments(text: string): string {
    let out = '';
    let i = 0;
    while (i < text.length) {
        const ch = text[i];
        if (ch === '"' || ch === "'") {
            const end = scanString(text, i);
            out += text.slice(i, end);
            i = end;
        } else if (ch === '/' && text[i + 1] === '*') {
            const close = text.indexOf('*/', i + 2);
            if (close < 0)
                throw new StructuralError('A comment is never closed.', i);
            out += text.slice(i, close + 2).replace(/[^\n]/g, ' ');
            i = close + 2;
        } else {
            out += ch;
            i++;
        }
    }
    return out;
}

function scanString(text: string, start: number): number {
    const quote = text[start];
    for (let i = start + 1; i < text.length; i++) {
        if (text[i] === quote) return i + 1;
        if (text[i] === '\n' || text[i] === '\r') break;
    }
    throw new StructuralError('A string is never closed on its line.', start);
}

function skipWhitespace(text: string, i: number, end: number): number {
    while (i < end && /\s/.test(text[i])) i++;
    return i;
}

/** The index of the `{`, `;` or `}` that ends a prelude, outside strings and parentheses. */
function scanPrelude(text: string, start: number, end: number): number {
    let parens = 0;
    for (let i = start; i < end; i++) {
        const ch = text[i];
        if (ch === '"' || ch === "'") {
            i = scanString(text, i) - 1;
        } else if (ch === '(') {
            parens++;
        } else if (ch === ')') {
            parens--;
            if (parens < 0)
                throw new StructuralError('A ")" closes nothing.', i);
        } else if (parens === 0 && (ch === '{' || ch === ';' || ch === '}')) {
            return i;
        }
    }
    throw new StructuralError('A rule is never opened with "{".', start);
}

/** The index just past the `}` matching the `{` at `open`. */
function scanBlock(text: string, open: number, end: number): number {
    let depth = 0;
    for (let i = open; i < end; i++) {
        const ch = text[i];
        if (ch === '"' || ch === "'") {
            i = scanString(text, i) - 1;
        } else if (ch === '{') {
            depth++;
        } else if (ch === '}') {
            depth--;
            if (depth === 0) return i + 1;
        }
    }
    throw new StructuralError('A "{" block is never closed.', open);
}

function stripStrings(text: string): string {
    return text.replace(/"[^"\n]*"|'[^'\n]*'/g, '""');
}

/** Splits on `separator` outside strings, parentheses and brackets. */
function splitTopLevel(text: string, separator: string): string[] {
    const parts: string[] = [];
    let depth = 0;
    let current = '';
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === '"' || ch === "'") {
            const close = text.indexOf(ch, i + 1);
            const end = close < 0 ? text.length : close + 1;
            current += text.slice(i, end);
            i = end - 1;
            continue;
        }
        if (ch === '(' || ch === '[') depth++;
        if (ch === ')' || ch === ']') depth--;
        if (ch === separator && depth === 0) {
            parts.push(current);
            current = '';
        } else {
            current += ch;
        }
    }
    parts.push(current);
    return parts;
}

function normaliseSpace(text: string): string {
    return text.replace(/\s+/g, ' ').trim();
}

function lineAt(text: string, offset: number): number {
    let line = 1;
    for (let i = 0; i < offset && i < text.length; i++)
        if (text[i] === '\n') line++;
    return line;
}

/** A `@media` or `@supports` condition: words, numbers, parentheses, colons, commas, comparisons. */
function isSafeCondition(prelude: string): boolean {
    return (
        prelude.length > 0 &&
        /^[a-zA-Z0-9\s().:,%<>=/-]+$/.test(prelude) &&
        !/\burl\b/i.test(prelude)
    );
}

/**
 * Checks one value against the token vocabulary. Returns a message, or `null` when accepted.
 *
 * @param allowStrings Whether quoted strings may appear (font families, grid areas, custom properties).
 */
export function checkValue(
    value: string,
    allowStrings: boolean
): string | null {
    let i = 0;
    let parens = 0;
    while (i < value.length) {
        const step = valueToken(value.slice(i), allowStrings);
        if (typeof step === 'string') return step;
        parens += step.parens;
        if (parens < 0) return 'A ")" closes nothing.';
        i += step.length;
    }
    return parens === 0 ? null : 'A "(" is never closed.';
}

/** Reads one value token from the start of `rest`: its length and what it does to nesting. */
function valueToken(
    rest: string,
    allowStrings: boolean
): string | { length: number; parens: number } {
    const plain =
        /^\s+|^#[0-9a-fA-F]+(?![\w-])|^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?(%|[a-zA-Z]+)?|^--?[a-zA-Z_][\w-]*(?![\w(-])|^[a-zA-Z_][\w-]*(?![\w(-])|^[,/*+-]/.exec(
            rest
        );
    if (plain) {
        const hex = /^#([0-9a-fA-F]+)$/.exec(plain[0]);
        if (hex && ![3, 4, 6, 8].includes(hex[1].length)) {
            return `"${plain[0]}" is not a colour.`;
        }
        return { length: plain[0].length, parens: 0 };
    }
    const quoted = /^("[^"\n]*"|'[^'\n]*')/.exec(rest);
    if (quoted) {
        return allowStrings
            ? { length: quoted[0].length, parens: 0 }
            : `Quoted text is not accepted in this property: ${quoted[0]}.`;
    }
    const fn = /^(-?[a-zA-Z_][\w-]*)\(/.exec(rest);
    if (fn) {
        const name = fn[1].toLowerCase();
        if (VALUE_FUNCTIONS.has(name))
            return { length: fn[0].length, parens: 1 };
        return RESOURCE_FUNCTIONS.has(name)
            ? `${name}() is not accepted: images and fonts come with theme packages, never through CSS.`
            : `${name}() is not accepted in theme CSS.`;
    }
    if (rest[0] === '(') return { length: 1, parens: 1 };
    if (rest[0] === ')') return { length: 1, parens: -1 };
    if (rest[0] === '!') {
        return '!important is not accepted: it would override the accessibility profiles.';
    }
    return `Unexpected "${rest[0]}" in a value.`;
}

interface SelectorCheck {
    generatedContent: boolean;
    focus: boolean;
}

/**
 * Checks one complex selector (compounds joined by combinators). Returns a message, or what the
 * declarations need to know about it.
 */
export function checkComplexSelector(selector: string): string | SelectorCheck {
    let i = 0;
    let slot = false;
    let focus = false;
    let pseudoElement: string | null = null;
    let expectCompound = true;
    while (i < selector.length) {
        if (pseudoElement) return 'a pseudo-element must end the selector.';
        const rest = selector.slice(i);
        const combinator = /^\s*([>+~])\s*|^\s+/.exec(rest);
        if (combinator) {
            if (expectCompound)
                return 'a selector may not start with, or repeat, a combinator.';
            expectCompound = true;
            i += combinator[0].length;
            continue;
        }
        const compound = checkCompound(rest, false);
        if (typeof compound === 'string') return compound;
        if (compound.length === 0) return `unexpected "${rest[0]}".`;
        slot ||= compound.slot;
        focus ||= compound.focus;
        pseudoElement = compound.pseudoElement;
        expectCompound = false;
        i += compound.length;
    }
    if (expectCompound) return 'a selector may not end with a combinator.';
    if (!slot) {
        return 'every selector must name a published slot, e.g. [data-rf-slot="media-card"], or be :root.';
    }
    return {
        generatedContent:
            pseudoElement === 'before' || pseudoElement === 'after',
        focus
    };
}

interface CompoundCheck {
    length: number;
    slot: boolean;
    focus: boolean;
    pseudoElement: string | null;
}

/** Reads one compound selector from the start of `text`. `inList` forbids pseudo-elements. */
function checkCompound(text: string, inList: boolean): string | CompoundCheck {
    let i = 0;
    let slot = false;
    let focus = false;
    let pseudoElement: string | null = null;
    const type = /^(\*|[a-zA-Z][a-zA-Z0-9-]*)/.exec(text);
    if (type) {
        if (FORBIDDEN_ELEMENTS.has(type[1].toLowerCase())) {
            return `<${type[1].toLowerCase()}> cannot be selected by a theme.`;
        }
        i += type[0].length;
    }
    while (i < text.length) {
        const rest = text.slice(i);
        if (rest[0] === '.' || rest[0] === '#') {
            return 'classes and ids are internal and may change; address a published slot instead.';
        }
        if (rest[0] === '[') {
            const attribute =
                /^\[\s*([a-z][a-z0-9-]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([a-zA-Z0-9-]+))\s*)?\]/.exec(
                    rest
                );
            if (!attribute)
                return 'only [name] and [name="value"] attribute selectors are accepted.';
            const [whole, name] = attribute;
            const hasValue = whole.includes('=');
            const value = attribute[2] ?? attribute[3] ?? attribute[4];
            if (SCOPE_ATTRIBUTES.has(name)) {
                return `${name} belongs to the app's scope and cannot be selected.`;
            }
            if (hasValue && !/^[a-zA-Z0-9-]+$/.test(value ?? '')) {
                return `"${value}" is not an accepted attribute value.`;
            }
            if (name === 'data-rf-slot') {
                if (!hasValue || !PUBLISHED_SLOTS.has(value as string)) {
                    return `"${value ?? ''}" is not a published slot.`;
                }
                slot = true;
            } else if (
                !name.startsWith('data-rf-') &&
                !STATE_ATTRIBUTES.has(name)
            ) {
                return `[${name}] is not a published attribute.`;
            }
            i += whole.length;
            continue;
        }
        if (rest.startsWith('::')) {
            const element = /^::(-?[a-z][a-z-]*)/.exec(rest);
            if (inList)
                return 'pseudo-elements are not accepted inside :is(), :not() or :where().';
            if (!element || !PSEUDO_ELEMENTS.has(element[1])) {
                return `${element ? element[0] : '::'} is not an accepted pseudo-element.`;
            }
            pseudoElement = element[1];
            i += element[0].length;
            continue;
        }
        if (rest[0] === ':') {
            const pseudo = /^:([a-z][a-z-]*)(\()?/.exec(rest);
            if (!pseudo) return 'a ":" must name a pseudo-class.';
            const name = pseudo[1];
            if (name === 'before' || name === 'after') {
                if (inList)
                    return 'pseudo-elements are not accepted inside :is(), :not() or :where().';
                pseudoElement = name;
                i += pseudo[0].length;
                continue;
            }
            if (!pseudo[2]) {
                if (!PSEUDO_CLASSES.has(name))
                    return `:${name} is not an accepted pseudo-class.`;
                focus ||= name.startsWith('focus');
                i += pseudo[0].length;
                continue;
            }
            const close = rest.indexOf(')', pseudo[0].length);
            if (close < 0) return `:${name}( is never closed.`;
            const argument = rest.slice(pseudo[0].length, close);
            if (NTH_PSEUDO_CLASSES.has(name)) {
                if (
                    !/^\s*(odd|even|[+-]?\d*n(\s*[+-]\s*\d+)?|[+-]?\d+)\s*$/.test(
                        argument
                    )
                ) {
                    return `"${argument}" is not an accepted :${name}() argument.`;
                }
            } else if (LIST_PSEUDO_CLASSES.has(name)) {
                if (argument.includes('('))
                    return `:${name}() may not nest functional pseudo-classes.`;
                for (const entry of argument.split(',')) {
                    const inner = entry.trim();
                    const check = checkCompound(inner, true);
                    if (typeof check === 'string') return check;
                    if (inner === '' || check.length !== inner.length) {
                        return `:${name}() accepts compound selectors only, without combinators.`;
                    }
                    focus ||= check.focus;
                }
            } else {
                return `:${name}() is not an accepted pseudo-class.`;
            }
            i += close + 1;
            continue;
        }
        break;
    }
    return { length: i, slot, focus, pseudoElement };
}
