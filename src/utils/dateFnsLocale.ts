import { debug } from 'utils/debug';

import type { Locale } from 'date-fns';
import { enUS } from 'date-fns/locale/en-US';

export const LOCALE_MAP: Record<string, string> = {
    af: 'af',
    ar: 'ar-DZ',
    'be-by': 'be',
    'bg-bg': 'bg',
    bn: 'bn',
    ca: 'ca',
    cs: 'cs',
    cy: 'cy',
    da: 'da',
    de: 'de',
    el: 'el',
    'en-gb': 'en-GB',
    'en-us': 'en-US',
    eo: 'eo',
    es: 'es',
    'es-ar': 'es',
    'es-do': 'es',
    'es-mx': 'es',
    et: 'et',
    eu: 'eu',
    fa: 'fa-IR',
    fi: 'fi',
    fr: 'fr',
    'fr-ca': 'fr-CA',
    gl: 'gl',
    gsw: 'de',
    he: 'he',
    'hi-in': 'hi',
    hr: 'hr',
    hu: 'hu',
    id: 'id',
    is: 'is',
    it: 'it',
    ja: 'ja',
    kk: 'kk',
    ko: 'ko',
    'lt-lt': 'lt',
    lv: 'lv',
    ms: 'ms',
    nb: 'nb',
    nl: 'nl',
    nn: 'nn',
    pl: 'pl',
    pt: 'pt',
    'pt-br': 'pt-BR',
    'pt-pt': 'pt',
    ro: 'ro',
    ru: 'ru',
    sk: 'sk',
    'sl-si': 'sl',
    sv: 'sv',
    ta: 'ta',
    th: 'th',
    tr: 'tr',
    uk: 'uk',
    vi: 'vi',
    'zh-cn': 'zh-CN',
    'zh-hk': 'zh-HK',
    'zh-tw': 'zh-TW'
};

/**
 * One lazy chunk per supported locale. The paths are spelled out because date-fns
 * only exposes its locales through its package exports, which a computed import
 * cannot be resolved against.
 */
const LOCALE_LOADERS: Record<string, () => Promise<Locale>> = {
    af: () => import('date-fns/locale/af').then((m) => m.af),
    'ar-DZ': () => import('date-fns/locale/ar-DZ').then((m) => m.arDZ),
    be: () => import('date-fns/locale/be').then((m) => m.be),
    bg: () => import('date-fns/locale/bg').then((m) => m.bg),
    bn: () => import('date-fns/locale/bn').then((m) => m.bn),
    ca: () => import('date-fns/locale/ca').then((m) => m.ca),
    cs: () => import('date-fns/locale/cs').then((m) => m.cs),
    cy: () => import('date-fns/locale/cy').then((m) => m.cy),
    da: () => import('date-fns/locale/da').then((m) => m.da),
    de: () => import('date-fns/locale/de').then((m) => m.de),
    el: () => import('date-fns/locale/el').then((m) => m.el),
    'en-GB': () => import('date-fns/locale/en-GB').then((m) => m.enGB),
    'en-US': () => import('date-fns/locale/en-US').then((m) => m.enUS),
    eo: () => import('date-fns/locale/eo').then((m) => m.eo),
    es: () => import('date-fns/locale/es').then((m) => m.es),
    et: () => import('date-fns/locale/et').then((m) => m.et),
    eu: () => import('date-fns/locale/eu').then((m) => m.eu),
    'fa-IR': () => import('date-fns/locale/fa-IR').then((m) => m.faIR),
    fi: () => import('date-fns/locale/fi').then((m) => m.fi),
    fr: () => import('date-fns/locale/fr').then((m) => m.fr),
    'fr-CA': () => import('date-fns/locale/fr-CA').then((m) => m.frCA),
    gl: () => import('date-fns/locale/gl').then((m) => m.gl),
    he: () => import('date-fns/locale/he').then((m) => m.he),
    hi: () => import('date-fns/locale/hi').then((m) => m.hi),
    hr: () => import('date-fns/locale/hr').then((m) => m.hr),
    hu: () => import('date-fns/locale/hu').then((m) => m.hu),
    id: () => import('date-fns/locale/id').then((m) => m.id),
    is: () => import('date-fns/locale/is').then((m) => m.is),
    it: () => import('date-fns/locale/it').then((m) => m.it),
    ja: () => import('date-fns/locale/ja').then((m) => m.ja),
    kk: () => import('date-fns/locale/kk').then((m) => m.kk),
    ko: () => import('date-fns/locale/ko').then((m) => m.ko),
    lt: () => import('date-fns/locale/lt').then((m) => m.lt),
    lv: () => import('date-fns/locale/lv').then((m) => m.lv),
    ms: () => import('date-fns/locale/ms').then((m) => m.ms),
    nb: () => import('date-fns/locale/nb').then((m) => m.nb),
    nl: () => import('date-fns/locale/nl').then((m) => m.nl),
    nn: () => import('date-fns/locale/nn').then((m) => m.nn),
    pl: () => import('date-fns/locale/pl').then((m) => m.pl),
    pt: () => import('date-fns/locale/pt').then((m) => m.pt),
    'pt-BR': () => import('date-fns/locale/pt-BR').then((m) => m.ptBR),
    ro: () => import('date-fns/locale/ro').then((m) => m.ro),
    ru: () => import('date-fns/locale/ru').then((m) => m.ru),
    sk: () => import('date-fns/locale/sk').then((m) => m.sk),
    sl: () => import('date-fns/locale/sl').then((m) => m.sl),
    sv: () => import('date-fns/locale/sv').then((m) => m.sv),
    ta: () => import('date-fns/locale/ta').then((m) => m.ta),
    th: () => import('date-fns/locale/th').then((m) => m.th),
    tr: () => import('date-fns/locale/tr').then((m) => m.tr),
    uk: () => import('date-fns/locale/uk').then((m) => m.uk),
    vi: () => import('date-fns/locale/vi').then((m) => m.vi),
    'zh-CN': () => import('date-fns/locale/zh-CN').then((m) => m.zhCN),
    'zh-HK': () => import('date-fns/locale/zh-HK').then((m) => m.zhHK),
    'zh-TW': () => import('date-fns/locale/zh-TW').then((m) => m.zhTW)
};

const DEFAULT_LOCALE = 'en-US';

let localeString = DEFAULT_LOCALE;
let locale: Locale = enUS;

export function fetchLocale(localeName: string): Promise<Locale> {
    return LOCALE_LOADERS[localeName]();
}

export function normalizeLocale(localeName: string) {
    return (
        LOCALE_MAP[localeName] ||
        LOCALE_MAP[localeName.replace(/-.*/, '')] ||
        DEFAULT_LOCALE
    );
}

export async function updateLocale(newLocale: string) {
    debug('[dateFnsLocale] updating date-fns locale', newLocale);
    localeString = normalizeLocale(newLocale);
    debug('[dateFnsLocale] mapped to date-fns locale', localeString);
    locale = await fetchLocale(localeString);
}

export function getLocale() {
    return locale;
}

export function getLocaleWithSuffix() {
    return {
        addSuffix: true,
        locale
    };
}
