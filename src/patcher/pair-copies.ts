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

/** The elements that are the one side of a pair and those that are its other, both in order */
type Sides = readonly [readonly Element[], readonly Element[]];

/**
 * The values that the copies of pairs get.
 */
export type PairedCopies = {
    /**
     * Reads content that is about to be inserted, and returns a function that gives the attribute, with its new value, for
     * each element in it that is a side of a pair, in order.
     *
     * @param isFromPart - Whether the content is a copy of some that is in the part, such as a repeated row, rather than new.
     * Its values are then those of the part, which can be the ones that sides inserted apart were given
     */
    readonly attributesIn: (content: readonly Element[], isFromPart?: boolean) => (element: Element) => Element["attributes"];
    /** Pairs the sides that were inserted into a part apart, by the order they are in it, once they are all in */
    readonly pairInOrder: (part: Element) => void;
};

/** Gives the first of each side of a pair the same new value, then the second of each side another, and so on */
const pairInTurn = (create: (value: string) => string): ((pair: string, side: Side) => string) => {
    const pairs = new Map<string, { readonly copies: string[]; readonly counts: Map<string, number> }>();

    return (pair, { side, value }) => {
        const { copies, counts } = pairs.get(pair) ?? { copies: [], counts: new Map<string, number>() };
        const count = counts.get(side) ?? 0;
        if (count === copies.length) {
            // eslint-disable-next-line functional/immutable-data
            copies.push(create(value));
        }
        // eslint-disable-next-line functional/immutable-data
        counts.set(side, count + 1);
        // eslint-disable-next-line functional/immutable-data
        pairs.set(pair, { copies, counts });
        return copies[count];
    };
};

const keyOf = ({ kind, value }: Pick<Side, "kind" | "value">): string => `${kind} ${value}`;

/**
 * Finds the sides of pairs in elements, at any depth.
 */
const findPairs = (
    elements: readonly Element[],
    pairOf: (element: Element) => { readonly pair: string; readonly side: string } | undefined,
): readonly Sides[] => {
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

/** The elements that have none to go with, when the first of one side goes with the first of the other, and so on */
const withoutOther = ([first, second]: Sides): readonly Element[] => [...first.slice(second.length), ...second.slice(first.length)];

/**
 * Gives each copy of a pair a value of its own, which both of its sides share.
 *
 * Sides in the same content are a pair, for good. The sides can also be inserted apart, such as a bookmark's start in one
 * patch and its end in another. Those are paired by how many of each side came before in the document: the first start goes
 * with the first end, the second start with the second end. Content isn't inserted in the order it has in the document, so
 * that is only known once it is all in.
 *
 * A side that is left over then goes with one of the document's own that had the same value, if that is without its other
 * side, such as when a patch replaced the paragraph it was in. One that another patch inserted isn't the document's own.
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
    // The pair of each new value that was given to a side without its other side. It says whether the pair was in new content
    // or in the part, as the two can have the same value
    const pairsApart = new Map<string, string>();
    // The value that the document itself had, for each new value given to a copy of it, or none for one given to new content
    const ownValues = new Map<string, string | undefined>();
    const ownValueOf = (key: string): string | undefined => (ownValues.has(key) ? ownValues.get(key) : key);

    const attributesIn = (content: readonly Element[], isFromPart = false): ((element: Element) => Element["attributes"]) => {
        const chooseTogether = pairInTurn(create);
        // New content can have the same value as one that was given to a side in the part, but isn't of that side's pair
        const pairApartOf = (found: Side): string | undefined => (isFromPart ? pairsApart.get(keyOf(found)) : undefined);
        const pairs = findPairs(content, (element) => {
            const found = sideOf(element);
            // Which side goes with which isn't known yet for those inserted apart, so a copy of them is apart too
            return found && !pairApartOf(found) ? { pair: keyOf(found), side: found.side } : undefined;
        });
        const apart = new Set(pairs.flatMap(withoutOther));

        return (element) => {
            const found = sideOf(element);
            if (!found) {
                return {};
            }
            const pairApart = pairApartOf(found) ?? (apart.has(element) ? `${isFromPart ? "part" : "new"} ${keyOf(found)}` : undefined);
            const value = pairApart === undefined ? chooseTogether(keyOf(found), found) : chooseApart(pairApart, found);
            const key = keyOf({ kind: found.kind, value });
            // eslint-disable-next-line functional/immutable-data
            ownValues.set(key, isFromPart ? ownValueOf(keyOf(found)) : undefined);
            if (pairApart !== undefined) {
                // eslint-disable-next-line functional/immutable-data
                pairsApart.set(key, pairApart);
            }
            return { [attribute]: value };
        };
    };

    const pairInOrder = (part: Element): void => {
        if (pairsApart.size === 0) {
            return;
        }
        const pairsBy = (pairOf: (key: string, element: Element) => string | undefined): readonly Sides[] =>
            findPairs([part], (element) => {
                const found = sideOf(element);
                const pair = found && pairOf(keyOf(found), element);
                return pair === undefined ? undefined : { pair, side: found!.side };
            });
        const shareValues = ([from, to]: Sides): void =>
            to.slice(0, from.length).forEach((element, index) => {
                // eslint-disable-next-line functional/immutable-data
                element.attributes = { ...element.attributes, [attribute]: from[index].attributes![attribute] };
            });

        // Those of one side all have different values, so when it has more than the other, the ones left over keep theirs
        pairsBy((key) => pairsApart.get(key)).forEach(([first, second]) =>
            shareValues(first.length < second.length ? [second, first] : [first, second]),
        );

        // What is left over in new content can be the other side of one that the document has, such as when a patch replaced
        // the paragraph it was in
        const alone = new Set(pairsBy((key) => key).flatMap(withoutOther));
        const isOwn = (element: Element): boolean => ownValueOf(keyOf(sideOf(element)!)) !== undefined;
        pairsBy((key, element) => {
            const own = ownValueOf(key);
            return alone.has(element) ? (own === undefined ? pairsApart.get(key) : `new ${own}`) : undefined;
        }).forEach(([first, second]) => {
            shareValues([first.filter(isOwn), second.filter((element) => !isOwn(element))]);
            shareValues([second.filter(isOwn), first.filter((element) => !isOwn(element))]);
        });
    };

    return { attributesIn, pairInOrder };
};
