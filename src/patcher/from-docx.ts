/**
 * Document patching module for modifying existing .docx files.
 *
 * This module provides functionality to patch existing Word documents by replacing
 * placeholder text with new content while preserving the original document structure.
 *
 * @module
 */
import type { Stream } from "stream";

import type { ICustomPropertyOptions } from "@file/custom-properties";
import type { ISectionPropertiesOptions } from "@file/document/body/section-properties/section-properties";
import type { FileChild } from "@file/file-child";
import type { NoteContent } from "@file/footnotes";
import type { INumberingOptions } from "@file/numbering";
import { Bookmark, ConcreteHyperlink, ExternalHyperlink, type ParagraphChild } from "@file/paragraph";
import { externalHyperlinkTarget } from "@file/paragraph/links/external-hyperlink-target";
import { TargetModeType } from "@file/relationships/relationship/relationship";
import { uniqueId } from "@util/convenience-functions";
import type { OutputByType, OutputType } from "@util/output-type";
import { isRelationshipsPath } from "@util/package-paths";
import type { XmlElement as Element } from "@util/xml";
import { zipOutput } from "@util/zip";

import { type PatchDocumentComment, patchComments } from "./comments";
import { type PatchDocumentProperties, patchCoreProperties } from "./core-properties";
import { patchCustomProperties } from "./custom-properties";
import { type RelationshipAddition, openPackage } from "./document-package";
import { type DrawingPatch, patchDrawings } from "./drawing-patch";
import { type ZipArchive, loadZip } from "./load-zip";
import { type TemplatePageNumberEstimator, fillTemplatePageNumbers } from "./page-numbers";
import { PatchType } from "./patch-type";
import { replacer } from "./replacer";
import { patchTableRows } from "./table-rows";
import type { ParagraphTexts } from "./traverser";
import { trimPlaceholders as trimPlaceholdersIn } from "./trim-placeholders";
import { checkPlaceholderDelimiters } from "./util";

/**
 * Supported input data types for document patching.
 *
 * The patcher can accept documents in various formats including buffers,
 * arrays, and streams, such as `fs.createReadStream`'s or `Packer.toStream`'s.
 */
export type InputDataType = Buffer | string | number[] | Uint8Array | ArrayBuffer | Blob | NodeJS.ReadableStream | Stream | ZipArchive;

export { PatchType } from "./patch-type";
export { DrawingPatch } from "./drawing-patch";
export type { TemplateDrawing, TemplatePackage, TemplatePart } from "./drawing-patch";
export { ImagePatch } from "./image-patch";
export type { ImagePatchOptions, ImagePatchTransformation } from "./image-patch";
export type { PatchedTemplate, TemplatePageNumberEstimator } from "./page-numbers";
export type { PatchDocumentProperties } from "./core-properties";
export type { PatchDocumentComment } from "./comments";

/**
 * Patch definition for paragraph-level replacement.
 *
 * Replaces placeholder text with inline content (runs, hyperlinks, etc.)
 * while preserving the surrounding paragraph structure.
 */
type ParagraphPatch = {
    /** Indicates this is a paragraph-level patch */
    readonly type: typeof PatchType.PARAGRAPH;
    /** Content to insert (runs, hyperlinks, images, etc.) */
    readonly children: readonly ParagraphChild[];
};

/**
 * Patch definition for document-level replacement.
 *
 * Replaces placeholder text with block-level content (entire paragraphs, tables, etc.).
 */
type FilePatch = {
    /** Indicates this is a document-level patch */
    readonly type: typeof PatchType.DOCUMENT;
    /** Content to insert (paragraphs, tables, etc.) */
    readonly children: readonly FileChild[];
};

/**
 * Union type representing all patch types.
 */
export type IPatch = ParagraphPatch | FilePatch;

/**
 * Patch definition that repeats the rows of a table in the template, once for each row of data, so a table can be
 * designed in Word and filled in with any number of rows.
 *
 * The rows it repeats are those that hold its fields: placeholders made of the patch's key, a dot and the field's name,
 * such as `{{items.name}}` and `{{items.price}}` for the patch `items`. Each copy's fields are patched with a row's
 * patches, by their field's name, and the other rows of the table, such as its header, are kept as they are. Rows next
 * to each other are repeated together, such as a row for an item and a row for its notes.
 *
 * A field that a row has no patch for is left empty. With no rows, the rows are removed, and so is a table left with
 * none. The other patches are applied after the rows are repeated, so a placeholder of theirs in a repeated row, such as
 * `{{currency}}`, is patched in every copy.
 *
 * @example
 * ```typescript
 * const text = (value: string): IPatch => ({ type: PatchType.PARAGRAPH, children: [new TextRun(value)] });
 *
 * await patchDocument({
 *   outputType: "nodebuffer",
 *   data: template,
 *   patches: {
 *     items: {
 *       type: PatchType.TABLE_ROWS,
 *       rows: [
 *         { name: text("Apples"), price: text("1.20") },
 *         { name: text("Pears"), price: text("0.90") },
 *       ],
 *     },
 *   },
 * });
 * ```
 *
 * @publicApi
 */
export type TableRowsPatch = {
    /** Indicates this patch repeats the rows of a table */
    readonly type: typeof PatchType.TABLE_ROWS;
    /**
     * The patches for each copy of the rows, by the name of the field they patch, such as `name` for `{{items.name}}`.
     * A field's patch can repeat rows of a table in the copy in turn, whose fields are then such as
     * `{{items.parts.name}}`. When those fields are in the copy's own row, rather than in a table in it, the row is
     * repeated for each part, with its item's fields, and an item without parts has no row
     */
    readonly rows: readonly Readonly<Record<string, IPatch | TableRowsPatch | undefined>>[];
};

/**
 * Patch definition that replaces the placeholder's paragraph with content in sections of its own, such as a wide table
 * on landscape pages, so a template needn't have a section break for each change of layout. The placeholder must be
 * in one of the body's own paragraphs, rather than in a table, a text box or a content control that holds paragraphs,
 * as a section can only end in one of those. As with a document patch, the whole paragraph is replaced, with any link
 * or content control in it.
 *
 * Each section starts from the template's section the placeholder is in, and its `properties` change only what they
 * give: `{ page: { size: { orientation: PageOrientation.LANDSCAPE } } }` turns the template's paper, and its margins,
 * headers and footers are kept. A section without properties is laid out as the template's section is, and the first
 * or last section without them simply carries on the template's content before or after the placeholder.
 *
 * The template's content before the placeholder ends its section with a copy of the template's section properties, and
 * the content after the placeholder carries on in the template's section, as when section breaks are put around the
 * content in Word. Only the first piece of the template's section numbers its pages from where the template's do and
 * has a first page of its own (`titlePage`), unless a section's properties say otherwise.
 *
 * @example
 * ```typescript
 * await patchDocument({
 *   outputType: "nodebuffer",
 *   data: template,
 *   patches: {
 *     body: {
 *       type: PatchType.SECTIONS,
 *       sections: [
 *         { children: [new Paragraph("The results are in the table below.")] },
 *         { properties: { page: { size: { orientation: PageOrientation.LANDSCAPE } } }, children: [wideTable] },
 *         { children: [new Paragraph("Back on portrait pages.")] },
 *       ],
 *     },
 *   },
 * });
 * ```
 *
 * @publicApi
 */
export type SectionsPatch = {
    /** Indicates this patch puts its content in sections of its own */
    readonly type: typeof PatchType.SECTIONS;
    /** The sections, in the order they go in the document */
    readonly sections: readonly {
        /**
         * What the section changes in the template's section, as a `Document` section's `properties` give it, but
         * for its headers and footers, which are the template's
         */
        readonly properties?: Omit<ISectionPropertiesOptions, "headerWrapperGroup" | "footerWrapperGroup">;
        /** Content to insert (paragraphs, tables, etc.) */
        readonly children: readonly FileChild[];
    }[];
};

/**
 * Output format types for patched documents.
 */
export type PatchDocumentOutputType = OutputType;

/**
 * Options for patching a document.
 *
 * @property outputType - Desired output format (buffer, blob, string, etc.)
 * @property data - The input document to patch
 * @property patches - Map of placeholder keys to patch definitions
 * @property keepOriginalStyles - Whether to preserve original text formatting
 * @property placeholderDelimiters - Custom delimiter characters for placeholders
 * @property recursive - Whether to replace every occurrence of a placeholder in a paragraph, rather than only the first
 * @property trimPlaceholders - Whether to patch a placeholder with spaces inside its delimiters, such as `{{ name }}`
 * @property footnotes - The footnotes that patches refer to with a `FootnoteReferenceRun`
 * @property endnotes - The endnotes that patches refer to with an `EndnoteReferenceRun`
 * @property numbering - The lists that the paragraphs in patches use, by their references
 * @property pageNumbers - Works out the page each bookmark is on, to write the page numbers of page references
 * @property properties - The document's properties to set, such as its title
 * @property customProperties - The document's custom properties to set, as a `Document`'s `customProperties` give them
 * @property comments - The comments to put on text in the document
 */
export type PatchDocumentOptions<T extends PatchDocumentOutputType = PatchDocumentOutputType> = {
    /** Output format type */
    readonly outputType: T;
    /** Input document data */
    readonly data: InputDataType;
    /**
     * Mapping of placeholder keys to patch content, to a {@link TableRowsPatch} that repeats the rows of a table, to a
     * {@link SectionsPatch} that puts content in sections of its own, or to a {@link DrawingPatch}, such as an
     * {@link ImagePatch} or `docx/charts`' `ChartDataPatch`, for a drawing whose alt text holds the placeholder
     */
    readonly patches: Readonly<Record<string, IPatch | TableRowsPatch | SectionsPatch | DrawingPatch>>;
    /** Preserve original formatting of replaced text (default: true) */
    readonly keepOriginalStyles?: boolean;
    /** Custom placeholder delimiters (default: {{ and }}) */
    readonly placeholderDelimiters?: Readonly<{
        readonly start: string;
        readonly end: string;
    }>;
    /** Replace every occurrence of a placeholder in a paragraph, rather than only the first (default: true) */
    readonly recursive?: boolean;
    /**
     * Patch a placeholder with spaces inside its delimiters, such as `{{ name }}` or `{{name }}`, as if it had none, so a
     * template's placeholders needn't be typed exactly. Spaces inside the key itself, such as in `{{first name}}`, are
     * still part of it. Only the placeholders of patches lose their spaces (default: false)
     */
    readonly trimPlaceholders?: boolean;
    /**
     * The footnotes that patches refer to, by the id given to their `FootnoteReferenceRun`s, as in a `Document`. Each
     * reference a patch inserts gets a footnote of its own, with an id that none of the document's footnotes have
     */
    readonly footnotes?: Readonly<Record<string, NoteContent>>;
    /** The endnotes that patches refer to, by the id given to their `EndnoteReferenceRun`s, as with footnotes */
    readonly endnotes?: Readonly<Record<string, NoteContent>>;
    /**
     * The lists that the paragraphs in patches use, as in a `Document`. A paragraph is put in one with
     * `numbering: { reference, level }`. Each list that patches use is added to the document's numbering, with ids that
     * none of the template's lists have, and so is the bullet list of `bullet` paragraphs
     */
    readonly numbering?: INumberingOptions;
    /**
     * Works out the page each bookmark of the patched document is on, and how many pages it has, so the page numbers of
     * its tables of contents and page references, and its numbers of pages, are written with it, rather than left as they
     * were in the template. Give it `estimatePageNumbers` from `docx/layout`. See {@link TemplatePageNumberEstimator}
     */
    readonly pageNumbers?: TemplatePageNumberEstimator;
    /**
     * The document's properties to set, such as its title, tags (`keywords`) and comments (`description`), which Word
     * shows in File > Info. They replace the template's, and the template's other properties are kept
     */
    readonly properties?: PatchDocumentProperties;
    /**
     * The document's custom properties to set, as a `Document`'s `customProperties` give them, which Word shows in
     * File > Properties > Custom. Each value is text. A property with a name the template's has, compared without regard
     * to case as Word compares them, replaces it, and the template's other custom properties are kept
     */
    readonly customProperties?: readonly ICustomPropertyOptions[];
    /**
     * The comments to put on text in the document, as Word's New Comment puts one on the text that is selected, so a
     * document needs no placeholders to be commented on. Each place the document's body has a comment's text gets a
     * comment of its own, with an id that none of the document's comments have, and the document's own comments are
     * kept. The text is found once the patches are applied, so a comment can be on text that a patch inserted. See
     * {@link PatchDocumentComment}
     */
    readonly comments?: readonly PatchDocumentComment[];
};

/**
 * Throws if a patch, or a patch for a field of one of its rows, isn't one `patchDocument` can apply, such as a patch
 * from JavaScript without its children.
 *
 * @param key - The patch's key, such as "items", or for a field of a row, such as "items.name"
 * @param inTableRow - Whether the patch is for a field of a row, where a drawing patch can't be
 */
const assertValidPatch = (
    key: string,
    patch: IPatch | TableRowsPatch | SectionsPatch | DrawingPatch,
    { inTableRow }: { readonly inTableRow: boolean },
): void => {
    if (patch?.type === PatchType.SECTIONS && !inTableRow && Array.isArray(patch.sections)) {
        if (
            !(patch.sections as readonly unknown[]).every((section) =>
                Array.isArray((section as { readonly children?: unknown })?.children),
            )
        ) {
            throw new Error(`Invalid patch "${key}". Expected each of its sections to be { properties?, children: [...] }`);
        }
        return;
    }

    if (patch?.type === PatchType.TABLE_ROWS && Array.isArray(patch.rows)) {
        for (const row of patch.rows as readonly unknown[]) {
            if (typeof row !== "object" || row === null) {
                throw new Error(`Invalid patch "${key}". Expected each of its rows to be an object of patches, by the name of their field`);
            }
            for (const [field, fieldPatch] of Object.entries(row as TableRowsPatch["rows"][number])) {
                // A field without a patch is left empty
                if (fieldPatch !== undefined) {
                    assertValidPatch(`${key}.${field}`, fieldPatch, { inTableRow: true });
                }
            }
        }
        return;
    }

    const valid =
        patch?.type === PatchType.DRAWING
            ? !inTableRow && typeof patch.patch === "function"
            : patch?.type !== PatchType.TABLE_ROWS && patch?.type !== PatchType.SECTIONS && Array.isArray(patch?.children);
    if (!valid) {
        const others = inTableRow
            ? "or { type: PatchType.TABLE_ROWS, rows: [...] }"
            : "{ type: PatchType.TABLE_ROWS, rows: [...] }, { type: PatchType.SECTIONS, sections: [...] }, or a drawing patch such as ImagePatch, or ChartDataPatch from docx/charts";
        throw new Error(`Invalid patch "${key}". Expected { type: PatchType.PARAGRAPH or PatchType.DOCUMENT, children: [...] }, ${others}`);
    }
};

/**
 * Patches an existing .docx document by replacing placeholders with new content.
 *
 * This function opens an existing Word document, searches for placeholder text
 * (e.g., {{name}}), and replaces it with the provided content while preserving
 * the original document structure and optionally the original formatting.
 *
 * @param options - Configuration options for patching
 * @returns A promise resolving to the patched document in the specified output format
 *
 * @example
 * ```typescript
 * // Patch with paragraph content
 * const buffer = await patchDocument({
 *   outputType: "nodebuffer",
 *   data: templateBuffer,
 *   patches: {
 *     name: {
 *       type: PatchType.PARAGRAPH,
 *       children: [new TextRun({ text: "John Doe", bold: true })],
 *     },
 *   },
 * });
 *
 * // Patch with custom delimiters
 * const buffer = await patchDocument({
 *   outputType: "nodebuffer",
 *   data: templateBuffer,
 *   patches: { ... },
 *   placeholderDelimiters: { start: "<<", end: ">>" },
 * });
 * ```
 *
 * @publicApi
 */
export const patchDocument = async <T extends PatchDocumentOutputType = PatchDocumentOutputType>({
    outputType,
    data,
    patches,
    keepOriginalStyles,
    placeholderDelimiters = { start: "{{", end: "}}" } as const,
    recursive = true,
    trimPlaceholders = false,
    footnotes,
    endnotes,
    numbering,
    pageNumbers,
    properties,
    customProperties,
    comments = [],
}: PatchDocumentOptions<T>): Promise<OutputByType[T]> => {
    const files = await loadZip(data);

    checkPlaceholderDelimiters(placeholderDelimiters);
    const { start, end } = placeholderDelimiters;

    for (const [key, patch] of Object.entries(patches)) {
        assertValidPatch(key, patch, { inTableRow: false });
    }

    const documentPackage = openPackage(files, { footnotes, endnotes, numbering });
    const { parts, binaryParts, file, helpers, prepareContentFor, addRelationship } = documentPackage;

    if (trimPlaceholders) {
        const keysWhere = (test: (type: string) => boolean): readonly string[] =>
            Object.entries(patches).flatMap(([key, patch]) => (test(patch.type) ? [key] : []));
        const keys = {
            delimiters: { start, end },
            // A patch without a type, from JavaScript, is a paragraph patch
            textKeys: new Set(keysWhere((type) => type !== PatchType.TABLE_ROWS && type !== PatchType.DRAWING)),
            tableRowsKeys: keysWhere((type) => type === PatchType.TABLE_ROWS),
            drawingKeys: new Set(keysWhere((type) => type === PatchType.DRAWING)),
        };
        for (const [key, json] of parts) {
            if (key.startsWith("word/") && !isRelationshipsPath(key)) {
                trimPlaceholdersIn(json, keys);
            }
        }
    }

    // Drawings whose alt text holds a placeholder, such as charts, are patched first, so their patches only see the
    // template's own drawings, and not those the other patches add
    patchDrawings(
        {
            parts,
            binaryParts,
            file,
            patches: Object.entries(patches).flatMap(([key, patch]) => (patch.type === PatchType.DRAWING ? [[key, patch] as const] : [])),
            delimiters: { start, end },
        },
        helpers.createContext,
    );

    const textPatches = Object.entries(patches).flatMap(([key, patch]) =>
        patch.type === PatchType.DRAWING ? [] : [[key, patch] as const],
    );
    // Rows of tables are repeated first, so the other patches fill their placeholders in every copy of a row
    const patchesInOrder = [
        ...textPatches.filter(([, patch]) => patch.type === PatchType.TABLE_ROWS),
        ...textPatches.filter(([, patch]) => patch.type !== PatchType.TABLE_ROWS),
    ];

    for (const [key, json] of [...parts]) {
        if (!key.startsWith("word/") || isRelationshipsPath(key)) {
            continue;
        }
        const context = helpers.createContext(key);
        const renumberIds = prepareContentFor(key);
        // Kept from one placeholder to the next, so the whole part isn't searched for each
        const texts: ParagraphTexts = new Map();

        // Patches a placeholder in an element of the part: its root, or a copy of the rows of a table that a patch repeats
        const patchPlaceholder = (element: Element, patchKey: string, patchValue: IPatch | TableRowsPatch | SectionsPatch): void => {
            if (patchValue.type === PatchType.TABLE_ROWS) {
                patchTableRows({
                    json: element,
                    key: patchKey,
                    patch: patchValue,
                    delimiters: { start, end },
                    patchPlaceholder,
                    renumberIds: (rows) => helpers.renumberCopiedTrackedChanges(helpers.renumberDrawings(rows)),
                });
                // The rows are repeated wherever they are in the element, so none of its texts are known any more
                // eslint-disable-next-line functional/immutable-data
                texts.clear();
                return;
            }

            if (patchValue.type === PatchType.SECTIONS) {
                // A section's content is paragraphs and tables, which write their own links and bookmarks
                replacer({ json: element, patch: patchValue, patchText: `${start}${patchKey}${end}`, context, renumberIds, texts });
                return;
            }

            // The relationships of the patch's hyperlinks, which the part only gets if the placeholder is in it
            const hyperlinkRelationships: RelationshipAddition[] = [];

            // TODO: mutates json. Make it immutable
            // The replacer patches every occurrence in one pass, and never searches the content it inserts,
            // so a patch that contains its own placeholder is fine
            // https://github.com/dolanmiu/docx/issues/2267
            const { didFindOccurrence } = replacer({
                json: element,
                patch: {
                    ...patchValue,
                    children: patchValue.children
                        // A bookmark is written as its start, its children and its end, as it is in a paragraph
                        .flatMap((child) => (child instanceof Bookmark ? child.writtenAs : [child]))
                        .map((child) => {
                            // We need to replace external hyperlinks with concrete hyperlinks
                            if (child instanceof ExternalHyperlink) {
                                const { target, anchor } = externalHyperlinkTarget(child.options.link);
                                // The full link goes with the split one, so pictures in the hyperlink can link to the
                                // address with its fragment
                                const concreteHyperlink = new ConcreteHyperlink(
                                    child.options.children,
                                    uniqueId(),
                                    anchor,
                                    child.options.link,
                                    child.options.tooltip,
                                );
                                // eslint-disable-next-line functional/immutable-data
                                hyperlinkRelationships.push({
                                    path: key,
                                    id: concreteHyperlink.linkId,
                                    type: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink",
                                    target,
                                    targetMode: TargetModeType.EXTERNAL,
                                });
                                return concreteHyperlink;
                            } else {
                                return child;
                            }
                        }),
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                } as any,
                patchText: `${start}${patchKey}${end}`,
                context,
                keepOriginalStyles,
                recursive,
                renumberIds,
                createTrackedChangeId: helpers.createTrackedChangeId,
                texts,
            });

            if (didFindOccurrence) {
                hyperlinkRelationships.forEach(addRelationship);
            }
        };

        for (const [patchKey, patchValue] of patchesInOrder) {
            patchPlaceholder(json, patchKey, patchValue);
        }
    }

    // The comments are put on their text once the patches are in, so they can be on text that a patch inserted
    patchComments(comments, parts, helpers);
    documentPackage.writeReferences();

    // The pages are worked out once everything is patched in
    if (pageNumbers) {
        await fillTemplatePageNumbers(parts, pageNumbers, binaryParts);
    }

    if (properties) {
        patchCoreProperties(parts, binaryParts, properties, helpers);
    }

    if (customProperties && customProperties.length > 0) {
        patchCustomProperties(parts, binaryParts, customProperties, helpers);
    }

    return zipOutput(documentPackage.toZip(), outputType, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
};
