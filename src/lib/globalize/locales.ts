/**
 * The languages of the interface. What a translation lacks shows in English, so a language is here
 * once it has at least 90 % of the texts, and not before: `locales.test.ts` holds the list to it.
 * The translations wait until the interface is stable; the share goes back to 95 % with them.
 */
const locales = [
    {
        lang: 'de',
        name: 'Deutsch',
        load: () =>
            import(/* webpackChunkName: "de-json" */ '../../strings/de.json')
    },
    {
        lang: 'en-US',
        name: 'English',
        load: () =>
            import(
                /* webpackChunkName: "en-us-json" */ '../../strings/en-us.json'
            )
    },
    {
        lang: 'es',
        name: 'Español',
        load: () =>
            import(/* webpackChunkName: "es-json" */ '../../strings/es.json')
    },
    {
        lang: 'fr',
        name: 'Français',
        load: () =>
            import(/* webpackChunkName: "fr-json" */ '../../strings/fr.json')
    },
    {
        lang: 'it',
        name: 'Italiano',
        load: () =>
            import(/* webpackChunkName: "it-json" */ '../../strings/it.json')
    },
    {
        lang: 'pl',
        name: 'Polski',
        load: () =>
            import(/* webpackChunkName: "pl-json" */ '../../strings/pl.json')
    },
    {
        lang: 'pt-BR',
        name: 'Português (Brasil)',
        load: () =>
            import(
                /* webpackChunkName: "pt-br-json" */ '../../strings/pt-br.json'
            )
    },
    {
        lang: 'ja',
        name: '日本語',
        load: () =>
            import(/* webpackChunkName: "ja-json" */ '../../strings/ja.json')
    },
    {
        lang: 'ko',
        name: '한국어',
        load: () =>
            import(/* webpackChunkName: "ko-json" */ '../../strings/ko.json')
    },
    {
        lang: 'zh-CN',
        name: '简体中文',
        load: () =>
            import(
                /* webpackChunkName: "zh-cn-json" */ '../../strings/zh-cn.json'
            )
    }
];

export default locales;
