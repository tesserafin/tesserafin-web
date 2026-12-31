import type {
    AdoptionMappingDto,
    AdoptionSessionDto,
    AdoptionUserMappingDto
} from 'lib/tesserafin-sdk';

/**
 * The mapping the form starts from: the one the administrator last planned with, else the
 * server's suggestion. The wizard never invents one; the server checks whatever is sent.
 */
export const startingMapping = (
    session: AdoptionSessionDto
): AdoptionMappingDto => {
    const from = session.Mapping ?? session.SuggestedMapping;
    return {
        Users: (from?.Users ?? []).map((u) => ({ ...u })),
        Paths: (from?.Paths ?? []).map((p) => ({ ...p }))
    };
};

export const replaceUser = (
    mapping: AdoptionMappingDto,
    entry: AdoptionUserMappingDto
): AdoptionMappingDto => ({
    ...mapping,
    Users: (mapping.Users ?? []).map((u) =>
        u.SourceUserId === entry.SourceUserId ? entry : u
    )
});
