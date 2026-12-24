/** How the Item Details page follows the theme: the order of its sections, and its artwork. */
import type {
    ItemDetailsRecipe,
    ItemDetailsSection
} from 'themes/platform/contract';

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

/** The families to show, in order, each in its column. */
export function placeFamilies(
    sections: readonly ItemDetailsSection[]
): FamilyPlace[] {
    let besideThePoster = true;
    return sections.map((family) => {
        besideThePoster &&= BESIDE_THE_POSTER.has(family);
        return { family, column: besideThePoster ? 'hero' : 'full' };
    });
}

/** What is drawn around the poster, which is always there. */
export interface HeroLayout {
    treatment: ItemDetailsRecipe['hero'];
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
    treatment: ItemDetailsRecipe['hero'];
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
