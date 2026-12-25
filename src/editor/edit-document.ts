/**
 * Edits an existing document, by the addresses that `readDocument` gives its paragraphs and tables.
 *
 * @module
 */
import {
    type DocumentPackage,
    type FileChild,
    type ICommentOptions,
    type INumberingOptions,
    type InputDataType,
    type OutputByType,
    type OutputType,
    Table,
    type TableRow,
    type XmlElement,
    openDocumentPackage,
} from "docx";

import { type Located, type LocatedParagraph, type LocatedTable, blocksIn, childrenOf, withDescendants } from "./blocks";
import {
    type TextRange,
    isPlainTextControl,
    rangesOf,
    releaseControls,
    replaceText,
    surroundText,
    textOfParagraph,
} from "./paragraph-text";
import { changeStructure, findCellCutBy, findFieldLeftInPart, isOnlySectionBreak } from "./structure";

/**
 * Replaces text, which can be in several runs. The new text is formatted as the text it takes the place of starts, and
 * the words that both start and end with keep the formatting they have.
 *
 * @publicApi
 */
export type ReplaceTextEdit = {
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
 * Puts paragraphs and tables before or after a paragraph or a table, or rows before or after a row.
 *
 * @publicApi
 */
export type InsertEdit = {
    readonly type: "insertBefore" | "insertAfter";
    /** The address of the paragraph, table or row */
    readonly at: string;
    /** The paragraphs and tables, or at a row, the rows, made with docx, as a `Document`'s are */
    readonly children: readonly (FileChild | TableRow)[];
};

/**
 * Removes a paragraph, a table or a row.
 *
 * @publicApi
 */
export type RemoveEdit = {
    readonly type: "remove";
    /** The address of the paragraph, table or row */
    readonly at: string;
};

/** What a comment says, and who says it */
type CommentContent = Pick<ICommentOptions, "children" | "author" | "initials" | "date">;

/**
 * Puts a comment on text, as Word's New Comment does.
 *
 * @publicApi
 */
export type CommentEdit = CommentContent & {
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
 * A change that {@link editDocument} makes to a document.
 *
 * @publicApi
 */
export type DocumentEdit = ReplaceTextEdit | InsertEdit | RemoveEdit | CommentEdit;

/**
 * Options for {@link editDocument}.
 *
 * @publicApi
 */
export type EditDocumentOptions<T extends OutputType = OutputType> = {
    /** What to give the edited document as, such as "nodebuffer" in Node.js or "blob" in a browser */
    readonly outputType: T;
    /** The document, in any of the forms `patchDocument` takes it in */
    readonly data: InputDataType;
    /** The edits, which are made in order. Their addresses are all those of the document as it was read */
    readonly edits: readonly DocumentEdit[];
    /** The lists that the paragraphs inserted are in, by their references, as a `Document`'s `numbering` gives them */
    readonly numbering?: INumberingOptions;
};

/** Adds elements to those that go at an element, after any that are there */
const addAt = (elements: Map<XmlElement, readonly XmlElement[]>, at: XmlElement, added: readonly XmlElement[]): void => {
    // eslint-disable-next-line functional/immutable-data
    elements.set(at, [...(elements.get(at) ?? []), ...added]);
};

// Long enough to see what is there, without a whole contract in an error
const quote = (text: string): string => JSON.stringify(text.length > 200 ? `${text.slice(0, 200)}…` : text);

const isParagraph = (located: Located): located is LocatedParagraph => located.type === "paragraph";

/** The marks of a comment, which go before and after what it is on */
const commentMarks = (id: number): { readonly start: readonly XmlElement[]; readonly end: readonly XmlElement[] } => {
    const mark = (name: string): XmlElement => ({ type: "element", name, attributes: { "w:id": String(id) } });
    return {
        start: [mark("w:commentRangeStart")],
        end: [mark("w:commentRangeEnd"), { type: "element", name: "w:r", elements: [mark("w:commentReference")] }],
    };
};

/** Whether content is a row, which has cells. One from another copy of docx isn't an instance of this one's `TableRow` */
const isTableRow = (child: FileChild | TableRow): child is TableRow => "cells" in child;

/** A copy of a row with the same cells, as a table adds the cells below one merged down several rows to the rows it is given */
const copyOf = (row: TableRow): TableRow =>
    // eslint-disable-next-line @typescript-eslint/dot-notation -- it is protected, which only the brackets get past
    Object.assign(Object.create(Object.getPrototypeOf(row)) as TableRow, row, { root: [...row["root"]] });

/**
 * Makes the edits to a document's body, in place.
 */
const makeEdits = ({ body, format, addComment }: DocumentPackage, edits: readonly DocumentEdit[]): void => {
    const blocks = blocksIn(body);
    const located = blocks.flatMap(withDescendants);
    const locatedAt = new Map(located.map((block) => [block.at, block]));
    const paragraphs = located.filter(isParagraph);

    const fail = (index: number, message: string): Error => new Error(`edits[${index}] (${edits[index].type}): ${message}`);
    const find = (index: number, at: string): Located => {
        const found = locatedAt.get(at);
        if (!found) {
            throw fail(index, `the document has nothing at ${quote(at)}. Its addresses change when it is edited, so read it again`);
        }
        return found;
    };

    // The edit that removes each block and row, which are found first, as nothing in them can be edited, whichever is first
    const removals = new Map<string, number>();
    edits.forEach((edit, index) => {
        if (edit.type !== "remove") {
            return;
        }
        const { at, type, element } = find(index, edit.at);
        if (type === "cell") {
            throw fail(index, `${at} is a cell, which its row can't be without. Remove what is in it, or the row`);
        }
        if (type === "paragraph" && isOnlySectionBreak(element)) {
            throw fail(index, `${at} has nothing in it but the end of a section, which keeps the size and margins of the pages before it`);
        }
        // eslint-disable-next-line functional/immutable-data
        removals.set(at, index);
    });
    /** The edit that removes something, or what it is in, such as a paragraph's table */
    const removalOf = (at: string): number | undefined => {
        const parts = at.split(".");
        return parts.map((_, index) => removals.get(parts.slice(0, index + 1).join("."))).find((removal) => removal !== undefined);
    };
    const field = findFieldLeftInPart(paragraphs, ({ at }) => removalOf(at) !== undefined);
    if (field) {
        const { begin, separator, end } = field;
        const result = separator === begin || separator === end ? "" : `, has its result from ${separator.at}`;
        throw fail(
            [begin, separator, end].map(({ at }) => removalOf(at)).find((removal) => removal !== undefined)!,
            `a field, such as a table of contents, starts in ${begin.at}${result} and ends in ${end.at}, so they can only be removed together`,
        );
    }

    const isLeft = ({ at }: LocatedParagraph): boolean => removalOf(at) === undefined;
    const paragraphsLeft = paragraphs.filter(isLeft);

    // Kept between edits, so many of them don't each read all of the document. An edit that changes a paragraph's text
    // takes it out
    const texts = new Map<XmlElement, string>();
    const textAt = ({ element }: LocatedParagraph): string => {
        const text = texts.get(element) ?? textOfParagraph(element);
        // eslint-disable-next-line functional/immutable-data
        texts.set(element, text);
        return text;
    };

    /** The paragraphs that an edit is made in, which none of the edits remove */
    const paragraphsAt = (index: number, at: string | undefined): readonly LocatedParagraph[] => {
        const scope = at === undefined ? undefined : find(index, at);
        const removal = scope && removalOf(scope.at);
        if (removal !== undefined) {
            throw fail(index, `edits[${removal}] removes ${at}`);
        }
        const left = scope ? withDescendants(scope).filter(isParagraph).filter(isLeft) : paragraphsLeft;
        if (left.length === 0) {
            throw fail(index, `the other edits remove all of ${at ?? "the document's paragraphs"}`);
        }
        return left;
    };

    /** Each place the paragraphs have some text, which the document has to have somewhere */
    const placesOf = (
        index: number,
        text: string,
        at: string | undefined,
    ): readonly { readonly paragraph: LocatedParagraph; readonly ranges: readonly TextRange[] }[] => {
        if (text === "") {
            throw fail(index, "find is empty. Give the text to find, or leave find out for all of the text at the address");
        }
        const scope = paragraphsAt(index, at);
        const places = scope
            .map((paragraph) => ({ paragraph, ranges: rangesOf(textAt(paragraph), text) }))
            .filter(({ ranges }) => ranges.length > 0);
        if (places.length === 0) {
            // The text of a paragraph shows why it isn't found, such as that its quotes are curly
            const what = at !== undefined && scope.length === 1 ? `. Its text is ${quote(textOfParagraph(scope[0].element))}` : "";
            throw fail(index, `${at === undefined ? "no paragraph has" : `${at} doesn't have`} the text ${quote(text)}${what}`);
        }
        return places;
    };

    const before = new Map<XmlElement, readonly XmlElement[]>();
    const after = new Map<XmlElement, readonly XmlElement[]>();

    const makeReplacement = (index: number, { at, find: text, replacement }: ReplaceTextEdit): void => {
        if (text !== undefined) {
            placesOf(index, text, at).forEach(({ paragraph, ranges }) => {
                replaceText(paragraph.element, ranges, replacement, paragraph.controls);
                // eslint-disable-next-line functional/immutable-data
                texts.delete(paragraph.element);
            });
            return;
        }
        const [whole] = at === undefined ? [] : paragraphsAt(index, at);
        if (at === undefined || whole?.at !== at) {
            throw fail(index, "without find, at has to be the address of a paragraph, whose text is all replaced");
        }
        replaceText(whole.element, [{ start: 0, end: textOfParagraph(whole.element).length }], replacement, whole.controls);
        // eslint-disable-next-line functional/immutable-data
        texts.delete(whole.element);
    };

    const formatFor = (index: number, children: readonly FileChild[]): readonly XmlElement[] => {
        try {
            return format(children);
        } catch (error) {
            // Such as for a list that isn't in the numbering given
            throw fail(index, (error as Error).message);
        }
    };

    const makeInsertion = (index: number, { type, at, children }: InsertEdit): void => {
        const place = find(index, at);
        // Content can go where something is removed, which replaces it, but not in what is
        const removal = at.includes(".") ? removalOf(at.slice(0, at.lastIndexOf("."))) : undefined;
        if (removal !== undefined) {
            throw fail(index, `edits[${removal}] removes what ${at} is in`);
        }
        if (place.type === "cell") {
            throw fail(index, `${at} is a cell. Give the address of one of the paragraphs or tables in it, such as ${at}.p1`);
        }
        const isRow = place.type === "row";
        const rows = children.filter(isTableRow);
        const others = children.filter((child): child is FileChild => !isTableRow(child));
        if ((isRow ? others : rows).length > 0) {
            throw fail(index, isRow ? `only rows can go next to a row, ${at}` : `only paragraphs and tables can go next to ${at}`);
        }
        // Before anything is formatted, as that is a change to the document even if there is nothing to format
        if (children.length === 0) {
            return;
        }
        // Rows are formatted in a table, as it is the table that adds the cells below one merged down several rows
        const elements = formatFor(index, isRow ? [new Table({ rows: rows.map(copyOf) })] : others).flatMap((element) =>
            isRow ? childrenOf(element).filter(({ name }) => name === "w:tr") : [element],
        );
        if (elements.length < rows.length) {
            throw fail(index, "a row without cells can't be in a table");
        }
        if (isRow) {
            const { rows: tableRows } = find(index, at.slice(0, at.lastIndexOf("."))) as LocatedTable;
            const above = tableRows.findIndex((row) => row.at === at) + (type === "insertAfter" ? 1 : 0);
            const cut = findCellCutBy(tableRows, above, elements, (row) => removalOf(row.at) !== undefined);
            if (cut) {
                throw fail(
                    index,
                    `${cut.at} is merged down past here, so each row needs a cell with verticalMerge: VerticalMergeType.CONTINUE and columnSpan: ${cut.columnSpan} in its column`,
                );
            }
        }
        releaseControls(place.controls);
        addAt(type === "insertBefore" ? before : after, place.element, elements);
    };

    // Word can't open a plain text content control around whole paragraphs that has a comment in it
    const canHaveComment = ({ controls }: LocatedParagraph): boolean => !controls.some(isPlainTextControl);

    const commentOnText = (index: number, text: string, at: string | undefined, comment: CommentContent): void => {
        const places = placesOf(index, text, at);
        const place = places.find(({ paragraph }) => !canHaveComment(paragraph));
        if (place) {
            throw fail(
                index,
                `the text is in a plain text content control at ${place.paragraph.at}, which Word can't open with a comment in it`,
            );
        }
        for (const { paragraph, ranges } of places) {
            surroundText(
                paragraph.element,
                ranges.map((range) => {
                    const { start, end } = commentMarks(addComment(comment));
                    return { range, before: start, after: end };
                }),
            );
        }
    };

    const commentOnBlock = (index: number, at: string, comment: CommentContent): void => {
        const scope = paragraphsAt(index, at);
        const ends = [scope[0], scope[scope.length - 1]];
        if (!ends.every(canHaveComment)) {
            throw fail(index, `${at} is in a plain text content control, which Word can't open with a comment in it`);
        }
        const [first, last] = ends.map(({ element }) => element);
        const { start, end } = commentMarks(addComment(comment));
        // After the paragraph's properties, which it starts with if it has any
        const [properties, content] = [true, false].map((wanted) => childrenOf(first).filter(({ name }) => (name === "w:pPr") === wanted));
        // eslint-disable-next-line functional/immutable-data
        first.elements = [...properties, ...start, ...content];
        // eslint-disable-next-line functional/immutable-data
        last.elements = [...childrenOf(last), ...end];
    };

    const makeComment = (index: number, { at, find: text, children, author, initials, date }: CommentEdit): void => {
        const comment = { children, author, initials, date };
        if (text !== undefined) {
            commentOnText(index, text, at, comment);
        } else if (at !== undefined) {
            commentOnBlock(index, at, comment);
        } else {
            throw fail(index, "a comment needs at or find, for what it is on");
        }
    };

    edits.forEach((edit, index) => {
        switch (edit.type) {
            case "replaceText":
                makeReplacement(index, edit);
                break;
            case "insertBefore":
            case "insertAfter":
                makeInsertion(index, edit);
                break;
            case "comment":
                makeComment(index, edit);
                break;
            case "remove":
                releaseControls(find(index, edit.at).controls);
                break;
            default:
                throw fail(index, "there is no such type of edit");
        }
    });

    changeStructure(body, located, { before, after, removed: new Set([...removals.keys()].map((at) => locatedAt.get(at)!.element)) });
};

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
export const editDocument = async <T extends OutputType>({
    outputType,
    data,
    edits,
    numbering,
}: EditDocumentOptions<T>): Promise<OutputByType[T]> => {
    const documentPackage = await openDocumentPackage(data, { numbering });
    makeEdits(documentPackage, edits);
    return documentPackage.save(outputType);
};
