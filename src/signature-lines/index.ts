/**
 * Signature lines for docx documents: a line for someone to sign the document on with a digital signature, as Word's
 * Insert > Signature Line makes one.
 *
 * Signature lines come with the `docx` package, from `docx/signature-lines`. Everything else, such as the document and
 * its paragraphs, comes from `docx`.
 *
 * @module
 *
 * @example
 * ```typescript
 * import { Document, Packer, Paragraph } from "docx";
 * import { SignatureLine } from "docx/signature-lines";
 *
 * const doc = new Document({
 *   sections: [
 *     {
 *       children: [
 *         new Paragraph({
 *           children: [new SignatureLine({ signer: "Jane Doe", signerTitle: "Chief Executive Officer" })],
 *         }),
 *       ],
 *     },
 *   ],
 * });
 *
 * const buffer = await Packer.toBuffer(doc);
 * ```
 */
export * from "./signature-line";
