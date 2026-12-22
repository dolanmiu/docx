/**
 * The paragraphs and tables of a document's body, and the rows and cells of its tables, by their addresses.
 *
 * @module
 */
import type { XmlElement } from "docx";

/** Where something in the document is, and what holds it */
type Location = {
    /**
     * Its address, such as "p3" for the body's third paragraph, "t1.r2" for the second row of its first table, and
     * "t1.r2.c1.p1" for the first paragraph in that row's first cell
     */
    readonly at: string;
    readonly element: XmlElement;
    /** The content controls (`w:sdt`) it is in, the outermost first */
    readonly controls: readonly XmlElement[];
};

export type LocatedParagraph = Location & { readonly type: "paragraph" };

export type LocatedTable = Location & { readonly type: "table"; readonly rows: readonly LocatedRow[] };

export type LocatedRow = Location & { readonly type: "row"; readonly cells: readonly LocatedCell[] };

export type LocatedCell = Location & { readonly type: "cell"; readonly blocks: readonly LocatedBlock[] };

export type LocatedBlock = LocatedParagraph | LocatedTable;

export type Located = LocatedBlock | LocatedRow | LocatedCell;

/**
 * What holds paragraphs, tables, rows and cells without being one: a content control, whose content is in its
 * `w:sdtContent`, and custom XML. What is in them is numbered as if they weren't there, as Word shows it.
 */
export const WRAPPERS: ReadonlySet<string | undefined> = new Set(["w:sdt", "w:sdtContent", "w:customXml"]);

/** The elements that hold paragraphs, tables, rows and cells */
export const HOLDERS: ReadonlySet<string | undefined> = new Set([...WRAPPERS, "w:tbl", "w:tr", "w:tc"]);

/** What is in an element, which has nothing if it is empty, or not there */
export const childrenOf = (element: XmlElement | undefined): readonly XmlElement[] => element?.elements ?? [];

export const childOf = (element: XmlElement | undefined, name: string): XmlElement | undefined =>
    childrenOf(element).find((child) => child.name === name);

/** The value (`w:val`) of a child element, such as a paragraph's style, as text */
export const valueOf = (element: XmlElement | undefined, name: string): string | undefined => {
    const value = childOf(element, name)?.attributes?.["w:val"];
    return value === undefined ? undefined : String(value);
};

/** The child elements with a name, such as a table's rows, through any wrappers, with the content controls each is in */
const childrenIn = (
    holder: XmlElement,
    names: readonly string[],
    controls: readonly XmlElement[],
): readonly { readonly element: XmlElement; readonly controls: readonly XmlElement[] }[] =>
    childrenOf(holder).flatMap((element) => {
        if (names.includes(String(element.name))) {
            return [{ element, controls }];
        }
        return WRAPPERS.has(element.name) ? childrenIn(element, names, element.name === "w:sdt" ? [...controls, element] : controls) : [];
    });

const cellAt = (at: string, element: XmlElement, controls: readonly XmlElement[]): LocatedCell => ({
    type: "cell",
    at,
    element,
    controls,
    blocks: blocksIn(element, `${at}.`, controls),
});

const rowAt = (at: string, element: XmlElement, controls: readonly XmlElement[]): LocatedRow => ({
    type: "row",
    at,
    element,
    controls,
    cells: childrenIn(element, ["w:tc"], controls).map((cell, index) => cellAt(`${at}.c${index + 1}`, cell.element, cell.controls)),
});

const tableAt = (at: string, element: XmlElement, controls: readonly XmlElement[]): LocatedTable => ({
    type: "table",
    at,
    element,
    controls,
    rows: childrenIn(element, ["w:tr"], controls).map((row, index) => rowAt(`${at}.r${index + 1}`, row.element, row.controls)),
});

/**
 * The paragraphs and tables in the body or a cell, in order.
 *
 * @param holder - The body or the cell
 * @param prefix - What their addresses start with, such as "t1.r2.c1." in a cell
 * @param controls - The content controls the holder is in
 */
export const blocksIn = (holder: XmlElement, prefix = "", controls: readonly XmlElement[] = []): readonly LocatedBlock[] => {
    let paragraphs = 0;
    let tables = 0;
    return childrenIn(holder, ["w:p", "w:tbl"], controls).map((block) =>
        block.element.name === "w:p"
            ? { type: "paragraph", at: `${prefix}p${++paragraphs}`, ...block }
            : tableAt(`${prefix}t${++tables}`, block.element, block.controls),
    );
};

/** Something in the document, and everything with an address in it, in order */
export const withDescendants = (located: Located): readonly Located[] => [located, ...partsOf(located).flatMap(withDescendants)];

const partsOf = (located: Located): readonly Located[] => {
    switch (located.type) {
        case "table":
            return located.rows;
        case "row":
            return located.cells;
        case "cell":
            return located.blocks;
        default:
            return [];
    }
};
