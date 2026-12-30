/**
 * An existing .docx, opened to put docx's own content in, such as paragraphs and tables, and written again with what
 * the content needs: its relationships, pictures, lists, styles, notes, content types and ids no other content has.
 *
 * It doesn't decide where the content goes. `patchDocument` puts it where its placeholders are.
 *
 * @module
 */
import { type ImageReference, ImageReplacer } from "@export/packer/image-replacer";
import { xmlifyPackageParts } from "@export/packer/package-part-writer";
import { DocumentAttributeNamespaces } from "@file/document";
import type { IViewWrapper } from "@file/document-wrapper";
import type { File } from "@file/file";
import type { NoteContent } from "@file/footnotes";
import { Media } from "@file/media";
import { type INumberingOptions, Numbering } from "@file/numbering";
import { PackageParts } from "@file/package-part/package-part";
import type { RelationshipType, TargetModeType } from "@file/relationships/relationship/relationship";
import type { IContext } from "@file/xml-components";
import { isRelationshipsPath, pathIn, relationshipsPathOf, relativeTarget } from "@util/package-paths";
import { type XmlElement as Element, stringifyElement } from "@util/xml";
import { type ZipFileData, zipFiles } from "@util/zip";

import { bookmarkIdsAvoiding, findBookmarkIds } from "./bookmark-ids";
import { copyChartsIn } from "./chart-copies";
import { copyComments } from "./comment-copies";
import { commentIdsAfter } from "./comments";
import { appendContentType, appendContentTypeOverride } from "./content-types-manager";
import { readPart } from "./core-properties";
import { findDrawingIds, renumberDrawingsAvoiding } from "./drawing-ids";
import { renumberObjectsAvoiding } from "./embedded-object-ids";
import { findFitTextIds, renumberFitTextAvoiding } from "./fit-text-ids";
import { type NotesHelpers, type PatchNotes, patchNotes } from "./notes";
import { patchNumbering } from "./numbering";
import { appendRelationship, createRelationshipFile, documentPathOf, getNextRelationshipIndex } from "./relationship-manager";
import { patchStyles } from "./styles";
import { readThemeColors } from "./theme-colors";
import { findTrackedChanges, trackedChangeIdsAvoiding } from "./tracked-change-ids";
import { decodeUtf8, ignorableNameIn, toJson } from "./util";
import { removeShapeTypesIn } from "./vml-shape-types";

/**
 * A relationship to add to a part, such as to a hyperlink's address or a chart.
 */
export type RelationshipAddition = {
    /** The path of the part the relationship is from */
    readonly path: string;
    /** The relationship's id, without its "rId" */
    readonly id: string | number;
    readonly type: RelationshipType;
    readonly target: string;
    readonly targetMode?: (typeof TargetModeType)[keyof typeof TargetModeType];
};

/**
 * What the content put in a document refers to, by the ids and references it is written with.
 */
export type PackageContentOptions = {
    /** The footnotes that `FootnoteReferenceRun`s refer to, by their ids */
    readonly footnotes?: PatchNotes;
    /** The endnotes that `EndnoteReferenceRun`s refer to, by their ids */
    readonly endnotes?: PatchNotes;
    /** The lists that paragraphs are in, by their references */
    readonly numbering?: INumberingOptions;
};

/**
 * An existing document's package, whose parts are changed in place.
 */
// eslint-disable-next-line functional/no-mixed-types -- the parts are changed in place, and then written with its functions
export type OpenedPackage = {
    /** The document's XML parts, parsed, by their paths */
    readonly parts: Map<string, Element>;
    /** Its other parts, by their paths, such as its pictures and any XML in UTF-16, which is left as it is */
    readonly binaryParts: Map<string, Uint8Array>;
    /** What docx's content is written as part of, in place of a `Document` */
    readonly file: File;
    /** The helpers for writing content to parts of its own, such as comments */
    readonly helpers: NotesHelpers;
    /**
     * Creates a function that makes elements ready to put in a part, which each must go through once, just before it is
     * put there. It gives them ids nothing in the document has, and records the notes, lists and styles they use.
     */
    readonly prepareContentFor: (path: string) => (elements: readonly Element[], replaced?: Element) => readonly Element[];
    /**
     * Makes a copy of elements that are in the document, such as a row that is repeated, ready to put in it too. It gives
     * the drawings, embedded files and tracked changes in the copy ids nothing in the document has, and the copy
     * footnotes, endnotes and comments of its own, as Word can't open a document that refers to one more than once.
     */
    readonly prepareCopy: (elements: readonly Element[]) => readonly Element[];
    readonly addRelationship: (relationship: RelationshipAddition) => void;
    /**
     * Writes what the content put in the document refers to: its notes, lists, styles, pictures and relationships. It is
     * called once, when all the content is in.
     */
    readonly writeReferences: () => void;
    /** Zips the package. A part that nothing has changed keeps the bytes it was read from */
    readonly toZip: () => Uint8Array;
};

const imageReplacer = new ImageReplacer();
const UTF16LE = new Uint8Array([0xff, 0xfe]);
const UTF16BE = new Uint8Array([0xfe, 0xff]);

// The root elements of the parts content is put in, which are given the namespaces of docx's content
const CONTENT_PART_ROOTS: ReadonlySet<string> = new Set(["w:document", "w:hdr", "w:ftr", "w:footnotes", "w:endnotes", "w:comments"]);

const compareByteArrays = (a: Uint8Array, b: Uint8Array): boolean => {
    if (a.length !== b.length) {
        return false;
    }
    for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) {
            return false;
        }
    }
    return true;
};

/**
 * Gives the root of a part that content can be put in, such as the document, a header or the notes, the namespaces that
 * docx's content is written with. Other parts, such as the styles, are left as they are.
 */
const addNamespaces = (part: Element): void => {
    const root = part.elements?.find((element) => CONTENT_PART_ROOTS.has(element.name ?? ""));
    if (root?.attributes === undefined) {
        return;
    }
    // We could check all namespaces from Document, but we'll instead
    // check only those that may be used by our element types. VML (v) and Office's (o) are for legacy
    // shapes, such as text boxes and the embedded files of docx/embedded-files
    for (const ns of ["mc", "wp", "r", "w15", "m", "v", "o"] as const) {
        root.attributes[`xmlns:${ns}`] = DocumentAttributeNamespaces[ns];
    }
    const ignorable = ignorableNameIn(root.attributes);
    root.attributes[ignorable] = `${root.attributes[ignorable] || ""} w15`.trim();
};

/**
 * Opens a document's package.
 *
 * @param files - The files in the document's zip file, by their paths
 * @param options - What the content that will be put in the document refers to
 */
export const openPackage = (
    files: ReadonlyMap<string, Uint8Array>,
    { footnotes, endnotes, numbering = { config: [] } }: PackageContentOptions = {},
): OpenedPackage => {
    // Theme colors in the content are written with the hex color they come to in the document's theme
    const themeColors = readThemeColors(files);
    // The content types of parts that the content adds to the package, such as charts
    const contentTypeOverrides: { readonly contentType: string; readonly partName: string }[] = [];
    const addContentTypeOverride = (contentType: string, partName: string): void => {
        // eslint-disable-next-line functional/immutable-data
        contentTypeOverrides.push({ contentType, partName });
    };
    const packageParts = new PackageParts(
        { addOverride: addContentTypeOverride },
        // New parts and images take numbers the document's own parts, such as its charts and images, don't have
        new Set([...files.keys()].filter((path) => path.startsWith("word/")).map((path) => path.slice("word/".length))),
    );
    const file = {
        // Images are named as Word names them, image1.png and so on, after the document's own
        Media: new Media((extension) => packageParts.takePath("media", "image", extension)),
        // Paragraphs add the lists they use to it as they're written, as in a Document
        Numbering: new Numbering(numbering),
        Theme: themeColors && { Colors: themeColors },
        // The notes that reference runs bring with them are given to the notes patcher as they're written
        FootNotes: {
            View: { idOf: (reference: object, note: NoteContent, context: IContext) => carryNote("footnotes", reference, note, context) },
        },
        Endnotes: {
            View: { idOf: (reference: object, note: NoteContent, context: IContext) => carryNote("endnotes", reference, note, context) },
        },
        PackageParts: packageParts,
    } as unknown as File;

    const parts = new Map<string, Element>();
    const binaryParts = new Map<string, Uint8Array>();
    for (const [path, bytes] of files) {
        const startBytes = bytes.slice(0, 2);
        const isUtf16 = compareByteArrays(startBytes, UTF16LE) || compareByteArrays(startBytes, UTF16BE);
        // A relationships part is read whatever the case of its extension, so the relationships content adds go in it
        if (isUtf16 || (!path.endsWith(".xml") && !isRelationshipsPath(path))) {
            // eslint-disable-next-line functional/immutable-data
            binaryParts.set(path, bytes);
        } else {
            // eslint-disable-next-line functional/immutable-data
            parts.set(path, toJson(decodeUtf8(bytes)));
        }
    }
    const documentPath = documentPathOf(parts);
    // Each drawing of a chart that is added, such as in a repeated row, is given a chart of its own when the package is written
    const copyCharts = copyChartsIn({
        parts,
        binaryParts,
        takePath: (folder, name, extension) => packageParts.takePath(folder, name, extension),
    });
    // The parts that were parsed, whose bytes are kept for those that nothing changes
    const parsedPaths: ReadonlySet<string> = new Set(parts.keys());
    // The parts known to have changed, such as those content has been put in. A part can change without being here, such
    // as when a drawing patch changes it, so the others are compared with what was read
    const changedPaths = new Set<string>();
    const markChanged = (path: string): void => {
        // eslint-disable-next-line functional/immutable-data
        changedPaths.add(path);
    };

    // Bookmark ids must be unique within the document, so the bookmarks inserted are kept clear of the document's
    const bookmarkIds = bookmarkIdsAvoiding([...parts.values()].flatMap(findBookmarkIds));
    // So are the ids of tracked changes, and the names that pair the two sides of tracked moves
    const trackedChangeIds = trackedChangeIdsAvoiding([...parts.values()].flatMap(findTrackedChanges));
    // So are the ids of drawings, even in different parts, so the drawings inserted get ids no drawing has
    const renumberDrawings = renumberDrawingsAvoiding([...parts.values()].flatMap(findDrawingIds));
    // So are the ids of embedded files, as Word only opens the first of those that share one
    const renumberObjects = renumberObjectsAvoiding(parts);
    // Word fits runs next to each other with the same id together, so the runs inserted are kept clear of the document's
    const renumberFitText = renumberFitTextAvoiding([...parts.values()].flatMap(findFitTextIds));

    const relationshipAdditions: RelationshipAddition[] = [];
    const addRelationship = (relationship: RelationshipAddition): void => {
        // eslint-disable-next-line functional/immutable-data
        relationshipAdditions.push(relationship);
    };

    // Each part has one view wrapper, so content can tell which part it is written in, as notes are only in the body
    const viewWrappers = new Map<string, IViewWrapper>();
    const viewWrapperOf = (path: string): IViewWrapper => {
        const existing = viewWrappers.get(path);
        if (existing) {
            return existing;
        }
        const viewWrapper = {
            Relationships: {
                addRelationship: (
                    id: string | number,
                    type: RelationshipType,
                    target: string,
                    targetMode?: (typeof TargetModeType)[keyof typeof TargetModeType],
                ) => addRelationship({ path, id, type, target, targetMode }),
            },
        } as unknown as IViewWrapper;
        // eslint-disable-next-line functional/immutable-data
        viewWrappers.set(path, viewWrapper);
        return viewWrapper;
    };
    const createContext = (path: string): IContext => ({ file, viewWrapper: viewWrapperOf(path), stack: [] });

    // The styles that content uses, such as a heading's, are added once it and the notes are in, if the document lacks them
    const styles = patchStyles(parts, createContext);
    // The lists that content uses are written once it and the notes are in, with ids the document's lists don't have
    const lists = patchNumbering(file.Numbering, parts, { createContext, addContentTypeOverride });
    // The document is only searched for its comments' ids once one is needed
    let nextCommentId: (() => number) | undefined;
    const helpers: NotesHelpers = {
        createContext,
        addContentTypeOverride,
        markChanged,
        renumberBookmarks: bookmarkIds.renumber,
        renumberTrackedChanges: trackedChangeIds.renumber,
        renumberCopiedTrackedChanges: trackedChangeIds.renumberCopy,
        createTrackedChangeId: trackedChangeIds.createId,
        createCommentId: () => (nextCommentId ??= commentIdsAfter(parts))(),
        renumberDrawings,
        renumberObjects,
        renumberFitText,
        renumberLists: lists.renumber,
        useStyles: styles.use,
    };
    // The comments on copies of what is in the document are written once the copies are in, as are the notes they refer to
    const commentCopies = copyComments(parts, helpers);
    const prepareCopy: OpenedPackage["prepareCopy"] = (elements) =>
        commentCopies.copy(notes.copy(renumberObjects(trackedChangeIds.renumberCopy(renumberDrawings(elements)))));
    // The footnotes and endnotes that content refers to are written once it is in, one for each reference
    const notes = patchNotes({ footnotes, endnotes }, parts, { ...helpers, prepareCopy });
    // Word has notes only in a document's body, so a reference run with its own note is left out of other parts
    const carryNote = (kind: "footnotes" | "endnotes", reference: object, note: NoteContent, context: IContext): number | undefined =>
        context.viewWrapper === viewWrapperOf(documentPath) ? notes.carry(kind, reference, note) : undefined;

    const prepareContentFor: OpenedPackage["prepareContentFor"] = (path) => {
        // The VML shape types the part has, such as the picture frame embedded files are drawn in, aren't inserted again
        const removeShapeTypes = removeShapeTypesIn(parts.get(path)!);
        return (elements, replaced) => {
            markChanged(path);
            return styles.use(
                lists.renumber(
                    notes.renumber(
                        renumberFitText(
                            bookmarkIds.renumber(
                                trackedChangeIds.renumber(renumberDrawings(removeShapeTypes(elements)), replaced),
                                replaced,
                            ),
                        ),
                    ),
                ),
            );
        };
    };

    // A part's relationships part, which the package can name in other case than the part, and which is added if it has none
    const findOrAddRelationships = (path: string): Element => {
        const relationshipsPath = pathIn(relationshipsPathOf(path), parts);
        const relationships = parts.get(relationshipsPath) ?? createRelationshipFile();
        // eslint-disable-next-line functional/immutable-data
        parts.set(relationshipsPath, relationships);
        return relationships;
    };

    let hasMedia = false;

    const writePictures = (): void => {
        const additions: { readonly path: string; readonly images: readonly ImageReference[] }[] = [];
        // The pictures in the parts content was written into, which each have a view wrapper, are given their
        // relationships, wherever the parts are: the notes and comments, which a document can keep outside word/, as well
        // as the body, headers and footers
        for (const [path, part] of parts) {
            const images = viewWrappers.has(path) ? imageReplacer.getMediaData(JSON.stringify(part), file.Media) : [];
            if (images.length > 0) {
                // eslint-disable-next-line functional/immutable-data
                additions.push({ path, images });
            }
        }
        hasMedia = additions.length > 0;

        for (const { path, images } of additions) {
            const relationships = findOrAddRelationships(path);
            const index = getNextRelationshipIndex(relationships);
            const newJson = imageReplacer.replace(JSON.stringify(parts.get(path)), images, index);
            // eslint-disable-next-line functional/immutable-data
            parts.set(path, JSON.parse(newJson) as Element);

            images.forEach(({ fileName }, i) =>
                appendRelationship(
                    relationships,
                    index + i,
                    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image",
                    // The pictures are in word/media, so from a part in a folder of its own, such as comments a document
                    // keeps in word/annotations, they are in the folder above
                    relativeTarget(path, `word/media/${fileName}`),
                ),
            );
        }
    };

    const writeReferences = (): void => {
        // Content was put in a part in another order than it has there, so what was put in more than once is paired now
        for (const part of parts.values()) {
            bookmarkIds.pairInOrder(part);
            trackedChangeIds.pairInOrder(part);
        }
        // The notes first, as a note that is copied can have comments on it
        notes.write();
        commentCopies.write();
        lists.write();
        styles.write();
        writePictures();
        for (const { path, id, type, target, targetMode } of relationshipAdditions) {
            appendRelationship(findOrAddRelationships(path), id, type, target, targetMode);
        }
    };

    const writeContentTypes = (): void => {
        if (!hasMedia && contentTypeOverrides.length === 0) {
            return;
        }
        // Read as any part is, in UTF-16 too
        const contentTypes = readPart(parts, binaryParts, "[Content_Types].xml");
        if (!contentTypes) {
            throw new Error("Could not find content types file");
        }

        if (hasMedia) {
            appendContentType(contentTypes, "image/png", "png");
            appendContentType(contentTypes, "image/jpeg", "jpeg");
            appendContentType(contentTypes, "image/jpeg", "jpg");
            appendContentType(contentTypes, "image/bmp", "bmp");
            appendContentType(contentTypes, "image/gif", "gif");
            appendContentType(contentTypes, "image/svg+xml", "svg");
        }
        for (const { contentType, partName } of contentTypeOverrides) {
            appendContentTypeOverride(contentTypes, contentType, partName);
        }
    };

    /**
     * What a part is written as: the bytes it was read from, if it's still what they were parsed as, or else its XML. The
     * two can differ for a part that hasn't changed, as XML can be written in more than one way, such as `<a></a>` and
     * `<a/>`, so what is compared is what would be written of each.
     */
    const contentOf = (path: string, part: Element): ZipFileData => {
        if (!parsedPaths.has(path)) {
            return stringifyElement(part);
        }
        if (!changedPaths.has(path)) {
            const bytes = files.get(path)!;
            const text = decodeUtf8(bytes);
            const xml = stringifyElement(part);
            // Most parts are written as they were read, so few are parsed again
            if (xml === text || xml === stringifyElement(toJson(text))) {
                return bytes;
            }
        }
        addNamespaces(part);
        return stringifyElement(part);
    };

    const toZip = (): Uint8Array => {
        // The parts that content added to the package, such as charts, which add their own parts and content types as
        // they are written, such as a chart's workbook
        const addedParts = xmlifyPackageParts(file, undefined);
        writeContentTypes();
        copyCharts(new Map(addedParts.map(({ path, data }) => [path, data])));

        return zipFiles([
            ...[...parts].map(([path, part]) => [path, contentOf(path, part)] as const),
            ...binaryParts,
            ...file.Media.Array.map(({ data, fileName }) => [`word/media/${fileName}`, data] as const),
            ...addedParts.map(({ path, data }) => [path, data] as const),
        ]);
    };

    return { parts, binaryParts, file, helpers, prepareContentFor, prepareCopy, addRelationship, writeReferences, toZip };
};
