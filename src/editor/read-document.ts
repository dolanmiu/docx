/**
 * Reads what is in an existing document's body: its paragraphs and tables, each with the address to edit it at.
 *
 * @module
 */
import { type InputDataType, type XmlElement, openDocumentPackage } from "docx";

import { type LocatedBlock, type LocatedCell, blocksIn, childOf, valueOf } from "./blocks";
import { paragraphFormatReader } from "./paragraph-formats";
import { textOfParagraph } from "./paragraph-text";

/**
 * A paragraph, as {@link readDocument} reads it.
 *
 * @publicApi
 */
export type ParagraphBlock = {
    readonly type: "paragraph";
    /**
     * The paragraph's address, to edit it at with `editDocument`, such as "p3" for the body's third paragraph, and
     * "t1.r2.c1.p1" for the first paragraph of the first cell of its first table's second row
     */
    readonly at: string;
    /**
     * Its text, with a tab as "\t" and a line break as "\n". Its list number isn't in it, as Word works that out, and nor
     * is text that a tracked change deletes
     */
    readonly text: string;
    /** The id of its style, such as "Heading1", as a `Paragraph`'s `style` gives it. A paragraph in the default style has none */
    readonly style?: string;
    /** Which level of heading it is, from 1, if it is one. A style's id can be in the language of the Word that saved it, so it does not say */
    readonly headingLevel?: number;
    /** The list it is in, if it is in one, and how deep, from 0, as a `Paragraph`'s `numbering` and `bullet` give it */
    readonly list?: { readonly level: number };
};

/**
 * A cell of a table, as {@link readDocument} reads it.
 *
 * @publicApi
 */
export type CellBlock = {
    /** The cell's address, such as "t1.r2.c1", which counts the cells the row has, however many columns each is across */
    readonly at: string;
    /** How many columns it is across, if it is more than one, as a `TableCell`'s `columnSpan` gives it */
    readonly columnSpan?: number;
    /**
     * For a cell merged down several rows, whether it is the first of them ("restart"), which has the text, or one below
     * it ("continue"), as a `TableCell`'s `verticalMerge` gives it
     */
    readonly verticalMerge?: "restart" | "continue";
    readonly blocks: readonly DocumentBlock[];
};

/**
 * A row of a table, as {@link readDocument} reads it.
 *
 * @publicApi
 */
export type RowBlock = {
    /** The row's address, such as "t1.r2" for the second row of the body's first table */
    readonly at: string;
    readonly cells: readonly CellBlock[];
};

/**
 * A table, as {@link readDocument} reads it.
 *
 * @publicApi
 */
export type TableBlock = {
    readonly type: "table";
    /** The table's address, such as "t1" for the body's first table. Tables and paragraphs are counted separately */
    readonly at: string;
    /** The id of its style, as a `Table`'s `style` gives it */
    readonly style?: string;
    readonly rows: readonly RowBlock[];
};

/**
 * A paragraph or a table, as {@link readDocument} reads it.
 *
 * @publicApi
 */
export type DocumentBlock = ParagraphBlock | TableBlock;

/**
 * What {@link readDocument} reads of a document.
 *
 * @publicApi
 */
export type DocumentContent = {
    /** The paragraphs and tables of the document's body, in order */
    readonly blocks: readonly DocumentBlock[];
};

const readCell = ({ at, element, blocks }: LocatedCell, readBlock: (block: LocatedBlock) => DocumentBlock): CellBlock => {
    const properties = childOf(element, "w:tcPr");
    const columnSpan = Number(valueOf(properties, "w:gridSpan") ?? 1);
    const verticalMerge = childOf(properties, "w:vMerge");
    return {
        at,
        ...(columnSpan > 1 ? { columnSpan } : {}),
        ...(verticalMerge ? { verticalMerge: verticalMerge.attributes?.["w:val"] === "restart" ? "restart" : "continue" } : {}),
        blocks: blocks.map(readBlock),
    };
};

/** Reads the blocks of a document's body */
export const readBlocks = (body: XmlElement, styles: XmlElement | undefined): readonly DocumentBlock[] => {
    const readFormat = paragraphFormatReader(styles);
    const readBlock = (block: LocatedBlock): DocumentBlock => {
        if (block.type === "paragraph") {
            return { type: block.type, at: block.at, ...readFormat(block.element), text: textOfParagraph(block.element) };
        }
        const style = valueOf(childOf(block.element, "w:tblPr"), "w:tblStyle");
        return {
            type: block.type,
            at: block.at,
            ...(style === undefined ? {} : { style }),
            rows: block.rows.map(({ at, cells }) => ({ at, cells: cells.map((cell) => readCell(cell, readBlock)) })),
        };
    };
    return blocksIn(body).map(readBlock);
};

/**
 * Reads the paragraphs and tables of an existing document, such as a contract saved from Word. Each has an address, such
 * as "p3" or "t1.r2.c1.p1", which `editDocument` edits it at. The result is plain data, which can be written as JSON.
 *
 * It reads the document's body. Its headers, footers, notes and text boxes aren't read.
 *
 * @param data - The document, in any of the forms `patchDocument` takes it in, such as a `Buffer`
 * @throws If the file isn't a Word document
 *
 * @publicApi
 *
 * @example
 * ```typescript
 * const { blocks } = await readDocument(fs.readFileSync("contract.docx"));
 * // [
 * //   { type: "paragraph", at: "p1", style: "Heading1", headingLevel: 1, text: "Payment" },
 * //   { type: "paragraph", at: "p2", text: "Invoices are due within 30 days." },
 * // ]
 * ```
 */
export const readDocument = async (data: InputDataType): Promise<DocumentContent> => {
    const { body, styles } = await openDocumentPackage(data);
    return { blocks: readBlocks(body, styles) };
};
