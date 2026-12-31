/**
 * The content packs one user sees, and what a manager can do to them. How many items a pack holds and
 * which one stands for it are written, as the server decides both: a page that counted or chose for
 * itself would show something else.
 */
import type { Item } from './items';
import { type Answers, type Question, list, reply } from './server';

export interface Pack {
    Id: string;
    Name: string;
    Description?: string | null;
    Media?: string;
    VisibleItemCount: number;
    RepresentativeItemId?: string;
    items: Item[];
    /** Its album artists. */
    artists?: Item[];
}

export interface Packs {
    packs: Pack[];
    /** The packs of an item, by its id. */
    memberships: Record<string, string[]>;
}

const packDto = ({ items: _, artists: __, ...pack }: Pack) => pack;

export const packAnswers = (mine: Packs): Answers => {
    const ofPack =
        (answer: (pack: Pack, question: Question) => unknown) =>
        (question: Question) => {
            const pack = mine.packs.find(
                ({ Id }) => Id === question.params.pack
            );
            return pack ? answer(pack, question) : reply(404);
        };
    const packsOf = (item: string) => mine.memberships[item] ?? [];

    return {
        'GET /ContentPacks': () => mine.packs.map(packDto),
        'POST /ContentPacks': ({ body }) => {
            const pack: Pack = {
                Id: `pack-created-${mine.packs.length + 1}`,
                Name: body.Name,
                Description: body.Description,
                VisibleItemCount: 0,
                items: []
            };
            mine.packs.push(pack);
            return packDto(pack);
        },
        'POST /ContentPacks/Order': ({ body }) => {
            const place = ({ Id }: Pack) => body.PackIds.indexOf(Id);
            mine.packs.sort((a, b) => place(a) - place(b));
            return reply(204);
        },
        'GET /ContentPacks/:pack': ofPack(packDto),
        'POST /ContentPacks/:pack': ofPack((pack, { body }) => {
            pack.Name = body.Name;
            pack.Description = body.Description;
            return packDto(pack);
        }),
        'DELETE /ContentPacks/:pack': ofPack((pack) => {
            mine.packs.splice(mine.packs.indexOf(pack), 1);
            return reply(204);
        }),
        'GET /ContentPacks/:pack/Items': ofPack(({ items }, { query }) => {
            const start = Number(query('startIndex') ?? 0);
            const end = start + Number(query('limit') ?? items.length);
            return list(items.slice(start, end), items.length, start);
        }),
        'GET /ContentPacks/:pack/Groups': ofPack(({ artists = [] }) =>
            list(artists)
        ),
        // Adding an item again is not an error.
        'POST /ContentPacks/:pack/Items/:item': ofPack(
            ({ Id }, { params: { item } }) => {
                mine.memberships[item] = [...new Set([...packsOf(item), Id])];
                return reply(204);
            }
        ),
        'DELETE /ContentPacks/:pack/Items/:item': ofPack(
            ({ Id }, { params: { item } }) => {
                mine.memberships[item] = packsOf(item).filter(
                    (pack) => pack !== Id
                );
                return reply(204);
            }
        ),
        'GET /Items/:item/ContentPacks': ({ params: { item } }) =>
            mine.packs
                .filter(({ Id }) => packsOf(item).includes(Id))
                .map(packDto)
    };
};
