/** Photos of all shapes, drawn here: their number on a colour. */
import type { Item } from './items';
import type { Pack } from './packs';
import { type Answers, SERVER_ID, reply } from './server';

const RATIOS = [1.5, 0.75, 1.33, 1, 0.56, 1.78, 0.67, 3];

const photo = (index: number): Item => ({
    Id: `photo-${index}`,
    Name: `Photo ${index}`,
    Type: 'Photo',
    MediaType: 'Photo',
    ServerId: SERVER_ID,
    ImageTags: { Primary: `tag-${index}` },
    PrimaryImageAspectRatio: RATIOS[index % RATIOS.length]
});

export const photoPack = (count: number): Pack => ({
    Id: 'pack-photos',
    Name: 'Summer',
    Media: 'Photos',
    VisibleItemCount: count,
    items: Array.from({ length: count }, (_, index) => photo(index + 1))
});

export const photoAnswers: Answers = {
    'GET /Items/:item/Images/:type': ({ params: { item } }) => {
        const index = Number(item.replace('photo-', ''));
        const width = Math.round(600 * RATIOS[index % RATIOS.length]);
        return reply(
            200,
            `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="600"><rect width="100%" height="100%" fill="hsl(${(index * 47) % 360} 45% 45%)"/><text x="50%" y="55%" font-size="120" text-anchor="middle" fill="white">${index}</text></svg>`,
            'image/svg+xml'
        );
    }
};
