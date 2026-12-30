/**
 * Comments that `patchDocument` puts on text in an existing document, as Word's New Comment puts one on the text that
 * is selected.
 *
 * Reference: http://www.datypic.com/sc/ooxml/e-w_comments.html
 *
 * @module
 */
import { CommentReference, TextRun } from "@file/paragraph";
import { Comment, CommentRangeEnd, CommentRangeStart, Comments, type ICommentOptions } from "@file/paragraph/run/comment-run";
import type { XmlElement as Element } from "@util/xml";

import { type NotesHelpers, findIds, findOrAddPart, formatElement } from "./notes";
import { splitRunElement } from "./paragraph-split-inject";
import { documentPathOf } from "./relationship-manager";
import { type IRenderedParagraphNode, elementAtPath, renderParagraphNode } from "./run-renderer";
import { type ParagraphTexts, findLocationOfText } from "./traverser";
import { createTextElementContents, getFirstLevelElements } from "./util";
import { removeShapeTypesIn } from "./vml-shape-types";

/**
 * A comment that `patchDocument` puts on text in the document, as Word's New Comment puts one on the text that is
 * selected. The text is found in the document's body, as it is written, with its case, within a paragraph, and not
 * across a tab or a line break. Each place the body has it gets a comment of its own, and text the body doesn't have gets
 * none. Text in text boxes gets none, as Word has no comments in them, and a comment on text in a plain text content
 * control is on the whole control, as Word puts it there. Text in a plain text content control around whole paragraphs,
 * which Word doesn't write, gets none, as Word won't open it with a comment.
 *
 * The comment has the `author`, `initials`, `date` and content (`children`) that a `Document`'s comments have.
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_Comment">
 *   <xsd:complexContent>
 *     <xsd:extension base="CT_TrackChange">
 *       <xsd:sequence>
 *         <xsd:group ref="EG_BlockLevelElts" minOccurs="0" maxOccurs="unbounded"/>
 *       </xsd:sequence>
 *       <xsd:attribute name="initials" type="s:ST_String" use="optional"/>
 *     </xsd:extension>
 *   </xsd:complexContent>
 * </xsd:complexType>
 * ```
 *
 * @example
 * ```typescript
 * await patchDocument({
 *   outputType: "nodebuffer",
 *   data: contract,
 *   patches: {},
 *   comments: [{ text: "30 days", author: "Legal", children: [new Paragraph("Can we make this 60 days?")] }],
 * });
 * ```
 */
export type PatchDocumentComment = CommentContent & {
    /** The text to put the comment on */
    readonly text: string;
};

/**
 * What a comment says, and who says it.
 */
export type CommentContent = Pick<ICommentOptions, "children" | "author" | "initials" | "date">;

const COMMENTS = {
    path: "word/comments.xml",
    relationshipType: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments",
    contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml",
    create: () => new Comments({ children: [] }),
} as const;

// The elements whose ids are comments' ids: the comments, and the ranges and references in the document's parts
const COMMENT_ELEMENTS = ["w:comment", "w:commentRangeStart", "w:commentRangeEnd", "w:commentReference"];

// Marks where to split the run. U+FFFF is not allowed in XML, so it can never be in the document's own text.
const SPLIT_TOKEN = "\uFFFF";

// Word only opens a plain text content control with text in it, so it puts a comment on text in one on the whole control
const isPlainTextControl = (element: Element): boolean =>
    element.name === "w:sdt" &&
    !!element.elements?.find((child) => child.name === "w:sdtPr")?.elements?.some((property) => property.name === "w:text");

/**
 * The paragraphs of the body that have the text. Those in text boxes are left out, as Word has no comments in them: it
 * leaves out a comment on text in one when it opens the document. So are those in a plain text content control around
 * whole paragraphs, as a comment's reference can't be outside a paragraph, and Word finds the document unreadable with
 * it inside the control. Word itself moves such a control into its paragraph when it opens the document.
 *
 * @param texts - The texts known from earlier searches, which are added to
 */
const paragraphsWith = (body: Element, text: string, texts: ParagraphTexts): readonly Element[] =>
    findLocationOfText(body, text, texts)
        // The path starts at the body's part itself
        .map(({ pathToParagraph }) =>
            pathToParagraph.slice(1).reduce((chain, index) => [...chain, chain[chain.length - 1].elements![index]], [body]),
        )
        .filter((chain) => !chain.some((element) => element.name === "w:txbxContent" || isPlainTextControl(element)))
        .map((chain) => chain[chain.length - 1]);

const renderParagraph = (paragraph: Element): IRenderedParagraphNode =>
    renderParagraphNode({ element: paragraph, index: 0, parent: undefined });

// The elements of a run that break its text without being in it
const BREAKS: ReadonlySet<string | undefined> = new Set(["w:tab", "w:ptab", "w:br", "w:cr"]);

/**
 * Where a tab or a line break is in the paragraph's text, which only has the text of its runs' w:t, as the index of the
 * character after each, in order. Text found across one isn't the text, as Word's Find doesn't find it there either.
 */
const breaksIn = (paragraph: Element, { runs }: IRenderedParagraphNode): readonly number[] => {
    const breaks: number[] = [];
    for (const { path, parts, start } of runs) {
        const textLengthAt = new Map(parts.map(({ index, text }) => [index, text.length]));
        const elements = elementAtPath(paragraph, path).elements ?? [];
        let at = start;
        for (let index = 0; index < elements.length; index++) {
            if (BREAKS.has(elements[index].name)) {
                // eslint-disable-next-line functional/immutable-data
                breaks.push(at);
            }
            at += textLengthAt.get(index) ?? 0;
        }
    }
    return breaks;
};

/**
 * Where the text starts in a paragraph's text, each time it's there. Text a tab or a line break splits is left out, and
 * so is text overlapping text found before it, so the comments on them don't overlap. It is found in a loop, going through the
 * breaks once, as a paragraph can have the text many thousands of times.
 */
const startsOf = (text: string, paragraphText: string, breaks: readonly number[]): readonly number[] => {
    const starts: number[] = [];
    // The first break after where the text starts, which only moves on, as the text is found from the paragraph's start
    let next = 0;
    let start = paragraphText.indexOf(text);
    while (start !== -1) {
        while (next < breaks.length && breaks[next] <= start) {
            next++;
        }
        const end = start + text.length;
        if (next < breaks.length && breaks[next] < end) {
            start = paragraphText.indexOf(text, start + 1);
        } else {
            // eslint-disable-next-line functional/immutable-data
            starts.push(start);
            start = paragraphText.indexOf(text, end);
        }
    }
    return starts;
};

// Whether a piece of a split run has more than its properties and empty text, which is left out
const hasContent = (run: Element): boolean =>
    run.elements!.some(
        (element) => element.type === "element" && element.name !== "w:rPr" && !(element.name === "w:t" && !element.elements?.length),
    );

// Bookmarks are known by their names, which are unique in a document, so only the first copy of a comment keeps its
// bookmarks, as when Word pastes content more than once
const withoutBookmarks = (elements: readonly Element[]): readonly Element[] =>
    elements
        .filter(({ name }) => name !== "w:bookmarkStart" && name !== "w:bookmarkEnd")
        .map((element) => (element.elements ? { ...element, elements: [...withoutBookmarks(element.elements)] } : element));

/**
 * Splits the run with a character of the paragraph's text before or after the character, and puts elements between its
 * pieces, in what holds the run, such as a link. The paragraph's text stays as it was. A run in a plain text content
 * control isn't split, and the elements go before or after the control instead.
 */
const insertAtCharacter = (paragraph: Element, index: number, side: "before" | "after", elements: readonly Element[]): void => {
    const [{ run, part }] = renderParagraph(paragraph).runs.flatMap((renderedRun) =>
        renderedRun.parts
            .filter(({ start, end }) => start <= index && index <= end)
            .map((textPart) => ({ run: renderedRun, part: textPart })),
    );
    const controlDepth = run.path.findIndex((_, depth) => isPlainTextControl(elementAtPath(paragraph, run.path.slice(0, depth + 1))));
    if (controlDepth !== -1) {
        const controlIndex = run.path[controlDepth];
        // eslint-disable-next-line functional/immutable-data
        elementAtPath(paragraph, run.path.slice(0, controlDepth)).elements!.splice(
            side === "before" ? controlIndex : controlIndex + 1,
            0,
            ...elements,
        );
        return;
    }

    const runElement = elementAtPath(paragraph, run.path);
    const offset = index - part.start + (side === "after" ? 1 : 0);
    // eslint-disable-next-line functional/immutable-data
    runElement.elements![part.index].elements = createTextElementContents(
        part.text.slice(0, offset) + SPLIT_TOKEN + part.text.slice(offset),
    );

    const { left, right } = splitRunElement(runElement, SPLIT_TOKEN);
    // Both pieces are formatted as the run is
    const runProperties = runElement.elements!.filter((element) => element.name === "w:rPr");
    const pieces = [left, ...elements, { ...right, elements: [...runProperties, ...right.elements!] }];
    // eslint-disable-next-line functional/immutable-data
    elementAtPath(paragraph, run.path.slice(0, -1)).elements!.splice(
        run.path[run.path.length - 1],
        1,
        ...pieces.filter((piece) => elements.includes(piece) || hasContent(piece)),
    );
};

/**
 * Creates a function that gives ids to comments, which none of the document's comments have.
 */
export const commentIdsAfter = (parts: ReadonlyMap<string, Element>): (() => number) => {
    // Always the highest id of a comment in the document, so the one after it is free. Word numbers comments from 0
    let highestId = [...parts.values()]
        .flatMap((part) => findIds(part, COMMENT_ELEMENTS))
        .reduce((highest, id) => Math.max(highest, id), -1);
    return () => ++highestId;
};

/**
 * Puts the comments on their text in the document's body, and writes them to its comments, with ids that none of the
 * document's comments have. A document without comments is given a part for them.
 *
 * The text a comment is on is marked as Word marks it: it starts with a `w:commentRangeStart`, and ends with a
 * `w:commentRangeEnd` and a run with the `w:commentReference` to the comment. The runs the text starts and ends in are
 * split there, so its formatting is kept.
 *
 * ## XSD Schema
 * ```xml
 * <xsd:group name="EG_RangeMarkupElements">
 *   <xsd:choice>
 *     <xsd:element name="commentRangeStart" type="CT_MarkupRange"/>
 *     <xsd:element name="commentRangeEnd" type="CT_MarkupRange"/>
 *   </xsd:choice>
 * </xsd:group>
 * <xsd:element name="commentReference" type="CT_Markup"/>
 * ```
 *
 * @param comments - The comments, with the text each is on
 * @param parts - The document's XML parts, parsed, by their paths, which the comments are written to
 * @param helpers - The patcher's helpers for what the comments' content refers to
 */
export const patchComments = (comments: readonly PatchDocumentComment[], parts: Map<string, Element>, helpers: NotesHelpers): void => {
    if (comments.some(({ text }) => !text)) {
        throw new Error("A comment's text, which it is put on, must not be empty");
    }
    if (comments.length === 0) {
        return;
    }

    const bodyPath = documentPathOf(parts);
    const body = parts.get(bodyPath)!;
    const bodyContext = helpers.createContext(bodyPath);
    // The comment each new id is for, in the order the ids were given
    const commentOfId = new Map<number, PatchDocumentComment>();

    // Kept between comments, as putting one on text leaves the text of every paragraph as it was
    const texts: ParagraphTexts = new Map();

    for (const comment of comments) {
        for (const paragraph of paragraphsWith(body, comment.text, texts)) {
            // Putting comments on text leaves the paragraph's text, and where its tabs and breaks are in it, as they were,
            // so where the text is can be found first
            const rendered = renderParagraph(paragraph);
            for (const start of startsOf(comment.text, rendered.text, breaksIn(paragraph, rendered))) {
                const id = helpers.createCommentId();
                // eslint-disable-next-line functional/immutable-data
                commentOfId.set(id, comment);
                // The end first, so the run the text starts in is where it was
                insertAtCharacter(paragraph, start + comment.text.length - 1, "after", [
                    formatElement(new CommentRangeEnd(id), bodyContext),
                    formatElement(new TextRun({ children: [new CommentReference(id)] }), bodyContext),
                ]);
                insertAtCharacter(paragraph, start, "before", [formatElement(new CommentRangeStart(id), bodyContext)]);
            }
        }
    }

    if (commentOfId.size === 0) {
        return;
    }
    helpers.markChanged(bodyPath);
    writeComments(commentOfId, parts, helpers);
};

/**
 * Writes comments to the document's comments, whose ranges and references in its body are put there separately.
 *
 * @param commentOfId - The comment each id is for, in the order they are written. A comment can have more than one id,
 * for each place it is on
 * @param parts - The document's XML parts, parsed, by their paths, which the comments are written to
 * @param helpers - The patcher's helpers for what the comments' content refers to
 */
export const writeComments = (
    commentOfId: ReadonlyMap<number, CommentContent>,
    parts: Map<string, Element>,
    helpers: NotesHelpers,
): void => {
    const {
        createContext,
        renumberBookmarks,
        renumberTrackedChanges,
        renumberDrawings,
        renumberObjects,
        renumberFitText,
        renumberLists,
        useStyles,
    } = helpers;
    const path = findOrAddPart(parts, COMMENTS, helpers);
    const context = createContext(path);
    // A comment is written once for each place it is on, but formatted once, so its relationships are only added once
    const writtenOf = new Map(
        [...new Set(commentOfId.values())].map((comment) => {
            const { children, author, initials, date } = comment;
            const written = formatElement(new Comment({ id: 0, children, author, initials, date }), context);
            const content = useStyles(renumberLists(renumberFitText(renumberBookmarks(written.elements ?? []))));
            return [comment, { ...written, elements: [...content] }];
        }),
    );

    // The VML shape types a comment's shapes use, such as an embedded file's picture frame, are only written once in the
    // part, in the first copy that has them, as the part can't have two elements with the same id
    const removeShapeTypes = removeShapeTypesIn(parts.get(path)!);
    // The id of the first copy of each comment, which keeps its bookmarks
    const firstIdOf = new Map([...commentOfId].reverse().map(([id, comment]) => [comment, id]));
    // eslint-disable-next-line functional/immutable-data
    getFirstLevelElements(parts.get(path)!, "w:comments").push(
        ...[...commentOfId].map(([id, comment]) => {
            const written = writtenOf.get(comment)!;
            const content = id === firstIdOf.get(comment) ? written.elements! : withoutBookmarks(written.elements!);
            return {
                ...written,
                attributes: { ...written.attributes, "w:id": String(id) },
                // Each copy of a comment gets tracked changes, drawings and embedded files of its own, as they can't share an id
                elements: [...renumberTrackedChanges(renumberObjects(renumberDrawings(removeShapeTypes(content))))],
            };
        }),
    );
};
