/**
 * Values shared by the two sides of a pair, such as the id of a bookmark's start and end, for content that is inserted
 * more than once.
 *
 * @module
 */

/**
 * Creates a function that gives each copy of a pair a value of its own, which both of its sides share.
 *
 * The sides can be inserted apart, such as a bookmark's start in one patch and its end in another, so they are paired by
 * how many of each side came before: the first start goes with the first end, the second start with the second end.
 *
 * @param create - Makes the value of a new copy from the value that the content has
 * @returns A function that returns the new value for a side of a pair, such as its start, from the value it has
 */
export const pairCopies = <T>(create: (value: T) => T): ((side: string, value: T) => T) => {
    const pairs = new Map<T, { readonly copies: T[]; readonly counts: Map<string, number> }>();

    return (side, value) => {
        const { copies, counts } = pairs.get(value) ?? { copies: [], counts: new Map<string, number>() };
        const count = counts.get(side) ?? 0;
        if (count === copies.length) {
            // eslint-disable-next-line functional/immutable-data
            copies.push(create(value));
        }
        // eslint-disable-next-line functional/immutable-data
        counts.set(side, count + 1);
        // eslint-disable-next-line functional/immutable-data
        pairs.set(value, { copies, counts });
        return copies[count];
    };
};
