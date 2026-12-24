import { FileChild } from 'docx';
import { ICommentOptions } from 'docx';
import { InputDataType } from 'docx';
import { INumberingOptions } from 'docx';
import { OutputByType } from 'docx';
import { OutputType } from 'docx';
import { TableRow } from 'docx';

/**
 * A cell of a table, as {@link readDocument} reads it.
 *
 * @publicApi
 */
export declare type CellBlock = {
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

/** What a comment says, and who says it */
declare type CommentContent = Pick<ICommentOptions, "children" | "author" | "initials" | "date">;

/**
 * Puts a comment on text, as Word's New Comment does.
 *
 * @publicApi
 */
export declare type CommentEdit = CommentContent & {
    readonly type: "comment";
    /** The address of the paragraph, table, row or cell with the text. Without it, the text is found all through the body */
    readonly at?: string;
    /**
     * The text to put the comment on, as `readDocument` gives it, within a paragraph. Each place that has it gets the
     * comment. Without it, the comment is on all of what is at `at`
     */
    readonly find?: string;
};

/**
 * A paragraph or a table, as {@link readDocument} reads it.
 *
 * @publicApi
 */
export declare type DocumentBlock = ParagraphBlock | TableBlock;

/**
 * What {@link readDocument} reads of a document.
 *
 * @publicApi
 */
export declare type DocumentContent = {
    /** The paragraphs and tables of the document's body, in order */
    readonly blocks: readonly DocumentBlock[];
};

/**
 * A change that {@link editDocument} makes to a document.
 *
 * @publicApi
 */
export declare type DocumentEdit = ReplaceTextEdit | InsertEdit | RemoveEdit | CommentEdit;

/**
 * Edits an existing document, such as a contract saved from Word, and leaves everything the edits don't change as it was.
 * An edit is made at the address that `readDocument` gives a paragraph, table, row or cell.
 *
 * What is put in the document is docx's own content, such as `Paragraph` and `Table`. The lists, styles, pictures and
 * notes it uses are added to the document.
 *
 * @throws If an edit can't be made, such as one for text that isn't there. No document is given then, so a document that
 * is given has every edit
 *
 * @publicApi
 *
 * @example
 * ```typescript
 * const edited = await editDocument({
 *   outputType: "nodebuffer",
 *   data: fs.readFileSync("contract.docx"),
 *   edits: [
 *     { type: "replaceText", at: "p12", find: "30 days", replacement: "60 days" },
 *     { type: "insertAfter", at: "p12", children: [new Paragraph("Late payments bear interest.")] },
 *     { type: "remove", at: "p14" },
 *     { type: "comment", at: "p3", find: "Fees", author: "Legal", children: [new Paragraph("Is this capped?")] },
 *   ],
 * });
 * ```
 */
export declare const editDocument: <T extends OutputType>({ outputType, data, edits, numbering, }: EditDocumentOptions<T>) => Promise<OutputByType[T]>;

/**
 * Options for {@link editDocument}.
 *
 * @publicApi
 */
export declare type EditDocumentOptions<T extends OutputType = OutputType> = {
    /** What to give the edited document as, such as "nodebuffer" in Node.js or "blob" in a browser */
    readonly outputType: T;
    /** The document, in any of the forms `patchDocument` takes it in */
    readonly data: InputDataType;
    /** The edits, which are made in order. Their addresses are all those of the document as it was read */
    readonly edits: readonly DocumentEdit[];
    /** The lists that the paragraphs inserted are in, by their references, as a `Document`'s `numbering` gives them */
    readonly numbering?: INumberingOptions;
};

/**
 * Puts paragraphs and tables before or after a paragraph or a table, or rows before or after a row.
 *
 * @publicApi
 */
export declare type InsertEdit = {
    readonly type: "insertBefore" | "insertAfter";
    /** The address of the paragraph, table or row */
    readonly at: string;
    /** The paragraphs and tables, or at a row, the rows, made with docx, as a `Document`'s are */
    readonly children: readonly (FileChild | TableRow)[];
};

/**
 * A paragraph, as {@link readDocument} reads it.
 *
 * @publicApi
 */
export declare type ParagraphBlock = {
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
    readonly list?: {
        readonly level: number;
    };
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
export declare const readDocument: (data: InputDataType) => Promise<DocumentContent>;

/**
 * Removes a paragraph, a table or a row.
 *
 * @publicApi
 */
export declare type RemoveEdit = {
    readonly type: "remove";
    /** The address of the paragraph, table or row */
    readonly at: string;
};

/**
 * Replaces text, which can be in several runs. The new text is formatted as the text it takes the place of starts, and
 * the words that both start and end with keep the formatting they have.
 *
 * @publicApi
 */
export declare type ReplaceTextEdit = {
    readonly type: "replaceText";
    /**
     * The address of the paragraph to replace the text in, or of a table, row or cell to replace it all through. Without
     * it, the text is replaced all through the document's body
     */
    readonly at?: string;
    /**
     * The text to replace, as `readDocument` gives it, within a paragraph. Each place that has it is changed. Without it,
     * all of the text of the paragraph at `at` is replaced, which can be a paragraph without text, such as an empty cell's
     */
    readonly find?: string;
    /** The text to put in its place, or "" to take it out. "\t" is a tab, and "\n", "\r\n", "\r" or "\v" a line break */
    readonly replacement: string;
};

/**
 * A row of a table, as {@link readDocument} reads it.
 *
 * @publicApi
 */
export declare type RowBlock = {
    /** The row's address, such as "t1.r2" for the second row of the body's first table */
    readonly at: string;
    readonly cells: readonly CellBlock[];
};

/**
 * A table, as {@link readDocument} reads it.
 *
 * @publicApi
 */
export declare type TableBlock = {
    readonly type: "table";
    /** The table's address, such as "t1" for the body's first table. Tables and paragraphs are counted separately */
    readonly at: string;
    /** The id of its style, as a `Table`'s `style` gives it */
    readonly style?: string;
    readonly rows: readonly RowBlock[];
};

export { }
