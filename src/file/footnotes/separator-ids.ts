/** The first id from `id` down that no note has */
const freeIdFrom = (id: number, taken: ReadonlySet<number>): number => {
    let free = id;
    while (taken.has(free)) {
        free--;
    }
    return free;
};

/**
 * The ids of the separator and the continuation separator that a document's footnotes or endnotes start with: -1 and 0,
 * or the next ones below that no note has, where the document has a note with that id.
 *
 * @param noteIds - The ids of the document's notes
 */
export const separatorIdsBeside = (noteIds: readonly number[]): readonly [number, number] => {
    const taken = new Set(noteIds);
    const separatorId = freeIdFrom(-1, taken);

    return [separatorId, taken.has(0) ? freeIdFrom(separatorId - 1, taken) : 0];
};
