/**
 * Values that the two sides of a pair share, such as the id of a bookmark's start and end, for content that is inserted
 * more than once.
 *
 * @module
 */
import type { XmlElement as Element } from "@util/xml";

/**
 * Which side of a pair an element is, such as the start of a bookmark. Only pairs of the same kind go together.
 */
type Side = { readonly kind: string; readonly side: string };

/**
 * The values that each copy of a pair gets.
 */
export type PairedCopies = {
    /** The attribute with its new value, for an element that is a side of a pair and is about to be inserted */
    readonly attributesFor: (element: Element) => Element["attributes"];
    /** Pairs the copies inserted into a part again, by the order they are in it, once they are all in */
    readonly pairInOrder: (part: Element) => void;
};

/**
 * Gives each copy of a pair a value of its own, which both of its sides share.
 *
 * The sides can be inserted apart, such as a bookmark's start in one patch and its end in another, so they are paired by
 * how many of each side came before: the first start goes with the first end, the second start with the second end. Content
 * isn't inserted in the order it has in the document, so which came before is only known once it is all in.
 *
 * @param attribute - The attribute that holds the value, such as `w:id`
 * @param sideOf - Which side of a pair an element with the attribute is, if it is one
 * @param create - Makes the value of a new copy, which no other has, from the value that the content has
 */
export const pairCopies = (
    attribute: string,
    sideOf: (element: Element) => Side | undefined,
    create: (value: string) => string,
): PairedCopies => {
    const pairs = new Map<string, { readonly copies: string[]; readonly counts: Map<string, number> }>();
    // The pair that each copy is of, by the copy's own kind and value. A copy of a copy, such as in a repeated row, is of
    // the same pair as the first
    const pairOfCopy = new Map<string, string>();
    let hasCopies = false;

    const keyOf = (kind: string, element: Element): string => `${kind} ${element.attributes![attribute]}`;

    const attributesFor = (element: Element): Element["attributes"] => {
        const found = sideOf(element);
        if (!found) {
            return {};
        }
        const { kind, side } = found;
        const key = keyOf(kind, element);
        const { copies, counts } = pairs.get(key) ?? { copies: [], counts: new Map<string, number>() };
        const count = counts.get(side) ?? 0;
        const pair = pairOfCopy.get(key) ?? key;
        if (count === copies.length) {
            const value = create(String(element.attributes![attribute]));
            // eslint-disable-next-line functional/immutable-data
            copies.push(value);
            // eslint-disable-next-line functional/immutable-data
            pairOfCopy.set(`${kind} ${value}`, pair);
        }
        hasCopies ||= count > 0;
        // eslint-disable-next-line functional/immutable-data
        counts.set(side, count + 1);
        // eslint-disable-next-line functional/immutable-data
        pairs.set(key, { copies, counts });
        return { [attribute]: copies[count] };
    };

    const pairInOrder = (part: Element): void => {
        // A pair that is only in the document once is already right
        if (!hasCopies) {
            return;
        }
        const sidesOfPairs = new Map<string, Map<string, Element[]>>();
        const visit = (element: Element): void => {
            const found = sideOf(element);
            const pair = found && pairOfCopy.get(keyOf(found.kind, element));
            if (pair !== undefined) {
                const sides = sidesOfPairs.get(pair) ?? new Map<string, Element[]>();
                const elements = sides.get(found!.side) ?? [];
                // eslint-disable-next-line functional/immutable-data
                elements.push(element);
                // eslint-disable-next-line functional/immutable-data
                sides.set(found!.side, elements);
                // eslint-disable-next-line functional/immutable-data
                sidesOfPairs.set(pair, sides);
            }
            element.elements?.forEach(visit);
        };
        visit(part);

        for (const sides of sidesOfPairs.values()) {
            const [first, second = []] = [...sides.values()];
            const values = first.map(({ attributes }) => attributes![attribute]);
            second.slice(0, values.length).forEach((element, index) => {
                // eslint-disable-next-line functional/immutable-data
                element.attributes = { ...element.attributes, [attribute]: values[index] };
            });
        }
    };

    return { attributesFor, pairInOrder };
};
