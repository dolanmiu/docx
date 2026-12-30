/**
 * Copies of the comments on what is copied in a document, such as a row of a table that a patch repeats.
 *
 * @module
 */
import type { XmlElement as Element } from "@util/xml";

import { type NotesHelpers, elementsOfPart, findIds } from "./notes";
import { withoutIds } from "./table-rows";
import { removeShapeTypesIn } from "./vml-shape-types";

/**
 * Writes a comment for each comment on a copy.
 */
export type CommentCopies = {
    /**
     * Gives each comment on a copy of elements in the document an id of its own, for a copy of the comment. A mark of a
     * comment whose reference isn't in the elements, such as the start of one that goes on after them, is left out.
     */
    readonly copy: (elements: readonly Element[]) => readonly Element[];
    /** Writes the copies of the comments, once the elements are all in the document */
    readonly write: () => void;
};

const COMMENTS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments";
// Word 2013's part for what a comment replies to, and whether it is resolved, by the id of the comment's last paragraph
const COMMENTS_EXTENDED = "http://schemas.microsoft.com/office/2011/relationships/commentsExtended";

// The marks of a comment in the document: its reference, and the start and end of the text it is on
const MARKS: ReadonlySet<string | undefined> = new Set(["w:commentReference", "w:commentRangeStart", "w:commentRangeEnd"]);

const commentIdOf = (element: Element): number => Number(element.attributes?.["w:id"]);

const lastParagraphOf = (comment: Element): Element | undefined =>
    [...(comment.elements ?? [])].reverse().find(({ name }) => name === "w:p");

// Hexadecimal, so ids that differ only in case are the same
const paragraphIdOf = (comment: Element): string => String(lastParagraphOf(comment)?.attributes?.["w14:paraId"]).toUpperCase();

const paragraphIdsIn = (element: Element): readonly string[] => [
    ...(element.attributes?.["w14:paraId"] === undefined ? [] : [String(element.attributes["w14:paraId"]).toUpperCase()]),
    ...(element.elements ?? []).flatMap(paragraphIdsIn),
];

/** Creates paragraph ids, eight hexadecimal digits, that no paragraph in the document has */
const paragraphIdsAvoiding = (parts: ReadonlyMap<string, Element>): (() => string) => {
    const taken = new Set([...parts.values()].flatMap(paragraphIdsIn));
    let last = 0;
    return () => {
        let id: string;
        do {
            last++;
            id = last.toString(16).toUpperCase().padStart(8, "0");
        } while (taken.has(id));
        return id;
    };
};

/**
 * Creates the writer of the comments on copies.
 *
 * Word can't open a document with two references to one comment. When it copies text with a comment, it copies the comment
 * too, with its replies and whether it is resolved, so a copy made here has the same.
 *
 * @param parts - The document's XML parts, parsed, by their paths, whose comments the copies are written to
 * @param helpers - The patcher's helpers for the ids in the comments
 */
export const copyComments = (
    parts: ReadonlyMap<string, Element>,
    { createCommentId, renumberCopiedTrackedChanges, renumberDrawings, renumberObjects }: NotesHelpers,
): CommentCopies => {
    // The id of the document's comment that each copy is of, by the copy's id
    const originalIds = new Map<number, number>();
    // The ids of the comments that were copied together, such as those on one copy of a row
    const copiedTogether: (readonly number[])[] = [];

    const copy = (elements: readonly Element[]): readonly Element[] => {
        const newIds = new Map(findIds({ elements: [...elements] }, ["w:commentReference"]).map((id) => [id, createCommentId()]));
        for (const [id, newId] of newIds) {
            // eslint-disable-next-line functional/immutable-data
            originalIds.set(newId, originalIds.get(id) ?? id);
        }
        // eslint-disable-next-line functional/immutable-data
        copiedTogether.push([...newIds.values()]);

        const withNewIds = (element: Element): readonly Element[] => {
            if (!MARKS.has(element.name)) {
                return [element.elements === undefined ? element : { ...element, elements: element.elements.flatMap(withNewIds) }];
            }
            const newId = newIds.get(commentIdOf(element));
            return newId === undefined ? [] : [{ ...element, attributes: { ...element.attributes, "w:id": String(newId) } }];
        };
        return elements.flatMap(withNewIds);
    };

    const write = (): void => {
        if (originalIds.size === 0) {
            return;
        }
        const comments = elementsOfPart(parts, COMMENTS, "w:comments");
        const commentWithId = new Map(comments.map((comment) => [commentIdOf(comment), comment]));
        const threads = elementsOfPart(parts, COMMENTS_EXTENDED, "w15:commentsEx");
        const threadOfParagraph = new Map(threads.map((thread) => [String(thread.attributes?.["w15:paraId"]).toUpperCase(), thread]));
        const removeShapeTypes = removeShapeTypesIn({ elements: comments });
        const createParagraphId = paragraphIdsAvoiding(parts);

        for (const ids of copiedTogether) {
            const copies = ids.flatMap((id) => {
                const comment = commentWithId.get(originalIds.get(id)!);
                return comment ? [{ id, comment, thread: threadOfParagraph.get(paragraphIdOf(comment)) }] : [];
            });
            // A copy of a reply replies to the copy of its comment
            const newParagraphIds = new Map(
                copies.flatMap(({ comment, thread }) => (thread ? [[paragraphIdOf(comment), createParagraphId()] as const] : [])),
            );

            for (const { id, comment, thread } of copies) {
                const paragraphId = newParagraphIds.get(paragraphIdOf(comment));
                const content = removeShapeTypes(
                    renumberObjects(renumberCopiedTrackedChanges(renumberDrawings(withoutIds(comment.elements ?? [])))),
                );
                const lastParagraph = thread && lastParagraphOf({ elements: [...content] });
                // eslint-disable-next-line functional/immutable-data
                comments.push({
                    ...comment,
                    attributes: { ...comment.attributes, "w:id": String(id) },
                    elements: content.map((element) =>
                        element === lastParagraph
                            ? { ...element, attributes: { ...element.attributes, "w14:paraId": paragraphId } }
                            : element,
                    ),
                });

                if (thread) {
                    const parent = thread.attributes!["w15:paraIdParent"];
                    // eslint-disable-next-line functional/immutable-data
                    threads.push({
                        ...thread,
                        attributes: {
                            ...thread.attributes,
                            "w15:paraId": paragraphId,
                            ...(parent === undefined
                                ? {}
                                : { "w15:paraIdParent": newParagraphIds.get(String(parent).toUpperCase()) ?? parent }),
                        },
                    });
                }
            }
        }
    };

    return { copy, write };
};
