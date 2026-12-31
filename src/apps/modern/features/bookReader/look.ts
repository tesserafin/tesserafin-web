import layoutManager from 'components/layoutManager';
import appSettings from 'scripts/settings/appSettings';

export type Paper = 'light' | 'sepia' | 'dark';

export const PAPERS: Record<
    Paper,
    { page: string; ink: string; link: string }
> = {
    light: { page: '#fff', ink: '#1b1b1b', link: '#0b57d0' },
    sepia: { page: '#f4ecd8', ink: '#46351f', link: '#7a4a00' },
    dark: { page: '#121212', ink: '#d8dadc', link: '#8ab4f8' }
};

const ORDER: Paper[] = ['light', 'sepia', 'dark'];

/** How large the text can be, in parts of what the browser takes for normal. */
export const SCALES = [0.8, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2, 2.5];

export interface Look {
    paper: Paper;
    scale: number;
}

const suitedPaper = (): Paper =>
    document.documentElement.getAttribute('data-rf-mode') === 'light'
        ? 'light'
        : 'dark';

/** A television is read from the sofa. */
const suitedScale = () => (layoutManager.tv ? 1.75 : 1);

/** What was chosen last on this device, or what suits it. */
export function readLook(): Look {
    const paper = appSettings.get('bookPaper') as Paper;
    const scale = Number(appSettings.get('bookTextScale'));
    return {
        paper: ORDER.includes(paper) ? paper : suitedPaper(),
        scale: SCALES.includes(scale) ? scale : suitedScale()
    };
}

export function keepLook({ paper, scale }: Look) {
    appSettings.set('bookPaper', paper);
    appSettings.set('bookTextScale', String(scale));
}

export const nextPaper = (paper: Paper) =>
    ORDER[(ORDER.indexOf(paper) + 1) % ORDER.length];

export const nextScale = (scale: number, step: -1 | 1) =>
    SCALES[
        Math.min(SCALES.length - 1, Math.max(0, SCALES.indexOf(scale) + step))
    ];

/** The sheets for a look: what a book may change, and what it may not. */
export function sheetsOf({ paper, scale }: Look) {
    const { page, ink, link } = PAPERS[paper];
    const before = `
        html { line-height: 1.5; }
        p, li, dd { hyphens: auto; }
    `;
    const after = `
        @namespace epub "http://www.idpf.org/2007/ops";
        html {
            color-scheme: ${paper === 'dark' ? 'dark' : 'light'};
            font-size: ${scale * 100}% !important;
        }
        body { font-size: 1rem !important; }
        html, body {
            color: ${ink} !important;
            background: ${page} !important;
        }
        body :not(a, a *, svg, svg *, img, video) {
            color: inherit !important;
            background-color: transparent !important;
            border-color: currentcolor !important;
        }
        a:any-link, a:any-link * { color: ${link} !important; }
        aside[epub|type~="footnote"], aside[epub|type~="endnote"] { display: block; }
    `;
    return { before, after };
}

const DIRECTIONS = 'bookDirections';

type Direction = 'ltr' | 'rtl';

const readDirections = (): Record<string, Direction> => {
    try {
        return JSON.parse(appSettings.get(DIRECTIONS) || '{}');
    } catch {
        return {};
    }
};

/** Which way the books of a series are read, if somebody said it here. */
export const readDirection = (series: string): Direction | undefined =>
    // Of what was said, not of what every object has: a series can be called "constructor".
    new Map(Object.entries(readDirections())).get(series);

export const keepDirection = (series: string, direction: Direction) => {
    appSettings.set(
        DIRECTIONS,
        JSON.stringify({ ...readDirections(), [series]: direction })
    );
};
