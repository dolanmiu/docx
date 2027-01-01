/**
 * The content docx/html reads from HTML, before it is written as docx's paragraphs and tables: blocks, the text and
 * other content of their paragraphs, and the lists and tables they are in.
 *
 * Reading the HTML gives this content, and writing it, after its spaces are collapsed and its lists numbered, gives
 * docx's components. Keeping the two apart lets each be done in order: a list's numbering, say, depends on the lists
 * before and after it, and a page break before an element goes in the paragraph after it.
 *
 * @module
 */
import type { IParagraphOptions, IRunOptions, ITableCellOptions, ITableOptions, ITableRowOptions, LevelFormat, ParagraphChild } from "docx";

import type { ComputedStyle } from "./css/computed-style";

/** A run's formatting */
export type RunFormat = Omit<IRunOptions, "text" | "children" | "break">;

/** A paragraph's formatting, other than the list it is in */
export type ParagraphFormat = Omit<IParagraphOptions, "children" | "text" | "numbering" | "bullet">;

/**
 * Where a link goes: a web address, or a bookmark in the document, with the ScreenTip Word shows over it, from its
 * title. A link is an object for each `<a>`, so the runs of one link are written in one hyperlink, and those of links
 * next to each other in one each.
 */
export type Link = ({ readonly href: string } | { readonly anchor: string }) & { readonly tooltip?: string };

/**
 * A note of the HTML, such as a footnote of Markdown's, which is a footnote or an endnote in Word: what it is, and its
 * paragraphs and tables, which are read where the note is in the HTML, after its references, often. A note that isn't
 * read, such as one that is hidden, has none, and its references are written as they are in the HTML.
 */
export type Note = {
    readonly kind: "footnote" | "endnote";
    content?: readonly (ParagraphBlock | TableBlock)[];
};

/** A tracked change: content inserted or deleted, by an author, at a time */
export type Revision = { readonly kind: "insertion" | "deletion"; readonly author: string; readonly date: string };

/** A paragraph's content, before its spaces are collapsed */
export type Inline =
    | {
          readonly type: "text";
          readonly text: string;
          readonly format: RunFormat;
          readonly whiteSpaceCollapse: ComputedStyle["whiteSpaceCollapse"];
          readonly transform?: "lowercase" | "capitalize";
          readonly link?: Link;
          readonly revision?: Revision;
      }
    | { readonly type: "break"; readonly format: RunFormat; readonly link?: Link }
    /** Content that is one thing, such as an image or a checkbox, which spaces either side of aren't collapsed into */
    | { readonly type: "atom"; readonly child: ParagraphChild; readonly link?: Link }
    /** The start of an element that a link in the HTML goes to */
    | { readonly type: "bookmark"; readonly name: string }
    /** A note's reference, with what it is written as if the note isn't read */
    | { readonly type: "note"; readonly note: Note; readonly fallback: readonly Inline[] };

/** The start of an element that a link in the HTML goes to */
export type BookmarkInline = Extract<Inline, { readonly type: "bookmark" }>;

/** A paragraph's content, with its notes' references written as the references or as they are in the HTML */
export type WrittenInline = Exclude<Inline, { readonly type: "note" }>;

/** A level of a list: how its items are numbered, or the bullet they have */
export type ListLevel = {
    readonly format: (typeof LevelFormat)[keyof typeof LevelFormat];
    /** The number or bullet, as Word writes it, such as `%1.` for the first level's number and a full stop */
    readonly text: string;
    readonly start: number;
};

/** An item of a list, which its paragraph is the first of */
export type ListItem = {
    /** How deep in lists the item is: 0 for an item of a list that isn't in another */
    readonly depth: number;
    readonly level: ListLevel;
    /**
     * The level's text with the numbers of the levels above in it, such as `%1.%2.` for a level whose text is `1.%2.`, and
     * the lists that have to be at those levels for it to be right, from the first
     */
    readonly outline?: { readonly text: string; readonly above: readonly (object | undefined)[] };
    /**
     * The list the item is in: items of one list are numbered on from each other, and a list starts its numbering
     * again. An object for each list, compared by identity
     */
    readonly list: object;
};

/** A paragraph */
export type ParagraphBlock = {
    readonly type: "paragraph";
    readonly format: ParagraphFormat;
    readonly content: readonly Inline[];
    /** How much of its space before and after, in twips, is margins, which join those of a block it is the first or last in */
    readonly margin?: { readonly before?: number; readonly after?: number };
    /** Whether it ends a block that floats or is positioned, which the block after it isn't below in a browser */
    readonly isOutOfFlow?: boolean;
    /** The list item the paragraph starts, if it is the first of one */
    readonly item?: ListItem;
    /** Whether it is only the paragraph Word needs at the end of a cell, for a bookmark, rather than a line of the HTML */
    readonly isCellEnd?: boolean;
};

/** A cell of a table, with what it spans */
export type CellBlock = {
    readonly options: Omit<ITableCellOptions, "children">;
    readonly content: readonly Block[];
};

/** A row of a table */
export type RowBlock = {
    readonly options: Omit<ITableRowOptions, "children">;
    readonly cells: readonly CellBlock[];
};

/** A table */
export type TableBlock = {
    readonly type: "table";
    readonly options: Omit<ITableOptions, "rows">;
    readonly rows: readonly RowBlock[];
    /** The space above and below it, in twips, which goes in the paragraphs next to it, as a table has none in Word */
    readonly spacing?: { readonly before?: number; readonly after?: number };
    /** How much of that space is margins, which join those of the blocks next to it and of a block it is the first or last in */
    readonly margin?: { readonly before?: number; readonly after?: number };
};

/** A break between blocks, such as a page break from `break-before: page`, which goes in the block after it */
export type BreakBlock = { readonly type: "block-break"; readonly kind: "page" | "column" };

/** A block of content */
export type Block = ParagraphBlock | TableBlock | BreakBlock;

/** A block with nothing to write, such as an empty `<div>`, which only ends the line before it */
export type EmptyBlock = { readonly type: "empty-block" };

/** What reading an element or text gives: content of a paragraph, or blocks */
export type Content = Inline | Block | EmptyBlock;

/** Whether content is a block, rather than content of a paragraph */
export const isBlock = (content: Content): content is Block | EmptyBlock =>
    content.type === "paragraph" || content.type === "table" || content.type === "block-break" || content.type === "empty-block";
