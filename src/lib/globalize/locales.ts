/**
 * The languages of the interface. What a translation lacks shows in English, so a language is here
 * once it has at least 95 % of the texts, and not before: `locales.test.ts` holds the list to it.
 */
const locales = [
    {
        lang: 'en-US',
        name: 'English',
        load: () =>
            import(
                /* webpackChunkName: "en-us-json" */ '../../strings/en-us.json'
            )
    },
    {
        lang: 'fr',
        name: 'Français',
        load: () =>
            import(/* webpackChunkName: "fr-json" */ '../../strings/fr.json')
    }
];

export default locales;
