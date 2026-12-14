/**
 * MilkDrop presets written for Tesserafin, under this repository's licence.
 * Public preset packs carry no clear redistribution terms, so none is bundled.
 *
 * Equations use MilkDrop's language: `bass`, `mid` and `treb` hover around 1,
 * `*_att` are their smoothed versions. Motion is eased and colours drift
 * slowly on purpose: no strobing.
 */
interface Preset {
    settings?: Record<string, number>;
    perFrame: string[];
    perPixel?: string[];
    /** Up to four curves, 512 points each, as per-point equations. */
    waves?: string[][];
    /** Up to four soft discs, as per-frame equations. */
    discs?: string[][];
    /** Lines inserted before the glow: they may move `p`, the sampled point. */
    fold?: string[];
}

const BASE = {
    fDecay: 0.96,
    fGammaAdj: 1,
    fVideoEchoAlpha: 0,
    // The built-in waveform is replaced by the curves below.
    fWaveAlpha: 0,
    // Also scales the custom curves; OneDrop reads 0 when it is absent.
    fWaveScale: 1,
    nWaveMode: 0,
    bTexWrap: 0,
    zoom: 1,
    rot: 0,
    cx: 0.5,
    cy: 0.5,
    dx: 0,
    dy: 0,
    warp: 0,
    sx: 1,
    sy: 1,
    ob_a: 0,
    ib_a: 0,
    mv_a: 0
};

const WAVE = {
    enabled: 1,
    samples: 512,
    bSpectrum: 0,
    bUseDots: 0,
    bDrawThick: 1,
    bAdditive: 1,
    scaling: 1,
    smoothing: 0.6,
    r: 1,
    g: 1,
    b: 1,
    a: 1
};

const DISC = {
    enabled: 1,
    sides: 48,
    additive: 1,
    num_inst: 1,
    textured: 0,
    a: 0.8,
    a2: 0,
    r2: 0,
    g2: 0,
    b2: 0,
    border_a: 0
};

const settings = (prefix: string, values: Record<string, number>) =>
    Object.entries(values).map(([key, value]) => `${prefix}${key}=${value}`);

const code = (prefix: string, lines: string[]) =>
    lines.map((line, i) => `${prefix}${i + 1}=${line}`);

/** Slow hue drift, `phase` turns apart. */
const colour = (phase: number) => [
    `r = 0.55 + 0.45*sin(time*0.17 + ${phase});`,
    `g = 0.45 + 0.40*sin(time*0.17 + ${phase} + 2.1);`,
    `b = 0.65 + 0.35*sin(time*0.17 + ${phase} + 4.2);`
];

function preset(p: Preset): string {
    const shader = [
        'shader_body',
        '{',
        'float2 p = uv;',
        ...(p.fold ?? []),
        'float3 c = tex2D(sampler_main, p).xyz;',
        'c += GetBlur1(p)*0.5 + GetBlur2(p)*0.5;',
        // 8-bit feedback never fades fully to black: cut the residue.
        'ret = 1 - exp(-1.15*max(c - 0.06, 0));',
        '}'
    ];
    return [
        'MILKDROP_PRESET_VERSION=201',
        'PSVERSION=2',
        'PSVERSION_WARP=2',
        'PSVERSION_COMP=2',
        '[preset00]',
        ...settings('', { ...BASE, ...p.settings }),
        ...(p.waves ?? []).flatMap((_, n) => settings(`wavecode_${n}_`, WAVE)),
        ...(p.discs ?? []).flatMap((_, n) => settings(`shapecode_${n}_`, DISC)),
        ...(p.waves ?? []).flatMap((lines, n) =>
            code(`wave_${n}_per_point`, lines)
        ),
        ...(p.discs ?? []).flatMap((lines, n) =>
            code(`shape_${n}_per_frame`, lines)
        ),
        ...code('per_frame_', p.perFrame),
        ...code('per_pixel_', p.perPixel ?? []),
        ...code(
            'comp_',
            shader.map((line) => `\`${line}`)
        )
    ].join('\n');
}

const ring = (radius: number, phase: number) => [
    `t1 = ${radius} + 0.45*value1*sin(sample*3.1416);`,
    'x = 0.5 + t1*cos(sample*6.2832 + time*0.2);',
    'y = 0.5 + t1*sin(sample*6.2832 + time*0.2);',
    ...colour(phase)
];

const ribbon = (height: string, phase: number) => [
    'x = sample;',
    `y = ${height} + 0.8*value1*sin(sample*3.1416);`,
    ...colour(phase)
];

export const presets: readonly string[] = [
    // Tunnel: rings flying past, twisted along the way.
    preset({
        settings: { fDecay: 0.965 },
        perFrame: [
            'zoom = 1.035 + 0.02*bass_att;',
            'rot = 0.02*sin(time*0.23);'
        ],
        perPixel: ['rot = rot + 0.03*sin(rad*7 - time*0.9);'],
        waves: [ring(0.12, 0), ring(0.2, 1.6)]
    }),
    // Silk: ribbons folding into slow liquid.
    preset({
        settings: { fDecay: 0.972 },
        perFrame: ['zoom = 1.004 + 0.006*bass_att;'],
        perPixel: [
            'dx = 0.005*sin(y*8 + time*0.5);',
            'dy = 0.007*cos(x*7 - time*0.4);'
        ],
        waves: [
            ribbon('0.5 + 0.18*sin(time*0.31 + sample*4)', 0),
            ribbon('0.5 + 0.18*sin(time*0.27 + sample*5 + 3)', 2.4)
        ]
    }),
    // Petals: the tunnel seen through a six-fold mirror.
    preset({
        settings: { fDecay: 0.968 },
        perFrame: [
            'zoom = 1.012 + 0.012*bass_att;',
            'rot = 0.012 + 0.008*treb_att;'
        ],
        waves: [ring(0.1, 0.8), ring(0.2, 3)],
        fold: [
            'float2 d = (uv - 0.5)*aspect.xy;',
            'float turn = atan2(d.y, d.x) + time*0.05;',
            'turn = abs(frac(turn*0.95493)*1.04720 - 0.52360);',
            'p = 0.5 + length(d)*float2(cos(turn), sin(turn))*0.8;'
        ]
    }),
    // Orbit: three discs pulled around by the bands.
    preset({
        settings: { fDecay: 0.972 },
        perFrame: ['zoom = 1.015;', 'rot = 0.015*sin(time*0.2);'],
        perPixel: ['rot = rot + 0.01*sin(ang*3 + time*0.5);'],
        discs: [0, 1, 2].map((n) => [
            `x = 0.5 + 0.17*cos(time*0.6 + ${n}*2.0944);`,
            `y = 0.5 + 0.28*sin(time*0.6 + ${n}*2.0944);`,
            `rad = 0.04 + 0.05*${['bass', 'mid', 'treb'][n]}_att;`,
            ...colour(n * 2.1)
        ])
    }),
    // Horizon: the sound sinks away from a central line.
    preset({
        settings: { fDecay: 0.96 },
        perFrame: ['q1 = 0.010 + 0.006*bass_att;'],
        perPixel: [
            'dy = q1*(y - 0.5)/(abs(y - 0.5) + 0.04);',
            'dx = 0.002*sin(y*12 + time*0.6);'
        ],
        waves: [ribbon('0.46', 0.5), ribbon('0.54', 2.6)]
    })
];
