/**
 * Putting content between the blocks of a document's body, and taking blocks out of it, in a way that Word opens and
 * that loses nothing else, such as a bookmark that ends in a paragraph that is removed.
 *
 * @module
 */
import type { XmlElement } from "docx";

import {
    HOLDERS,
    type Located,
    type LocatedCell,
    type LocatedParagraph,
    type LocatedRow,
    type LocatedTable,
    childOf,
    childrenOf,
    valueOf,
} from "./blocks";
import { isPlainTextControl } from "./paragraph-text";

/**
 * What to change, by the elements of the blocks and rows to change it at.
 */
export type StructureChanges = {
    readonly before: ReadonlyMap<XmlElement, readonly XmlElement[]>;
    readonly after: ReadonlyMap<XmlElement, readonly XmlElement[]>;
    readonly removed: ReadonlySet<XmlElement>;
};

const BLOCKS: ReadonlySet<string | undefined> = new Set(["w:p", "w:tbl"]);

// The start or end of a range, such as a bookmark's or a comment's, whose two ends have the same id
const RANGE_END = /^(w:\w+)(Start|End)$/;

/** What identifies an end of a range: the kind of range, its id and which end it is */
const rangeKeyOf = ({ name, attributes }: XmlElement, isOther = false): string | undefined => {
    const [, kind, end] = RANGE_END.exec(String(name)) ?? [];
    return kind && `${kind} ${attributes?.["w:id"]} ${(end === "Start") === isOther ? "End" : "Start"}`;
};

// What the end of a comment's range and the comment's reference are held in until they are put in a paragraph
const COMMENT_END = "comment end";

const partsOfCommentEnd = (element: XmlElement): readonly XmlElement[] => (element.name === COMMENT_END ? childrenOf(element) : [element]);

/**
 * The ends of the ranges that are removed whole, by their keys: those that have both ends in what is removed, and no
 * paragraph left between them.
 */
const removedRangesIn = (body: XmlElement, removed: ReadonlySet<XmlElement>): ReadonlySet<string> => {
    const keys = new Set<string>();
    // How many paragraphs are left before each end of a range that is in what is removed
    const leftBefore = new Map<string, number>();
    let left = 0;
    const visit = (element: XmlElement, isRemoved: boolean): void => {
        if (element.name === "w:p" && !isRemoved) {
            left++;
            return;
        }
        const key = isRemoved ? rangeKeyOf(element) : undefined;
        if (key) {
            const other = rangeKeyOf(element, true)!;
            if (leftBefore.get(other) === left) {
                // eslint-disable-next-line functional/immutable-data
                keys.add(key).add(other);
            }
            // eslint-disable-next-line functional/immutable-data
            leftBefore.set(key, left);
        }
        childrenOf(element).forEach((child) => visit(child, isRemoved || removed.has(child)));
    };
    visit(body, false);
    return keys;
};

const flatten = (element: XmlElement): readonly XmlElement[] => [element, ...childrenOf(element).flatMap(flatten)];

/** The section a paragraph ends, which has its properties in the paragraph's (`w:sectPr`) */
const sectionPropertiesOf = (element: XmlElement): XmlElement | undefined => childOf(childOf(element, "w:pPr"), "w:sectPr");

/** Whether a paragraph has nothing but the end of a section, so there is nothing to remove from it */
export const isOnlySectionBreak = (paragraph: XmlElement): boolean =>
    sectionPropertiesOf(paragraph) !== undefined &&
    childrenOf(paragraph).every(({ name }) => name === "w:pPr" || RANGE_END.test(String(name)));

/** The paragraphs a field starts in, has its result from, and ends in. One without a result has the first for both */
type FieldParagraphs = { readonly begin: LocatedParagraph; readonly separator: LocatedParagraph; readonly end: LocatedParagraph };

/**
 * The first field that would be left in part by removing blocks. A field, such as a table of contents, can go on over many
 * paragraphs. Word can't read one without its end, and takes its result for instructions without what separates the two.
 * The paragraphs between those only have some of its result, such as an entry of the table, so they can be removed.
 */
export const findFieldLeftInPart = (
    paragraphs: readonly LocatedParagraph[],
    isRemoved: (paragraph: LocatedParagraph) => boolean,
): FieldParagraphs | undefined => {
    const open: Omit<FieldParagraphs, "end">[] = [];
    for (const paragraph of paragraphs) {
        for (const { name, attributes } of flatten(paragraph.element)) {
            const type = name === "w:fldChar" ? attributes?.["w:fldCharType"] : undefined;
            if (type === "begin") {
                // eslint-disable-next-line functional/immutable-data
                open.push({ begin: paragraph, separator: paragraph });
            } else if (type !== undefined) {
                // eslint-disable-next-line functional/immutable-data
                const field = open.pop();
                if (field && type === "separate") {
                    // eslint-disable-next-line functional/immutable-data
                    open.push({ ...field, separator: paragraph });
                } else if (field && [field.separator, paragraph].some((other) => isRemoved(other) !== isRemoved(field.begin))) {
                    return { ...field, end: paragraph };
                }
            }
        }
    }
    return undefined;
};

/** How many columns of the table's grid a cell is across */
const columnSpanOf = (cell: { readonly element: XmlElement }): number =>
    Number(valueOf(childOf(cell.element, "w:tcPr"), "w:gridSpan") ?? 1);

type RowOf<T> = { readonly element: XmlElement; readonly cells: readonly T[] };

/** The cells of a row, by the column of the table's grid each starts in */
const cellsByColumn = <T extends { readonly element: XmlElement }>({ element: row, cells }: RowOf<T>): ReadonlyMap<number, T> => {
    let column = Number(valueOf(childOf(row, "w:trPr"), "w:gridBefore") ?? 0);
    return new Map(
        cells.map((cell) => {
            const start = column;
            column += columnSpanOf(cell);
            return [start, cell];
        }),
    );
};

/** How a cell is merged down: the first of the cells merged ("restart"), one below it ("continue"), or not at all */
const mergeOf = (cell: { readonly element: XmlElement } | undefined): string | undefined => {
    const merge = childOf(childOf(cell?.element, "w:tcPr"), "w:vMerge");
    return merge && (merge.attributes?.["w:val"] === "restart" ? "restart" : "continue");
};

/**
 * Starts each merged cell whose first row is removed in the first of its rows that isn't, as a cell that goes on from no
 * other is merged with whatever is above it.
 */
const restartMerges = ({ rows }: LocatedTable, removed: ReadonlySet<XmlElement>): void => {
    // Goes down the rows with the columns that have a merged cell whose first row, and every row since, has been removed
    rows.reduce<ReadonlySet<number>>((columns, row) => {
        const continued = [...cellsByColumn(row)].filter(([column, cell]) => columns.has(column) && mergeOf(cell) === "continue");
        if (removed.has(row.element)) {
            const started = [...cellsByColumn(row)].filter(([, cell]) => mergeOf(cell) === "restart");
            return new Set([...continued, ...started].map(([column]) => column));
        }
        continued.forEach(([, cell]) => {
            // eslint-disable-next-line functional/immutable-data
            childOf(childOf(cell.element, "w:tcPr"), "w:vMerge")!.attributes = { "w:val": "restart" };
        });
        return new Set();
    }, new Set());
};

/**
 * The first cell that is merged down past a place between two rows, and that rows inserted there would cut in two, as they
 * have no cell that goes on from it across the same columns. Rows that are removed have nothing to cut.
 *
 * @param index - How many of the rows are above the place
 * @param inserted - The rows (`w:tr`) to insert, as docx writes them
 */
export const findCellCutBy = (
    rows: readonly LocatedRow[],
    index: number,
    inserted: readonly XmlElement[],
    isRemoved: (row: LocatedRow) => boolean,
): { readonly at: string; readonly columnSpan: number } | undefined => {
    const insertedCells = inserted.map((element) =>
        cellsByColumn({
            element,
            cells: childrenOf(element)
                .filter(({ name }) => name === "w:tc")
                .map((cell) => ({ element: cell })),
        }),
    );
    const cellAt = (row: LocatedRow, column: number): LocatedCell | undefined => cellsByColumn(row).get(column);
    /** The first cell of a merge that is left, from the row above the place up. A merge can go on over thousands of rows */
    const firstLeft = (column: number): LocatedCell | undefined => {
        let first: LocatedCell | undefined;
        for (let at = index - 1, merge: string | undefined = "continue"; at >= 0 && merge === "continue"; at--) {
            const cell = cellAt(rows[at], column);
            merge = mergeOf(cell);
            first = merge && !isRemoved(rows[at]) ? cell : first;
        }
        return first;
    };
    /** Whether a merge goes on in a row that is left, from the row below the place down */
    const isLeftBelow = (column: number): boolean => {
        let at = index;
        while (at < rows.length && isRemoved(rows[at]) && mergeOf(cellAt(rows[at], column)) === "continue") {
            at++;
        }
        return at < rows.length && mergeOf(cellAt(rows[at], column)) === "continue";
    };

    const cuts = (index > 0 ? [...cellsByColumn(rows[index - 1])] : []).flatMap(([column, above]) => {
        const columnSpan = columnSpanOf(above);
        const goesOn = (cell: { readonly element: XmlElement } | undefined): boolean =>
            cell !== undefined && mergeOf(cell) === "continue" && columnSpanOf(cell) === columnSpan;
        const first = isLeftBelow(column) && !insertedCells.every((cells) => goesOn(cells.get(column))) ? firstLeft(column) : undefined;
        return first ? [{ at: first.at, columnSpan }] : [];
    });
    return cuts[0];
};

/** Whether something in what holds blocks is one, or holds some, rather than its properties or an end of a range */
const isContent = ({ name }: XmlElement): boolean => BLOCKS.has(name) || HOLDERS.has(name);

/** Whether the last block in a cell is a paragraph, which can be in a content control */
const endsWithParagraph = (holder: XmlElement): boolean => {
    const content = childrenOf(holder).filter(isContent);
    const last = content[content.length - 1] as XmlElement | undefined;
    return last !== undefined && (last.name === "w:p" || (last.name !== "w:tbl" && endsWithParagraph(last)));
};

/**
 * The last paragraph in some content that a comment can end in, or the start of the comment if that comes after it. The
 * paragraph can be in a table or a content control, but not in a plain text control, as Word can't open one with the end
 * of a comment in it.
 */
const lastPlaceIn = (elements: readonly XmlElement[], commentStart: string): XmlElement | undefined => {
    for (const element of [...elements].reverse()) {
        const isPlace = element.name === "w:p" || rangeKeyOf(element) === commentStart;
        const isOpen = HOLDERS.has(element.name) && !isPlainTextControl(element);
        const place = isPlace ? element : isOpen ? lastPlaceIn(childrenOf(element), commentStart) : undefined;
        if (place) {
            return place;
        }
    }
    return undefined;
};

/**
 * Makes changes to the structure of a document's body, in place.
 *
 * - An end of a range that isn't removed whole, such as a bookmark's, stays where it was. The end of a comment goes at
 *   the end of the paragraph before, which can be a table's last
 * - A paragraph that ends a section is emptied rather than removed, so the pages before it keep their size and margins
 * - A table without rows, and a content control without content, are removed
 * - A cell always ends with a paragraph, as Word can't open one that doesn't
 */
export const changeStructure = (body: XmlElement, located: readonly Located[], { before, after, removed }: StructureChanges): void => {
    const removedRanges = removedRangesIn(body, removed);
    located.forEach((block) => {
        if (block.type === "table") {
            restartMerges(block, removed);
        }
    });

    /**
     * What stays of an element that is removed: the ends of ranges that aren't removed whole. A comment's reference comes
     * after the end of its range, and the two are kept together until there is a paragraph to put them in.
     */
    const leftOf = (element: XmlElement): readonly XmlElement[] => {
        const elements = flatten(element);
        /** A run with the reference to a comment, without anything else its run has, such as text */
        const referenceTo = (id: string | number | undefined): XmlElement | undefined => {
            const isReference = ({ name, attributes }: XmlElement): boolean => name === "w:commentReference" && attributes?.["w:id"] === id;
            const run = elements.find((child) => child.name === "w:r" && childrenOf(child).some(isReference));
            return run && { ...run, elements: childrenOf(run).filter((child) => child.name === "w:rPr" || isReference(child)) };
        };
        const left = elements
            .filter((child) => {
                const key = rangeKeyOf(child);
                return key !== undefined && !removedRanges.has(key);
            })
            .map((end) => {
                const reference = end.name === "w:commentRangeEnd" ? referenceTo(end.attributes?.["w:id"]) : undefined;
                return reference ? { name: COMMENT_END, elements: [end, reference] } : end;
            });
        const sectionProperties = sectionPropertiesOf(element);
        const properties = { type: "element", name: "w:pPr", elements: [sectionProperties!] };
        return sectionProperties ? [{ type: "element", name: "w:p", elements: [properties, ...left.flatMap(partsOfCommentEnd)] }] : left;
    };

    /**
     * Puts the ends of comments in the paragraphs before them, as a comment's reference can only be in a paragraph. One
     * with no paragraph before it in what holds it, such as a cell, stays as it is, to go in one before that. If the
     * comment starts after that paragraph, nothing it was on is left. Only the end of its range is kept, as without its
     * reference Word leaves out the comment.
     */
    const withCommentEnds = (elements: readonly XmlElement[]): readonly XmlElement[] =>
        elements.flatMap((element, index) => {
            const [end] = partsOfCommentEnd(element);
            const place = end === element ? undefined : lastPlaceIn(elements.slice(0, index), rangeKeyOf(end, true)!);
            if (!place) {
                return [element];
            }
            if (place.name !== "w:p") {
                return [end];
            }
            // eslint-disable-next-line functional/immutable-data
            place.elements = [...childrenOf(place), ...childrenOf(element)];
            return [];
        });

    const change = (element: XmlElement): readonly XmlElement[] => [
        ...(before.get(element) ?? []),
        ...(removed.has(element) ? leftOf(element) : HOLDERS.has(element.name) ? changeHolder(element) : [element]),
        ...(after.get(element) ?? []),
    ];

    // What holds something that has changed, however far down
    const changedHolders = new Set<XmlElement>();

    const changeHolder = (holder: XmlElement): readonly XmlElement[] => {
        const original = childrenOf(holder);
        const changed = original.flatMap(change);
        const isSame = (element: XmlElement, index: number): boolean => element === original[index] && !changedHolders.has(element);
        if (changed.length === original.length && changed.every(isSame)) {
            return [holder];
        }
        // eslint-disable-next-line functional/immutable-data
        changedHolders.add(holder);

        const elements = withCommentEnds(changed);
        const commentEnds = elements.filter(({ name }) => name === COMMENT_END);
        // eslint-disable-next-line functional/immutable-data
        holder.elements = elements.filter(({ name }) => name !== COMMENT_END);

        if (holder.name === "w:tc") {
            if (!endsWithParagraph(holder)) {
                // Formatted as the cell's last paragraph was, as when a cell is cleared in Word
                const last = [...original].reverse().find(({ name }) => name === "w:p");
                const properties = childOf(last, "w:pPr");
                // eslint-disable-next-line functional/immutable-data
                holder.elements.push({ type: "element", name: "w:p", elements: properties ? [properties] : [] });
            }
            return [...commentEnds, holder];
        }
        const left = holder.elements.some(isContent) ? [holder] : holder.elements.filter(({ name }) => RANGE_END.test(String(name)));
        return [...commentEnds, ...left];
    };

    // Nor is anything left of what a comment with no paragraph before its end was on
    // eslint-disable-next-line functional/immutable-data
    body.elements = withCommentEnds(childrenOf(body).flatMap(change)).map((element) => partsOfCommentEnd(element)[0]);
};
