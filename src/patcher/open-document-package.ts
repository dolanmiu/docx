/**
 * An existing document, opened to read and change, for docx's optional entries, such as docx/editor. They only see what
 * docx exports, and content can only be put in a document with what docx keeps to itself: its ids, lists, styles,
 * pictures and relationships.
 *
 * @module
 */
import type { FileChild } from "@file/file-child";
import type { TableRow } from "@file/table";
import type { OutputByType, OutputType } from "@util/output-type";
import type { XmlElement as Element } from "@util/xml";
import { zipOutput } from "@util/zip";

import { type CommentContent, commentIdsAfter, writeComments } from "./comments";
import { type PackageContentOptions, openPackage } from "./document-package";
import type { InputDataType } from "./from-docx";
import { loadZip } from "./load-zip";
import { formatChildren } from "./replacer";

const DOCUMENT_PATH = "word/document.xml";
const STYLES_PATH = "word/styles.xml";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/**
 * An existing document, opened with {@link openDocumentPackage}.
 *
 * @publicApi
 */
// eslint-disable-next-line functional/no-mixed-types -- the body is changed in place, and then saved with the document
export type DocumentPackage = {
    /** The document's body, `w:body`, which is changed in place */
    readonly body: Element;
    /** The document's styles, `w:styles`, or undefined if it has none */
    readonly styles: Element | undefined;
    /**
     * Formats paragraphs, tables and rows of tables as the body's elements, to put in it once. Their ids are ones that
     * nothing in the document has, and the lists, styles, pictures, links and notes they use are added to the document
     * when it is saved.
     */
    readonly format: (content: readonly (FileChild | TableRow)[]) => readonly Element[];
    /**
     * Adds a comment to the document's comments. It is on what the body has between a `w:commentRangeStart` and a
     * `w:commentRangeEnd` with its id, and after that end the body needs a run with a `w:commentReference` with the id.
     *
     * @returns The comment's id
     */
    readonly addComment: (comment: CommentContent) => number;
    /** Writes the document. Parts that nothing changed keep their bytes. It can only be saved once */
    readonly save: <T extends OutputType>(outputType: T) => Promise<OutputByType[T]>;
};

/**
 * Opens an existing document, to read its body or change it in place and save it. `docx/editor` is built on it, and
 * is what to read and edit documents with. This is for what it doesn't do.
 *
 * @param data - The document, in any of the forms `patchDocument` takes it in
 * @param options - The lists that the content put in the document uses, as a `Document`'s `numbering` gives them
 * @throws If the file isn't a Word document
 *
 * @publicApi
 */
export const openDocumentPackage = async (
    data: InputDataType,
    { numbering }: Pick<PackageContentOptions, "numbering"> = {},
): Promise<DocumentPackage> => {
    const openedPackage = openPackage(await loadZip(data), { numbering });
    const { parts, helpers } = openedPackage;
    const childOf = (element: Element | undefined, name: string): Element | undefined =>
        element?.elements?.find((child) => child.name === name);

    const body = childOf(childOf(parts.get(DOCUMENT_PATH), "w:document"), "w:body");
    if (!body) {
        throw new Error(`The file isn't a Word document docx can open: it has no body in ${DOCUMENT_PATH}`);
    }

    const context = helpers.createContext(DOCUMENT_PATH);
    // Each only searches the document once it's needed, as reading a document needs neither
    let prepareContent: ReturnType<typeof openedPackage.prepareContentFor> | undefined;
    let nextCommentId: (() => number) | undefined;
    const comments = new Map<number, CommentContent>();
    let isSaved = false;

    return {
        body,
        styles: childOf(parts.get(STYLES_PATH), "w:styles"),
        format: (content) => formatChildren(content, context, (prepareContent ??= openedPackage.prepareContentFor(DOCUMENT_PATH))),
        addComment: (comment) => {
            nextCommentId ??= commentIdsAfter(parts);
            const id = nextCommentId();
            // eslint-disable-next-line functional/immutable-data
            comments.set(id, comment);
            return id;
        },
        // eslint-disable-next-line require-await -- so that saving can wait for something later without breaking those who call it
        save: async (outputType) => {
            // Saving adds what the content refers to, which would be in the document twice
            if (isSaved) {
                throw new Error("The document has already been saved. Open it again to save it with more changes");
            }
            isSaved = true;
            if (comments.size > 0) {
                writeComments(comments, parts, helpers);
            }
            openedPackage.writeReferences();
            return zipOutput(openedPackage.toZip(), outputType, DOCX);
        },
    };
};
