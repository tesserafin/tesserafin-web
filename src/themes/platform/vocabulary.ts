/**
 * Everything a theme can choose, in one table. The types, the schema a theme is checked against and
 * the Theme Studio's form are all read from it.
 *
 * To add a choice: a line here, its default in `resolvePresentation.ts`, and what draws it. Every
 * choice is on `<html>` as `data-rf-<group>-<key>`, so a style is often enough.
 *
 * A choice changes how something looks, never what a viewer may reach, what is requested from the
 * server or what a screen reader is told (RFC-0007 §6.1).
 *
 * Only the Studio and the validator load this file. The application imports its types.
 */

/** The values a theme may choose, with the words the Studio shows for them. */
type Options = Readonly<Record<string | number, string>>;

interface Labelled {
    label: string;
    /** What the label does not say: where it applies, or what still wins over it. */
    help?: string;
}

/** One value. */
export interface Choice<O extends Options = Options> extends Labelled {
    type: 'choice';
    options: O;
}

/** Several values, in an order. */
export interface Order<O extends Options = Options> extends Labelled {
    type: 'order';
    options: O;
}

export interface Group<F extends Fields = Fields> extends Labelled {
    type: 'group';
    fields: F;
}

export type Field = Choice | Order | Group;

export interface Fields {
    readonly [key: string]: Field;
}

const choice = <const O extends Options>(
    label: string,
    options: O,
    help?: string
): Choice<O> => ({ type: 'choice', label, options, help });

const order = <const O extends Options>(
    label: string,
    options: O,
    help?: string
): Order<O> => ({ type: 'order', label, options, help });

const group = <F extends Fields>(
    label: string,
    fields: F,
    help?: string
): Group<F> => ({ type: 'group', label, fields, help });

const HAIRLINE = { none: 'None', hairline: 'Hairline' } as const;

const ELEVATION = {
    level0: 'Flat',
    level1: 'Low',
    level2: 'Medium',
    level3: 'High'
} as const;

const ASPECT = {
    poster: 'Poster',
    backdrop: 'Wide',
    square: 'Square'
} as const;

/** Every outline but the rectangle is cut out of the artwork alone. */
const SHAPE = {
    rectangle: 'Rectangle',
    circle: 'Circle',
    arch: 'Arch',
    ogee: 'Ogee arch',
    ticket: 'Ticket',
    scallop: 'Scallop',
    slant: 'Slant'
} as const;

const SIZE = { small: 'Small', medium: 'Medium', large: 'Large' } as const;

/** The corners of a control. */
const CORNERS = {
    rounded: "The theme's radius",
    pill: 'Pill',
    square: 'Square',
    soft: 'Soft square',
    cut: 'Cut corners',
    ticket: 'Ticket'
} as const;

/** How the words of something are written: the same two questions everywhere. */
const FAMILY = choice('Typeface', {
    inherit: 'Same as the text',
    display: 'That of the titles',
    serif: 'Serif',
    mono: 'Monospaced'
});

const LETTERS = choice('Letters', {
    normal: 'As written',
    bold: 'Bold',
    capitals: 'Capitals',
    smallCapitals: 'Small capitals'
});

const MARK = choice('The current one has', {
    ink: 'The main colour',
    line: 'A line',
    tint: 'A tint behind it',
    fill: 'The main colour behind it',
    frame: 'A frame',
    dot: 'A dot'
});

const GROUPING = choice('Together, they are', {
    free: 'On the page itself',
    edge: 'Along a line',
    ruled: 'Separated by lines',
    band: 'On a band',
    joined: 'In a frame',
    island: 'On an island'
});

const DENSITY = {
    compact: 'Compact',
    comfortable: 'Comfortable',
    spacious: 'Spacious'
} as const;

const BACKDROP = choice(
    'Backdrop',
    { none: 'Plain colour', ambient: 'Blurred artwork' },
    'Blurred artwork is a picture the page already shows, enlarged behind it.'
);

const shelf = (label: string) =>
    group(label, {
        layout: choice('Layout', {
            row: 'Row that scrolls',
            grid: 'Grid',
            mosaic: 'Mosaic, the first one large',
            stagger: 'Staggered grid',
            list: 'List'
        }),
        shape: choice('Card shape', {
            theme: 'Same as other cards',
            ...SHAPE
        })
    });

export const VOCABULARY = group('Presentation', {
    surface: group('Surfaces', {
        variant: choice('Material', {
            opaque: 'Opaque',
            glass: 'Frosted glass'
        }),
        border: choice('Border', HAIRLINE),
        elevation: choice('Shadow', ELEVATION),
        scrollbar: choice('Scrollbars', {
            thin: 'Thin',
            hidden: 'Hidden',
            native: "The system's own"
        })
    }),

    control: group('Controls', {
        size: choice(
            'Height',
            SIZE,
            'Of buttons, fields and lists of choices alike. On a touch screen, never smaller than a finger.'
        )
    }),

    button: group('Buttons', {
        shape: choice('Shape', CORNERS),
        main: choice(
            'The main button',
            {
                solid: 'Filled',
                tonal: 'Tinted',
                outline: 'Outlined',
                glass: 'Frosted glass'
            },
            'The one thing to do on a page, such as Play or Save.'
        ),
        second: choice('Other buttons', {
            solid: 'Solid',
            tonal: 'Tinted',
            outline: 'Outlined',
            glass: 'Frosted glass',
            plain: 'Text alone'
        }),
        edge: choice('Border', {
            none: 'None',
            hairline: 'Hairline',
            thick: 'Thick'
        }),
        depth: choice('Shadow', {
            flat: 'None',
            raised: 'Soft',
            hard: 'Hard, as if printed'
        }),
        family: FAMILY,
        letters: LETTERS,
        hover: choice('Under the pointer', {
            tint: 'Changes shade',
            lift: 'Rises',
            glow: 'Glows',
            none: 'Stays the same'
        }),
        press: choice('When pressed', {
            shrink: 'Shrinks',
            sink: 'Goes down',
            none: 'Changes shade'
        })
    }),

    iconButton: group(
        'Icon buttons',
        {
            shape: choice('Shape', CORNERS),
            fill: choice('Behind the icon', {
                none: 'Nothing',
                tonal: 'A tint',
                outline: 'An outline',
                glass: 'Frosted glass'
            })
        },
        'They answer the pointer and a press as the other buttons do.'
    ),

    field: group('Fields', {
        style: choice(
            'Style',
            {
                framed: 'Filled, with a hairline',
                filled: 'Filled',
                outlined: 'Outlined',
                underlined: 'A line below',
                glass: 'Frosted glass'
            },
            'What one writes in, the lists of choices and the search of the header.'
        ),
        shape: choice('Shape', CORNERS),
        label: choice('Label', {
            above: 'Above the field',
            inside: 'In the field'
        })
    }),

    toggle: group('Checkboxes and switches', {
        settings: choice(
            'A setting is',
            { boxes: 'A box to tick', switches: 'A switch' },
            'At the end of its line. In a table, it stays a box.'
        ),
        shape: choice('Shape of a box', CORNERS),
        mark: choice('What is ticked shows', {
            check: 'A tick',
            cross: 'A cross',
            dot: 'A dot',
            fill: 'Its colour alone'
        }),
        switch: choice('Switch', {
            round: 'Round, with a border',
            filled: 'Round, filled',
            square: 'Square',
            thin: 'Thin, under a large thumb'
        })
    }),

    slider: group('Sliders', {
        track: choice('Track', {
            thin: 'Thin',
            medium: 'Medium',
            thick: 'Thick',
            tube: 'As thick as the thumb'
        }),
        ends: choice('Ends', { round: 'Round', square: 'Square' }),
        thumb: choice('Thumb', {
            round: 'Round',
            square: 'Square',
            bar: 'An upright bar',
            diamond: 'A diamond',
            hidden: 'Only under the pointer or the keys'
        }),
        fill: choice('What is before the thumb', {
            solid: 'One colour',
            fade: 'Grows from nothing',
            stripes: 'Stripes',
            notches: 'Notches'
        })
    }),

    link: group(
        'Links',
        {
            line: choice('In a text, a link is', {
                hover: 'Underlined under the pointer',
                always: 'Underlined',
                dotted: 'Underlined with dots',
                marker: 'Marked, as with a pen'
            })
        },
        'Those of the facts, the summaries and the texts of the settings.'
    ),

    focus: group(
        'Where the keyboard is',
        {
            style: choice('The control has', {
                ring: 'A line around it',
                thick: 'A thick line',
                double: 'Two lines',
                dotted: 'Dots, like the lights of a cinema'
            }),
            place: choice('It stands', {
                apart: 'Around it, with a gap',
                touching: 'Against it'
            })
        },
        'Always shown, in the colour made for it. Not that of a pointer.'
    ),

    list: group(
        'Lists',
        {
            rows: choice('A row is', {
                plain: 'On the page itself',
                ruled: 'Above a line',
                striped: 'Darker, every other one',
                cards: 'A card of its own'
            }),
            density: choice('Height', DENSITY),
            highlight: choice('Under the pointer', {
                tint: 'It is tinted',
                fill: 'It takes the main colour',
                edge: 'It gets an edge',
                shift: 'It moves aside'
            }),
            numbers: choice('Its place in the list', {
                plain: 'As the text',
                large: 'Large, in the typeface of the titles',
                badge: 'On a badge',
                none: 'Not shown'
            })
        },
        'The tracks of an album, the episodes of a season, a playlist.'
    ),

    nowPlaying: group(
        'What is playing',
        {
            place: choice(
                'It stands',
                {
                    bar: 'Along the bottom of the window',
                    island: 'On an island above the page',
                    corner: 'In the corner, as a card'
                },
                'On a phone, a card in the corner is an island.'
            ),
            material: choice('Material', {
                surface: 'That of the raised surfaces',
                glass: 'Frosted glass',
                tone: 'The main colour',
                artwork: 'The artwork, out of focus'
            }),
            progress: choice('Where the track is', {
                edge: 'On its upper edge',
                foot: 'On its lower edge',
                row: 'On a line of its own, with the times'
            }),
            artwork: choice('The artwork', {
                cover: 'As it is',
                bleed: 'As high as the bar',
                disc: 'A record that turns',
                none: 'Not shown'
            })
        },
        'The music that goes on while one looks for something else.'
    ),

    player: group(
        'The film',
        {
            place: choice('Its controls stand', {
                edge: 'Along the bottom of the picture',
                island: 'On an island over the picture'
            }),
            material: choice('Material', {
                fade: 'The picture, darker towards the edge',
                band: 'Black bands, as in a cinema',
                surface: 'That of the raised surfaces',
                glass: 'Frosted glass'
            }),
            play: choice('Play and pause', {
                row: 'With the other controls',
                centre: 'Large, in the middle of the picture'
            }),
            line: choice('Where the film is', {
                above: 'On a line of its own, with the times',
                inline: 'On the same line as the controls',
                edge: 'On the edge of the controls'
            }),
            title: choice('The title', {
                top: 'At the top, small',
                foot: 'Over the controls, large'
            })
        },
        'What lies over a film, and leaves it alone when nobody moves.'
    ),

    badge: group(
        'Badges',
        {
            shape: choice('Shape', CORNERS),
            fill: choice('Colour', {
                solid: 'Filled',
                tint: 'Tinted',
                outline: 'Outlined'
            }),
            family: FAMILY,
            letters: LETTERS
        },
        'What is left to watch, how many there are, how serious it is.'
    ),

    icon: group('Icons', {
        shape: choice('Shape', {
            rounded: 'Rounded',
            outlined: 'Plain',
            sharp: 'Sharp'
        }),
        fill: choice('Drawing', {
            solid: 'Filled',
            line: 'A line',
            active: 'A line, filled when it is on'
        }),
        weight: choice('Weight', {
            light: 'Fine',
            regular: 'Regular',
            bold: 'Bold'
        })
    }),

    avatar: group('Pictures of people', {
        shape: choice('Shape', { ...CORNERS, pill: 'Round' })
    }),

    progress: group(
        'Progress bars',
        {
            ends: choice('Ends', { round: 'Round', square: 'Square' }),
            fill: choice('What is done', {
                solid: 'One colour',
                fade: 'Grows from nothing',
                stripes: 'Stripes',
                segments: 'Cut into segments',
                glow: 'Glows'
            }),
            head: choice('Where it has come to', {
                none: 'Nothing more',
                dot: 'A dot',
                tick: 'An upright line'
            })
        },
        'Their height is a token: Sizes — progress bar.'
    ),

    motion: group(
        'Movement',
        {
            page: choice('From one page to the next', {
                fade: 'One fades into the other',
                slide: 'They slide along',
                rise: 'It comes from below',
                zoom: 'One goes into it',
                dip: 'Through the dark',
                turn: 'The page is turned',
                toss: 'Thrown like cards',
                none: 'At once'
            }),
            part: choice('From one part of a page to the next', {
                fade: 'It fades in',
                slide: 'It comes from the side of its tab',
                rise: 'It comes from below',
                pop: 'It pops up',
                wipe: 'It is unrolled',
                none: 'At once'
            }),
            artwork: choice('The artwork one opens', {
                carry: 'Goes along to the page of the item',
                still: 'Stays on its page'
            }),
            theme: choice('When this theme arrives', {
                fade: 'It fades in',
                iris: 'It opens like an iris',
                curtain: 'The curtain opens',
                sweep: 'It is unrolled from the side',
                shutter: 'It comes down like a shutter'
            })
        },
        'How fast is a token: Motion. Nothing moves for a person who asks for less motion.'
    ),

    loading: group('Waiting', {
        style: choice('While something loads', {
            ring: 'A ring that turns',
            dots: 'Dots that jump',
            bars: 'Bars that rise',
            line: 'A line that is drawn',
            leader: 'The leader of a film',
            parasol: 'A parasol that turns'
        })
    }),

    overlay: group('Menus and dialogs', {
        material: choice('Material', {
            solid: 'Opaque',
            glass: 'Frosted glass',
            tinted: 'Tinted with the main colour'
        }),
        shape: choice('Shape', CORNERS),
        edge: choice('Border', {
            none: 'None',
            hairline: 'Hairline',
            thick: 'Thick'
        }),
        depth: choice('Shadow', {
            flat: 'None',
            raised: 'Soft',
            hard: 'Hard, as if printed',
            glow: 'Glows in the main colour'
        }),
        veil: choice('The page behind', {
            dim: 'Darker',
            dark: 'Almost gone',
            blur: 'Out of focus',
            tint: 'In the main colour',
            none: 'Stays as it is'
        }),
        dialog: choice('Dialogs stand', {
            center: 'In the middle',
            sheet: 'At the bottom',
            side: 'At the side'
        }),
        phone: choice('On a phone, menus and dialogs', {
            sheet: 'Come from below',
            same: 'Stand where they do on a computer'
        }),
        enter: choice(
            'They arrive',
            {
                fade: 'By fading in',
                rise: 'By rising',
                grow: 'By growing',
                unfold: 'By unfolding',
                none: 'At once'
            },
            'Nothing moves for a person who asks for less motion.'
        ),
        items: choice('Entries of a menu', {
            plain: 'From edge to edge',
            rounded: 'Rounded, within the edges',
            ruled: 'A line between each'
        }),
        family: FAMILY,
        letters: LETTERS
    }),

    message: group('Messages', {
        place: choice('They appear', {
            corner: 'In the lower corner',
            bottom: 'At the bottom, in the middle',
            top: 'At the top, in the middle'
        }),
        style: choice('Material', {
            inverse: 'The opposite of the page',
            tone: 'The main colour',
            overlay: 'That of the menus'
        }),
        tooltip: choice('What a control says of itself', {
            inverse: 'The opposite of the page',
            overlay: 'The material of the menus'
        })
    }),

    mediaCard: group(
        'Media cards',
        {
            shape: choice(
                'Shape',
                SHAPE,
                'Corners, shadow and border only apply to rectangles. The title of another shape is always below.'
            ),
            imageAspect: choice('Artwork', ASPECT),
            titlePlacement: choice('Title', {
                below: 'Below',
                overlay: 'Over the artwork',
                wide: 'Over a wide picture, below a poster, which names itself'
            }),
            titleLines: choice(
                'Title length',
                { 1: 'One line', 2: 'Two lines', 3: 'Three lines' },
                'Search results and titles over the artwork always get two.'
            ),
            hoverEffect: choice('When pointed at', {
                none: 'Nothing',
                lift: 'Lift',
                zoom: 'Zoom'
            }),
            corners: choice('Corners', {
                none: 'Square',
                small: 'Small',
                medium: 'Medium',
                large: 'Large'
            }),
            shadow: choice('Shadow', {
                none: 'None',
                level1: 'Low',
                level2: 'Medium',
                level3: 'High'
            }),
            border: choice('Border', HAIRLINE),
            progress: choice('Progress', {
                bottom: 'At its bottom edge',
                top: 'At its top edge',
                inset: 'Within the artwork',
                none: 'Hidden'
            }),
            family: FAMILY,
            letters: LETTERS,
            badges: choice(
                'Watched badges',
                { visible: 'Visible', hidden: 'Hidden' },
                'Hidden badges are still read out by screen readers.'
            )
        },
        'A page may set its own artwork or card shape below.'
    ),

    navigation: group(
        'Navigation',
        {
            place: choice(
                'Place',
                { header: 'In the header', side: 'In a column' },
                'A narrow window has its own, below.'
            ),
            phone: choice('On a phone', {
                dock: 'In a dock at the bottom',
                menu: 'In a menu, behind a button'
            }),
            side: choice('The column stands', {
                start: 'Before the page',
                end: 'After the page'
            }),
            items: choice('A destination shows', {
                both: 'Its picture and its name',
                names: 'Its name',
                pictures: 'Its picture',
                current: 'Its picture, and the name of the current one',
                stacked: 'Its name under its picture',
                unfold: 'Its picture, and its name when the column is used'
            }),
            mark: MARK,
            shape: choice('Shape', CORNERS),
            group: GROUPING,
            family: FAMILY,
            letters: LETTERS
        },
        'How the navigation looks. What it lists depends on the account and its libraries.'
    ),

    tabs: group(
        'Tabs',
        {
            mark: MARK,
            shape: choice('Shape', CORNERS),
            group: GROUPING,
            family: FAMILY,
            letters: LETTERS
        },
        'The parts of a page, such as those of a library.'
    ),

    header: group(
        'Header',
        {
            anchor: choice('When scrolling', {
                fixed: 'Stays, over the page',
                sticky: 'Stays, above the page',
                static: 'Scrolls away'
            }),
            search: choice('Search', { button: 'Button', field: 'Field' }),
            density: choice('Height', DENSITY),
            shape: choice('Shape', {
                bar: 'Full width',
                floating: 'Floating'
            }),
            material: group('Material', {
                rest: choice('At the top of a page', {
                    transparent: 'Transparent',
                    surface: 'Opaque',
                    glass: 'Frosted glass'
                }),
                scrolled: choice('Once scrolled', {
                    surface: 'Opaque',
                    glass: 'Frosted glass'
                })
            }),
            separator: choice('Lower edge', {
                none: 'None',
                hairline: 'Hairline',
                shadow: 'Shadow'
            }),
            brand: group('Brand', {
                show: choice('Shows', {
                    markAndName: 'Logo and name',
                    mark: 'Logo',
                    name: 'Name'
                }),
                size: choice('Size', SIZE),
                label: choice('Name', {
                    server: "The server's",
                    product: 'Tesserafin'
                })
            }),
            layout: choice('Destinations are', {
                start: 'At the start',
                centered: 'Centred'
            }),
            actions: group('Actions', {
                labels: choice('Shown as', {
                    icons: 'Icons',
                    iconsAndLabels: 'Icons and labels'
                })
            }),
            overlap: choice(
                'Large artwork',
                {
                    none: 'Starts below the header',
                    hero: 'Runs under the header'
                },
                'For pages that open on a large picture.'
            )
        },
        'A narrow window keeps the header simple: full width, at the start, icons only.'
    ),

    title: group(
        'Titles',
        {
            letters: LETTERS,
            size: choice('Size', {
                small: 'Small',
                medium: 'Medium',
                large: 'Large',
                huge: 'Very large'
            }),
            page: choice('That of a page is', {
                near: 'A little larger than the others',
                large: 'Much larger',
                poster: 'As large as on a poster'
            }),
            align: choice('Those of sections stand', {
                start: 'At the start',
                center: 'In the middle'
            }),
            mark: choice('Those of sections have', {
                none: 'Nothing',
                bar: 'A bar before them',
                rule: 'A line after them',
                sides: 'A line on each side',
                over: 'A line above them',
                block: 'Colour behind them'
            }),
            spacing: choice('Space around those', {
                normal: 'Normal',
                loose: 'Loose'
            })
        },
        'Their typeface, its weight and its spacing are tokens: Typography — titles.'
    ),

    grid: group(
        'Grids',
        {
            library: choice('Libraries', SIZE),
            people: choice('People', SIZE),
            episodes: choice('Episodes', SIZE),
            chapters: choice('Chapters', SIZE)
        },
        "The size of the cards. A viewer's compact view still makes them smaller."
    ),

    page: group('Pages', {
        margin: choice('At their sides', {
            narrow: 'A thin margin',
            normal: 'A margin',
            wide: 'A wide margin'
        }),
        home: group('Home', {
            sections: order('Sections', {
                hero: 'Featured title',
                continueWatching: 'Continue watching',
                nextUp: 'Next up',
                latestMedia: 'Latest from each library',
                libraries: 'My media'
            }),
            featured: group('Featured title', {
                words: choice('The words stand', {
                    over: 'On the picture',
                    beside: 'Beside it, on the page'
                }),
                height: choice('Height', {
                    low: 'Low, the shelves stay in view',
                    tall: 'Tall'
                })
            }),
            shelfDensity: choice('Space between cards', DENSITY),
            backdrop: BACKDROP,
            shelves: group('Shelves', {
                continueWatching: shelf('Continue watching'),
                nextUp: shelf('Next up'),
                latestMedia: shelf('Latest from each library'),
                libraries: shelf('My media')
            })
        }),
        library: group('Library', {
            layout: choice('Layout', {
                grid: 'Grid',
                shelf: 'Row that scrolls'
            }),
            cardAspect: choice('Artwork', ASPECT),
            filters: choice('Filters', {
                inline: 'In the page',
                drawer: 'In a drawer'
            })
        }),
        itemDetails: group(
            'Details',
            {
                hero: choice(
                    'Artwork',
                    {
                        backdrop: 'Banner and poster',
                        poster: 'Poster only',
                        minimal: 'Small poster',
                        immersive: 'Full-width picture'
                    },
                    'A title without a large picture, and a viewer who turned it off, get the poster.'
                ),
                name: choice(
                    'The name',
                    {
                        logo: 'The logo of the title',
                        text: 'Written, in the typeface of the titles'
                    },
                    'Without a logo, and on a light page, it is written.'
                ),
                backdrop: BACKDROP,
                facts: choice('Facts', {
                    table: 'Table',
                    inline: 'On one line'
                }),
                controls: choice('Buttons and tracks', {
                    form: 'Form',
                    pill: 'Player controls',
                    icons: 'Pictures over their names'
                }),
                people: choice('Cast and crew', {
                    cards: 'Cards',
                    portraits: 'Round portraits'
                }),
                sections: order('Sections', {
                    overview: 'Overview and tagline',
                    mediaInfo: 'Details, tags and links',
                    nextUp: 'Next up',
                    episodes:
                        'Contents — episodes, tracks and collection items',
                    lyrics: 'Lyrics',
                    moreFrom: 'More from this artist or season',
                    cast: 'Cast and crew',
                    schedule: 'Schedule and programme guide',
                    extras: 'Extras and music videos',
                    chapters: 'Scenes',
                    related: 'Related and collections'
                })
            },
            'The name, the play button, the tracks and every warning are always there.'
        ),
        settings: group('Settings', {
            layout: choice('Layout', {
                list: 'A list',
                tiles: 'Tiles, a sign on each'
            })
        }),
        login: group(
            'Sign-in',
            {
                layout: choice('Layout', {
                    centered: 'Centred',
                    panel: 'Panel',
                    split: 'Panel at the edge'
                }),
                users: choice('People', {
                    cards: 'Cards',
                    avatars: 'Pictures',
                    list: 'List'
                })
            },
            'Every way to sign in stays available.'
        )
    })
});

/** What a theme has chosen, once every choice is made. */
export type Chosen<F> =
    F extends Group<infer G>
        ? { readonly [K in keyof G]: Chosen<G[K]> }
        : F extends Order<infer O>
          ? readonly (keyof O)[]
          : F extends Choice<infer O>
            ? keyof O
            : never;

/** The values of a field, as a theme writes them: a number is a number. */
export const valuesOf = ({ options }: Choice | Order): (string | number)[] =>
    Object.keys(options).map((key) => (/^\d+$/.test(key) ? Number(key) : key));

/** The JSON Schema of a field. Closed: a key or a value that is not in the table is refused. */
export function toSchema(field: Field): object {
    if (field.type === 'group') {
        return {
            type: 'object',
            additionalProperties: false,
            properties: Object.fromEntries(
                Object.entries(field.fields).map(([key, child]) => [
                    key,
                    toSchema(child)
                ])
            )
        };
    }
    const value = { enum: valuesOf(field) };
    return field.type === 'choice'
        ? value
        : { type: 'array', minItems: 1, uniqueItems: true, items: value };
}

/** `theme.schema.json`, which leaves the presentation out, with this table in its place. */
export const withVocabulary = <S extends { properties: object }>(
    schema: S
) => ({
    ...schema,
    properties: { ...schema.properties, presentation: toSchema(VOCABULARY) }
});
