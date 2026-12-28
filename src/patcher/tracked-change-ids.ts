/**
 * The ids of tracked changes, and the names of tracked moves, for content inserted into an existing document.
 *
 * @module
 */
import type { XmlElement as Element } from "@util/xml";

import { type PairedCopies, pairCopies } from "./pair-copies";

/**
 * Renumbers the tracked changes in content that is about to be inserted into a document.
 *
 * @param replaced - What the content replaces in the document, if it does
 */
export type RenumberTrackedChanges = (elements: readonly Element[], replaced?: Element) => readonly Element[];

/**
 * The ids and names that tracked changes inserted into a document get.
 */
type TrackedChangeIds = {
    /** Returns the elements with their tracked changes renumbered, and their tracked moves renamed, where they need it */
    readonly renumber: RenumberTrackedChanges;
    /** Does the same for a copy of elements that are in the document, such as a repeated row, rather than new ones */
    readonly renumberCopy: RenumberTrackedChanges;
    /** An id that no tracked change has */
    readonly createId: () => number;
    /** Pairs the sides of ranges and moves that were inserted into a part apart, by the order they are in it */
    readonly pairInOrder: PairedCopies["pairInOrder"];
};

// The elements that are one tracked change each: those whose type extends CT_TrackChange, but for w:comment, which has ids of
// its own, and the starts of ranges, and w:tblGridChange
const TRACKED_CHANGES: ReadonlySet<string | undefined> = new Set([
    "w:ins",
    "w:del",
    "w:moveFrom",
    "w:moveTo",
    "w:rPrChange",
    "w:pPrChange",
    "w:sectPrChange",
    "w:tblPrChange",
    "w:tblPrExChange",
    "w:tblGridChange",
    "w:trPrChange",
    "w:tcPrChange",
    "w:cellIns",
    "w:cellDel",
    "w:cellMerge",
    "w:numberingChange",
]);
// The start and end of a range, which share an id: what was moved from one place, or to another, whose two starts share a
// name, and custom XML that was inserted, deleted or moved
const RANGE = /^w:(moveFrom|moveTo|customXmlIns|customXmlDel|customXmlMoveFrom|customXmlMoveTo)Range(Start|End)$/;

const isMoveStart = ({ name }: Element): boolean => name === "w:moveFromRangeStart" || name === "w:moveToRangeStart";

const trackedChangeIdOf = ({ name, attributes }: Element): number | undefined => {
    if (!TRACKED_CHANGES.has(name) && !RANGE.test(name ?? "")) {
        return undefined;
    }
    const id = Number(attributes?.["w:id"]);
    return Number.isInteger(id) ? id : undefined;
};

/**
 * Finds every tracked change with an id in an element, at any depth, the start and end of each range included.
 *
 * @param element - The element to search, such as a part's root
 */
export const findTrackedChanges = (element: Element): readonly Element[] => [
    ...(trackedChangeIdOf(element) === undefined ? [] : [element]),
    ...(element.elements ?? []).flatMap(findTrackedChanges),
];

/**
 * Chooses the ids of tracked changes that are inserted into a document, so that no two have the same one, however many
 * times the same content is inserted. An id is kept when nothing in the document has it. If not, it is replaced with the
 * one after the highest in use.
 *
 * The two sides of a tracked move are paired by the name they share. When two moves have the same name, Word pairs them
 * wrongly, and accepting one accepts only one of its sides, so each copy of a move gets a name of its own too.
 *
 * @param trackedChanges - The tracked changes already in the document
 */
export const trackedChangeIdsAvoiding = (trackedChanges: readonly Element[]): TrackedChangeIds => {
    const ids = new Set(trackedChanges.map((trackedChange) => trackedChangeIdOf(trackedChange)!));
    const names = new Set(trackedChanges.map(({ attributes }) => String(attributes?.["w:name"])));
    let highestId = [...ids].reduce((highest, id) => Math.max(highest, id), 0);
    let copies = 1;

    const useId = (id: number): number => {
        // eslint-disable-next-line functional/immutable-data
        ids.add(id);
        highestId = Math.max(highestId, id);
        return id;
    };
    const createId = (): number => useId(highestId + 1);
    const chooseId = (id: number): number => (ids.has(id) ? createId() : useId(id));

    const chooseName = (name: string): string => {
        let chosen = name;
        while (names.has(chosen)) {
            copies++;
            chosen = `${name}_${copies}`;
        }
        // eslint-disable-next-line functional/immutable-data
        names.add(chosen);
        return chosen;
    };

    const rangeIds = pairCopies(
        "w:id",
        (element) => {
            const id = trackedChangeIdOf(element);
            const range = id === undefined ? undefined : RANGE.exec(element.name!);
            return range ? { kind: range[1], side: range[2], value: String(id) } : undefined;
        },
        (id) => String(chooseId(Number(id))),
    );
    // The two places of a move are paired by the name of their starts
    const moveNames = pairCopies(
        "w:name",
        (element) => {
            const name = element.attributes?.["w:name"];
            return name !== undefined && isMoveStart(element) ? { kind: "move", side: element.name!, value: String(name) } : undefined;
        },
        chooseName,
    );

    const renumber = (elements: readonly Element[], options: Parameters<PairedCopies["attributesIn"]>[1]): readonly Element[] => {
        const rangeIdFor = rangeIds.attributesIn(elements, options);
        const moveNameFor = moveNames.attributesIn(elements, options);

        const attributesOf = (element: Element): Element["attributes"] => {
            const id = trackedChangeIdOf(element);
            return id !== undefined && TRACKED_CHANGES.has(element.name)
                ? { "w:id": String(chooseId(id)) }
                : { ...rangeIdFor(element), ...moveNameFor(element) };
        };
        const renumberElement = (element: Element): Element => ({
            ...element,
            ...(element.attributes === undefined ? {} : { attributes: { ...element.attributes, ...attributesOf(element) } }),
            ...(element.elements === undefined ? {} : { elements: element.elements.map(renumberElement) }),
        });
        return elements.map(renumberElement);
    };

    return {
        renumber: (elements, replaced) => renumber(elements, { replaced }),
        renumberCopy: (elements) => renumber(elements, { isFromPart: true }),
        createId,
        pairInOrder: (part) => {
            rangeIds.pairInOrder(part);
            moveNames.pairInOrder(part);
        },
    };
};
