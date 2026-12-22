/**
 * Reads and edits existing documents, such as a contract saved from Word.
 *
 * `readDocument` gives a document's paragraphs and tables as plain data, each with an address. `editDocument` makes
 * changes at those addresses: replacing text, inserting docx's own content, removing paragraphs, tables and rows, and
 * putting comments on text. Everything else in the document stays as it was. To fill in the placeholders of a template,
 * use docx's `patchDocument`.
 *
 * @module
 *
 * @example
 * ```typescript
 * import { Paragraph } from "docx";
 * import { editDocument, readDocument } from "docx/editor";
 *
 * const { blocks } = await readDocument(contract);
 *
 * const edited = await editDocument({
 *   outputType: "nodebuffer",
 *   data: contract,
 *   edits: [
 *     { type: "replaceText", at: "p12", find: "30 days", replacement: "60 days" },
 *     { type: "insertAfter", at: "p12", children: [new Paragraph("Late payments bear interest.")] },
 *   ],
 * });
 * ```
 */
export * from "./edit-document";
export {
    type CellBlock,
    type DocumentBlock,
    type DocumentContent,
    type ParagraphBlock,
    type RowBlock,
    type TableBlock,
    readDocument,
} from "./read-document";
