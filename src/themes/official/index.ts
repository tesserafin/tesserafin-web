/* Generated from tesserafin-design/themes by `npm run generate:tokens`: do not edit. */

import './official.classic.css';
import './official.edition.css';
import './official.cinema.css';
import './official.vibrant.css';
import './official.glass.css';

import type { ThemeSummary } from '../platform/contract';

const THEMES: readonly ThemeSummary[] = [
    {
        "id": "official.classic",
        "name": "Tesserafin Classic",
        "modes": [
            "dark",
            "light"
        ],
        "backgrounds": {
            "dark": "#050e22",
            "light": "#f7f8ff"
        },
        "presentation": {
            "surface": {
                "variant": "opaque",
                "border": "none",
                "elevation": "level1"
            },
            "button": {
                "shape": "rounded",
                "main": "solid",
                "second": "tonal",
                "hover": "lift",
                "press": "shrink"
            },
            "field": {
                "style": "framed",
                "shape": "rounded",
                "label": "above"
            },
            "toggle": {
                "settings": "boxes",
                "shape": "rounded",
                "mark": "check",
                "switch": "round"
            },
            "badge": {
                "shape": "pill",
                "fill": "solid",
                "family": "inherit",
                "letters": "normal"
            },
            "icon": {
                "shape": "rounded",
                "fill": "solid",
                "weight": "regular"
            },
            "avatar": {
                "shape": "pill"
            },
            "progress": {
                "ends": "round",
                "fill": "solid",
                "head": "none"
            },
            "motion": {
                "page": "slide",
                "part": "slide",
                "theme": "fade"
            },
            "loading": {
                "style": "ring"
            },
            "slider": {
                "track": "medium",
                "ends": "round",
                "thumb": "round",
                "fill": "solid"
            },
            "link": {
                "line": "hover"
            },
            "focus": {
                "style": "ring",
                "place": "apart"
            },
            "list": {
                "rows": "plain",
                "density": "comfortable",
                "highlight": "tint",
                "numbers": "plain"
            },
            "nowPlaying": {
                "place": "island",
                "material": "surface",
                "progress": "row",
                "artwork": "cover"
            },
            "player": {
                "place": "edge",
                "material": "fade",
                "play": "row",
                "line": "above",
                "title": "top"
            },
            "overlay": {
                "material": "solid",
                "shape": "rounded",
                "edge": "none",
                "depth": "raised",
                "veil": "dim",
                "dialog": "center",
                "phone": "sheet",
                "enter": "grow",
                "items": "rounded"
            },
            "message": {
                "place": "corner",
                "style": "inverse",
                "tooltip": "inverse"
            },
            "mediaCard": {
                "imageAspect": "poster",
                "titlePlacement": "below",
                "hoverEffect": "lift"
            },
            "navigation": {
                "place": "side",
                "items": "both",
                "mark": "tint",
                "shape": "soft",
                "group": "band"
            },
            "title": {
                "page": "large"
            },
            "tabs": {
                "mark": "line",
                "group": "edge"
            },
            "page": {
                "margin": "normal",
                "home": {
                    "sections": [
                        "hero",
                        "continueWatching",
                        "nextUp",
                        "latestMedia",
                        "libraries"
                    ],
                    "featured": {
                        "words": "beside",
                        "height": "low"
                    },
                    "shelfDensity": "compact"
                },
                "library": {
                    "layout": "grid",
                    "cardAspect": "poster",
                    "filters": "inline"
                },
                "itemDetails": {
                    "hero": "backdrop",
                    "name": "logo",
                    "facts": "table",
                    "controls": "form",
                    "people": "cards",
                    "sections": [
                        "overview",
                        "mediaInfo",
                        "nextUp",
                        "episodes",
                        "lyrics",
                        "moreFrom",
                        "cast",
                        "schedule",
                        "extras",
                        "chapters",
                        "related"
                    ]
                },
                "settings": {
                    "layout": "tiles"
                }
            }
        }
    },
    {
        "id": "official.edition",
        "name": "Tesserafin Édition",
        "modes": [
            "dark",
            "light"
        ],
        "backgrounds": {
            "dark": "#171613",
            "light": "#f4efe4"
        },
        "presentation": {
            "surface": {
                "variant": "opaque",
                "border": "hairline",
                "elevation": "level0"
            },
            "button": {
                "shape": "square",
                "main": "solid",
                "second": "outline",
                "press": "none",
                "family": "display"
            },
            "iconButton": {
                "shape": "square",
                "fill": "none"
            },
            "field": {
                "style": "underlined",
                "shape": "square",
                "label": "above"
            },
            "toggle": {
                "settings": "boxes",
                "shape": "square",
                "mark": "cross",
                "switch": "square"
            },
            "badge": {
                "shape": "square",
                "fill": "outline",
                "family": "inherit",
                "letters": "smallCapitals"
            },
            "icon": {
                "shape": "sharp",
                "fill": "line",
                "weight": "light"
            },
            "avatar": {
                "shape": "square"
            },
            "progress": {
                "ends": "square",
                "fill": "solid",
                "head": "tick"
            },
            "motion": {
                "page": "turn",
                "part": "wipe",
                "artwork": "still",
                "theme": "sweep"
            },
            "loading": {
                "style": "line"
            },
            "slider": {
                "track": "thin",
                "ends": "square",
                "thumb": "square",
                "fill": "solid"
            },
            "link": {
                "line": "always"
            },
            "focus": {
                "style": "ring",
                "place": "touching"
            },
            "list": {
                "rows": "ruled",
                "density": "spacious",
                "highlight": "shift",
                "numbers": "large"
            },
            "nowPlaying": {
                "place": "bar",
                "material": "surface",
                "progress": "edge",
                "artwork": "bleed"
            },
            "player": {
                "place": "edge",
                "material": "surface",
                "play": "row",
                "line": "inline",
                "title": "foot"
            },
            "overlay": {
                "material": "solid",
                "shape": "square",
                "edge": "hairline",
                "depth": "flat",
                "veil": "dim",
                "dialog": "side",
                "phone": "sheet",
                "enter": "unfold",
                "items": "ruled",
                "family": "display"
            },
            "message": {
                "place": "bottom",
                "style": "overlay",
                "tooltip": "inverse"
            },
            "mediaCard": {
                "family": "display",
                "letters": "normal",
                "imageAspect": "backdrop",
                "titlePlacement": "below",
                "hoverEffect": "none"
            },
            "navigation": {
                "place": "side",
                "phone": "menu",
                "items": "names",
                "mark": "line",
                "shape": "square",
                "group": "ruled",
                "family": "display"
            },
            "tabs": {
                "mark": "line",
                "shape": "square",
                "group": "edge",
                "family": "display"
            },
            "page": {
                "margin": "wide",
                "home": {
                    "sections": [
                        "hero",
                        "continueWatching",
                        "latestMedia",
                        "nextUp",
                        "libraries"
                    ],
                    "shelfDensity": "spacious",
                    "shelves": {
                        "continueWatching": {
                            "layout": "list"
                        },
                        "nextUp": {
                            "layout": "list"
                        },
                        "latestMedia": {
                            "layout": "mosaic"
                        },
                        "libraries": {
                            "layout": "grid"
                        }
                    }
                },
                "library": {
                    "layout": "grid",
                    "cardAspect": "backdrop",
                    "filters": "inline"
                },
                "itemDetails": {
                    "hero": "poster",
                    "name": "text",
                    "facts": "inline",
                    "controls": "form",
                    "people": "cards",
                    "sections": [
                        "overview",
                        "mediaInfo",
                        "nextUp",
                        "episodes",
                        "lyrics",
                        "moreFrom",
                        "cast",
                        "schedule",
                        "extras",
                        "chapters",
                        "related"
                    ]
                },
                "settings": {
                    "layout": "list"
                }
            },
            "header": {
                "anchor": "sticky",
                "search": "field",
                "brand": {
                    "show": "name",
                    "label": "product"
                },
                "density": "comfortable",
                "material": {
                    "rest": "surface",
                    "scrolled": "surface"
                },
                "separator": "hairline"
            },
            "grid": {
                "library": "large",
                "episodes": "large"
            },
            "title": {
                "size": "large",
                "page": "poster",
                "mark": "over",
                "spacing": "loose"
            }
        }
    },
    {
        "id": "official.cinema",
        "name": "Cinéma",
        "modes": [
            "dark"
        ],
        "backgrounds": {
            "dark": "#0d0a0b"
        },
        "presentation": {
            "surface": {
                "variant": "opaque",
                "border": "none",
                "elevation": "level0"
            },
            "control": {
                "size": "large"
            },
            "button": {
                "shape": "ticket",
                "main": "solid",
                "second": "outline",
                "letters": "capitals",
                "hover": "glow",
                "press": "sink",
                "family": "display"
            },
            "iconButton": {
                "shape": "pill",
                "fill": "outline"
            },
            "field": {
                "style": "outlined",
                "shape": "square",
                "label": "above"
            },
            "toggle": {
                "settings": "boxes",
                "shape": "cut",
                "mark": "check",
                "switch": "thin"
            },
            "badge": {
                "shape": "ticket",
                "fill": "solid",
                "family": "display",
                "letters": "capitals"
            },
            "icon": {
                "shape": "sharp",
                "fill": "solid",
                "weight": "regular"
            },
            "avatar": {
                "shape": "pill"
            },
            "progress": {
                "ends": "square",
                "fill": "segments",
                "head": "none"
            },
            "motion": {
                "page": "dip",
                "part": "fade",
                "theme": "curtain"
            },
            "loading": {
                "style": "leader"
            },
            "slider": {
                "track": "medium",
                "ends": "square",
                "thumb": "bar",
                "fill": "notches"
            },
            "link": {
                "line": "dotted"
            },
            "focus": {
                "style": "dotted",
                "place": "apart"
            },
            "list": {
                "rows": "ruled",
                "density": "comfortable",
                "highlight": "edge",
                "numbers": "badge"
            },
            "nowPlaying": {
                "place": "bar",
                "material": "surface",
                "progress": "foot",
                "artwork": "cover"
            },
            "player": {
                "place": "edge",
                "material": "band",
                "play": "centre",
                "line": "edge",
                "title": "foot"
            },
            "overlay": {
                "material": "solid",
                "shape": "ticket",
                "edge": "hairline",
                "depth": "raised",
                "veil": "dark",
                "dialog": "center",
                "phone": "sheet",
                "enter": "fade",
                "items": "plain",
                "family": "display",
                "letters": "capitals"
            },
            "message": {
                "place": "bottom",
                "style": "overlay",
                "tooltip": "overlay"
            },
            "mediaCard": {
                "family": "display",
                "letters": "capitals",
                "imageAspect": "backdrop",
                "titlePlacement": "wide",
                "hoverEffect": "zoom",
                "corners": "none"
            },
            "navigation": {
                "place": "header",
                "items": "names",
                "mark": "line",
                "shape": "square",
                "group": "free",
                "family": "display",
                "letters": "capitals"
            },
            "tabs": {
                "mark": "line",
                "shape": "square",
                "group": "free",
                "family": "display",
                "letters": "capitals"
            },
            "page": {
                "margin": "wide",
                "home": {
                    "sections": [
                        "hero",
                        "continueWatching",
                        "nextUp",
                        "latestMedia",
                        "libraries"
                    ],
                    "shelfDensity": "comfortable",
                    "shelves": {
                        "continueWatching": {
                            "shape": "ticket"
                        },
                        "nextUp": {
                            "shape": "ticket"
                        },
                        "latestMedia": {
                            "layout": "grid"
                        }
                    }
                },
                "library": {
                    "layout": "grid",
                    "cardAspect": "backdrop",
                    "filters": "drawer"
                },
                "itemDetails": {
                    "hero": "immersive",
                    "name": "text",
                    "facts": "inline",
                    "controls": "pill",
                    "people": "cards",
                    "sections": [
                        "overview",
                        "mediaInfo",
                        "nextUp",
                        "episodes",
                        "lyrics",
                        "moreFrom",
                        "cast",
                        "schedule",
                        "extras",
                        "chapters",
                        "related"
                    ]
                },
                "settings": {
                    "layout": "tiles"
                }
            },
            "header": {
                "anchor": "fixed",
                "search": "field",
                "brand": {
                    "show": "markAndName",
                    "label": "product"
                },
                "density": "spacious",
                "material": {
                    "rest": "transparent",
                    "scrolled": "surface"
                },
                "separator": "none",
                "overlap": "hero"
            },
            "grid": {
                "library": "large",
                "episodes": "large"
            },
            "title": {
                "letters": "capitals",
                "size": "large",
                "page": "large",
                "align": "center",
                "mark": "sides"
            }
        }
    },
    {
        "id": "official.vibrant",
        "name": "Vibrant",
        "modes": [
            "light"
        ],
        "backgrounds": {
            "light": "#ffc52e"
        },
        "presentation": {
            "surface": {
                "variant": "opaque",
                "border": "none",
                "elevation": "level0"
            },
            "control": {
                "size": "large"
            },
            "button": {
                "shape": "pill",
                "main": "solid",
                "second": "tonal",
                "edge": "thick",
                "depth": "hard",
                "letters": "bold",
                "hover": "lift",
                "press": "sink"
            },
            "iconButton": {
                "shape": "soft",
                "fill": "tonal"
            },
            "field": {
                "style": "filled",
                "shape": "soft",
                "label": "above"
            },
            "toggle": {
                "settings": "boxes",
                "shape": "soft",
                "mark": "check",
                "switch": "round"
            },
            "badge": {
                "shape": "cut",
                "fill": "solid",
                "family": "inherit",
                "letters": "bold"
            },
            "icon": {
                "shape": "rounded",
                "fill": "solid",
                "weight": "bold"
            },
            "avatar": {
                "shape": "soft"
            },
            "progress": {
                "ends": "round",
                "fill": "stripes",
                "head": "none"
            },
            "motion": {
                "page": "toss",
                "part": "pop",
                "theme": "shutter"
            },
            "loading": {
                "style": "parasol"
            },
            "slider": {
                "track": "thick",
                "ends": "round",
                "thumb": "round",
                "fill": "stripes"
            },
            "link": {
                "line": "marker"
            },
            "focus": {
                "style": "double",
                "place": "apart"
            },
            "list": {
                "rows": "striped",
                "density": "comfortable",
                "highlight": "fill",
                "numbers": "badge"
            },
            "nowPlaying": {
                "place": "corner",
                "material": "tone",
                "progress": "row",
                "artwork": "disc"
            },
            "player": {
                "place": "island",
                "material": "surface",
                "play": "centre",
                "line": "inline",
                "title": "top"
            },
            "overlay": {
                "material": "solid",
                "shape": "soft",
                "edge": "thick",
                "depth": "hard",
                "veil": "tint",
                "dialog": "center",
                "phone": "sheet",
                "enter": "grow",
                "items": "rounded",
                "letters": "bold"
            },
            "message": {
                "place": "top",
                "style": "tone",
                "tooltip": "inverse"
            },
            "mediaCard": {
                "family": "inherit",
                "letters": "bold",
                "shape": "ogee",
                "imageAspect": "poster",
                "titlePlacement": "below",
                "hoverEffect": "lift",
                "progress": "inset",
                "titleLines": 2
            },
            "navigation": {
                "place": "header",
                "items": "both",
                "mark": "fill",
                "shape": "pill",
                "group": "free",
                "family": "display"
            },
            "tabs": {
                "mark": "fill",
                "shape": "pill",
                "group": "free",
                "family": "display"
            },
            "page": {
                "margin": "narrow",
                "home": {
                    "sections": [
                        "hero",
                        "libraries",
                        "continueWatching",
                        "latestMedia",
                        "nextUp"
                    ],
                    "shelfDensity": "spacious",
                    "shelves": {
                        "libraries": {
                            "layout": "grid",
                            "shape": "scallop"
                        },
                        "continueWatching": {
                            "layout": "mosaic",
                            "shape": "ticket"
                        },
                        "latestMedia": {
                            "layout": "stagger",
                            "shape": "ogee"
                        },
                        "nextUp": {
                            "layout": "list",
                            "shape": "slant"
                        }
                    }
                },
                "library": {
                    "layout": "grid",
                    "cardAspect": "poster",
                    "filters": "drawer"
                },
                "itemDetails": {
                    "hero": "poster",
                    "name": "text",
                    "facts": "inline",
                    "controls": "icons",
                    "people": "portraits",
                    "sections": [
                        "overview",
                        "mediaInfo",
                        "nextUp",
                        "episodes",
                        "lyrics",
                        "moreFrom",
                        "cast",
                        "schedule",
                        "extras",
                        "chapters",
                        "related"
                    ]
                },
                "settings": {
                    "layout": "tiles"
                }
            },
            "header": {
                "anchor": "fixed",
                "search": "field",
                "brand": {
                    "show": "markAndName",
                    "label": "product"
                },
                "density": "spacious",
                "material": {
                    "rest": "surface",
                    "scrolled": "surface"
                },
                "separator": "none",
                "overlap": "none"
            },
            "grid": {
                "library": "medium",
                "episodes": "large"
            },
            "title": {
                "size": "large",
                "page": "large",
                "mark": "block"
            }
        }
    },
    {
        "id": "official.glass",
        "name": "Tesserafin Glass",
        "modes": [
            "dark",
            "light"
        ],
        "backgrounds": {
            "dark": "#0b0e14",
            "light": "#eef2f8"
        },
        "presentation": {
            "surface": {
                "variant": "glass",
                "border": "hairline",
                "elevation": "level2"
            },
            "button": {
                "shape": "pill",
                "main": "solid",
                "second": "glass",
                "hover": "glow",
                "press": "shrink"
            },
            "iconButton": {
                "shape": "pill",
                "fill": "glass"
            },
            "field": {
                "style": "glass",
                "shape": "soft",
                "label": "inside"
            },
            "toggle": {
                "settings": "switches",
                "shape": "soft",
                "mark": "check",
                "switch": "filled"
            },
            "badge": {
                "shape": "pill",
                "fill": "tint",
                "family": "inherit",
                "letters": "normal"
            },
            "icon": {
                "shape": "rounded",
                "fill": "active",
                "weight": "regular"
            },
            "avatar": {
                "shape": "soft"
            },
            "progress": {
                "ends": "round",
                "fill": "glow",
                "head": "none"
            },
            "motion": {
                "page": "zoom",
                "part": "rise",
                "theme": "iris"
            },
            "loading": {
                "style": "dots"
            },
            "slider": {
                "track": "tube",
                "ends": "round",
                "thumb": "round",
                "fill": "solid"
            },
            "link": {
                "line": "hover"
            },
            "focus": {
                "style": "thick",
                "place": "apart"
            },
            "list": {
                "rows": "cards",
                "density": "comfortable",
                "highlight": "tint",
                "numbers": "plain"
            },
            "nowPlaying": {
                "place": "island",
                "material": "glass",
                "progress": "row",
                "artwork": "cover"
            },
            "player": {
                "place": "island",
                "material": "glass",
                "play": "row",
                "line": "above",
                "title": "foot"
            },
            "overlay": {
                "material": "glass",
                "shape": "soft",
                "edge": "hairline",
                "depth": "raised",
                "veil": "blur",
                "dialog": "center",
                "phone": "sheet",
                "enter": "rise",
                "items": "rounded"
            },
            "message": {
                "place": "top",
                "style": "overlay",
                "tooltip": "overlay"
            },
            "mediaCard": {
                "imageAspect": "poster",
                "titlePlacement": "wide",
                "hoverEffect": "zoom",
                "progress": "inset"
            },
            "navigation": {
                "place": "header",
                "items": "both",
                "mark": "fill",
                "shape": "pill",
                "group": "island"
            },
            "tabs": {
                "mark": "fill",
                "shape": "pill",
                "group": "island"
            },
            "title": {
                "size": "large",
                "page": "large"
            },
            "page": {
                "margin": "normal",
                "home": {
                    "sections": [
                        "hero",
                        "continueWatching",
                        "nextUp",
                        "latestMedia",
                        "libraries"
                    ],
                    "shelfDensity": "spacious",
                    "backdrop": "ambient",
                    "shelves": {
                        "latestMedia": {
                            "layout": "stagger"
                        },
                        "libraries": {
                            "shape": "circle"
                        }
                    }
                },
                "library": {
                    "layout": "grid",
                    "cardAspect": "backdrop",
                    "filters": "drawer"
                },
                "itemDetails": {
                    "hero": "immersive",
                    "name": "logo",
                    "backdrop": "ambient",
                    "facts": "inline",
                    "controls": "icons",
                    "people": "portraits",
                    "sections": [
                        "mediaInfo",
                        "overview",
                        "cast",
                        "nextUp",
                        "episodes",
                        "moreFrom",
                        "lyrics",
                        "extras",
                        "chapters",
                        "schedule",
                        "related"
                    ]
                },
                "settings": {
                    "layout": "list"
                }
            }
        }
    }
];

export default THEMES;
