/** How the Item Details page follows the theme: the order of its sections, and its artwork. */
import type {
    ItemDetailsHero,
    ItemDetailsSection
} from 'themes/platform/contract';
import { PLATFORM_DEFAULT_PRESENTATION } from 'themes/platform/resolvePresentation';

import type { DetailSectionColumn } from '../constants/sections';

/** The families that stand beside the poster, as long as nothing before them takes the full width. */
const BESIDE_THE_POSTER: ReadonlySet<ItemDetailsSection> = new Set([
    'overview',
    'mediaInfo'
]);

export interface FamilyPlace {
    family: ItemDetailsSection;
    column: DetailSectionColumn;
}

/** The families to show, in order, each in its column. A recipe that names none gets the default. */
export function placeFamilies(
    sections: readonly ItemDetailsSection[]
): FamilyPlace[] {
    const families = sections.length
        ? new Set(sections)
        : PLATFORM_DEFAULT_PRESENTATION.page.itemDetails.sections;

    let besideThePoster = true;
    return [...families].map((family) => {
        besideThePoster &&= BESIDE_THE_POSTER.has(family);
        return { family, column: besideThePoster ? 'hero' : 'full' };
    });
}

/** What is drawn around the poster, which is always there. */
export interface HeroLayout {
    treatment: ItemDetailsHero;
    backdrop: boolean;
    logo: boolean;
}

/**
 * How the artwork is laid out. The item decides first whether it may have a backdrop, then the
 * viewer's own setting, and the theme chooses among what is left.
 */
export function resolveHeroLayout({
    treatment,
    itemSupportsBackdrop,
    userWantsBackdrop,
    itemHasBackdropImage = true
}: {
    treatment: ItemDetailsHero;
    itemSupportsBackdrop: boolean;
    userWantsBackdrop: boolean;
    itemHasBackdropImage?: boolean;
}): HeroLayout {
    const allowed = itemSupportsBackdrop && userWantsBackdrop;

    // `immersive` is built on the picture: without one it would be a tall empty header.
    if (treatment === 'immersive' && !(allowed && itemHasBackdropImage)) {
        return { treatment: 'poster', backdrop: false, logo: true };
    }

    return {
        treatment,
        backdrop:
            allowed && (treatment === 'backdrop' || treatment === 'immersive'),
        logo: treatment !== 'minimal'
    };
}
