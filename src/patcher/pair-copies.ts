/**
 * Values that the two sides of a pair share, such as the id of a bookmark's start and end, for content that is inserted
 * more than once.
 *
 * @module
 */
import type { XmlElement as Element } from "@util/xml";

/**
 * Which side of which pair an element is, such as the start of the bookmark with id 1.
 */
type Side = {
    /** Only sides of the same kind are a pair, as those of two kinds can have the same value */
    readonly kind: string;
    readonly side: string;
    readonly value: string;
};

/**
 * The values that the copies of pairs get.
 */
export type PairedCopies = {
    /**
     * Reads content that is about to be inserted, and returns a function that gives the attribute, with its new value, for
     * each element in it that is a side of a pair, in order.
     */
    readonly attributesIn: (content: readonly Element[]) => (element: Element) => Element["attributes"];
    /** Pairs the sides that were inserted into a part apart, by the order they are in it, once they are all in */
    readonly pairInOrder: (part: Element) => void;
};

/** Gives the first of each side of a pair the same new value, then the second of each side another, and so on */
const pairInTurn = (create: (value: string) => string): ((side: Side) => string) => {
    const pairs = new Map<string, { readonly copies: string[]; readonly counts: Map<string, number> }>();

    return (found) => {
        const { copies, counts } = pairs.get(keyOf(found)) ?? { copies: [], counts: new Map<string, number>() };
        const count = counts.get(found.side) ?? 0;
        if (count === copies.length) {
            // eslint-disable-next-line functional/immutable-data
            copies.push(create(found.value));
        }
        // eslint-disable-next-line functional/immutable-data
        counts.set(found.side, count + 1);
        // eslint-disable-next-line functional/immutable-data
        pairs.set(keyOf(found), { copies, counts });
        return copies[count];
    };
};

const keyOf = ({ kind, value }: Pick<Side, "kind" | "value">): string => `${kind} ${value}`;

/**
 * Finds the sides of pairs in elements, at any depth.
 *
 * @returns For each pair, the elements that are its one side and those that are its other, both in order
 */
const findPairs = (
    elements: readonly Element[],
    pairOf: (element: Element) => { readonly pair: string; readonly side: string } | undefined,
): readonly (readonly [readonly Element[], readonly Element[]])[] => {
    const pairs = new Map<string, Map<string, Element[]>>();
    const visit = (element: Element): void => {
        const found = pairOf(element);
        if (found) {
            const sides = pairs.get(found.pair) ?? new Map<string, Element[]>();
            const side = sides.get(found.side) ?? [];
            // eslint-disable-next-line functional/immutable-data
            side.push(element);
            // eslint-disable-next-line functional/immutable-data
            sides.set(found.side, side);
            // eslint-disable-next-line functional/immutable-data
            pairs.set(found.pair, sides);
        }
        element.elements?.forEach(visit);
    };
    elements.forEach(visit);
    return [...pairs.values()].map((sides) => {
        const [first, second = []] = [...sides.values()];
        return [first, second];
    });
};

/**
 * Gives each copy of a pair a value of its own, which both of its sides share.
 *
 * Sides in the same content are a pair. The sides can also be inserted apart, such as a bookmark's start in one patch and
 * its end in another. Those are paired by how many of each side came before in the document: the first start goes with the
 * first end, the second start with the second end. Content isn't inserted in the order it has in the document, so that is
 * only known once it is all in.
 *
 * @param attribute - The attribute that holds the value, such as `w:id`
 * @param sideOf - Which side of a pair an element is, if it is one
 * @param create - Makes the value of a new copy, which no other has, from the value that the content has
 */
export const pairCopies = (
    attribute: string,
    sideOf: (element: Element) => Side | undefined,
    create: (value: string) => string,
): PairedCopies => {
    const chooseApart = pairInTurn(create);
    // The pair that the content had, of each new value given to a side without its other side
    const pairsApart = new Map<string, string>();

    const attributesIn = (content: readonly Element[]): ((element: Element) => Element["attributes"]) => {
        const chooseTogether = pairInTurn(create);
        const pairs = findPairs(content, (element) => {
            const found = sideOf(element);
            return found && { pair: keyOf(found), side: found.side };
        });
        const apart = new Set(pairs.flatMap(([first, second]) => [...first.slice(second.length), ...second.slice(first.length)]));

        return (element) => {
            const found = sideOf(element);
            if (!found) {
                return {};
            }
            if (!apart.has(element)) {
                return { [attribute]: chooseTogether(found) };
            }
            const value = chooseApart(found);
            // eslint-disable-next-line functional/immutable-data
            pairsApart.set(keyOf({ kind: found.kind, value }), keyOf(found));
            return { [attribute]: value };
        };
    };

    const pairInOrder = (part: Element): void => {
        if (pairsApart.size === 0) {
            return;
        }
        const pairs = findPairs([part], (element) => {
            const found = sideOf(element);
            const pair = found && pairsApart.get(keyOf(found));
            return pair === undefined ? undefined : { pair, side: found!.side };
        });
        for (const [first, second] of pairs) {
            const values = first.map(({ attributes }) => attributes![attribute]);
            second.slice(0, values.length).forEach((element, index) => {
                // eslint-disable-next-line functional/immutable-data
                element.attributes = { ...element.attributes, [attribute]: values[index] };
            });
        }
    };

    return { attributesIn, pairInOrder };
};
