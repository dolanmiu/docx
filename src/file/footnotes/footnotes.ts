/**
 * Footnotes module for WordprocessingML documents.
 *
 * This module manages the collection of footnotes in a document, including
 * separator and continuation separator footnotes that appear by default.
 *
 * Reference: http://officeopenxml.com/WPfootnotes.php
 *
 * @module
 */
import { fillPartPageNumbers } from "@file/document/body/page-numbers";
import { type IContext, type IXmlableObject, XmlComponent } from "@file/xml-components";

import { LineRuleType, Paragraph } from "../paragraph";
import { Footnote, FootnoteType } from "./footnote/footnote";
import { ContinuationSeperatorRun } from "./footnote/run/continuation-seperator-run";
import type { NoteContent, NoteReferenceOptions } from "./footnote/run/reference-run";
import { SeperatorRun } from "./footnote/run/seperator-run";
import { FootnotesAttributes } from "./footnotes-attributes";
import { separatorIdsBeside } from "./separator-ids";

/**
 * Represents the footnotes collection in a WordprocessingML document.
 *
 * FootNotes manages all footnotes in a document and automatically creates
 * the required separator and continuation separator footnotes. These special
 * footnotes define the line that separates body text from footnotes and the
 * line used when footnotes continue across pages.
 *
 * Reference: http://officeopenxml.com/WPfootnotes.php
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_Footnotes">
 *   <xsd:sequence maxOccurs="unbounded">
 *     <xsd:element name="footnote" type="CT_FtnEdn" minOccurs="0"/>
 *   </xsd:sequence>
 * </xsd:complexType>
 * ```
 *
 * @example
 * ```typescript
 * // FootNotes is typically managed internally by the Document class
 * // Users create footnotes through the Document API
 * const doc = new Document({
 *   sections: [{
 *     children: [
 *       new Paragraph({
 *         children: [
 *           new TextRun("Text with footnote"),
 *           new FootnoteReferenceRun(1),
 *         ],
 *       }),
 *     ],
 *     footnotes: {
 *       1: {
 *         children: [new Paragraph("Footnote content")],
 *       },
 *     },
 *   }],
 * });
 * ```
 */
export class FootNotes extends XmlComponent {
    // The footnotes that reference runs bring with them, by their runs, with the ids they are given
    private readonly ownNotes = new Map<object, number>();
    // The highest id of the footnotes, so the one after it is free
    private highestId = 0;

    /**
     * @param noteIds - The ids of the footnotes to be added, which the separators don't take
     */
    public constructor(noteIds: readonly number[] = []) {
        super("w:footnotes");

        const [separatorId, continuationSeparatorId] = separatorIdsBeside(noteIds);

        this.root.push(
            new FootnotesAttributes({
                wpc: "http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas",
                mc: "http://schemas.openxmlformats.org/markup-compatibility/2006",
                o: "urn:schemas-microsoft-com:office:office",
                r: "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
                m: "http://schemas.openxmlformats.org/officeDocument/2006/math",
                v: "urn:schemas-microsoft-com:vml",
                wp14: "http://schemas.microsoft.com/office/word/2010/wordprocessingDrawing",
                wp: "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing",
                w10: "urn:schemas-microsoft-com:office:word",
                w: "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
                w14: "http://schemas.microsoft.com/office/word/2010/wordml",
                w15: "http://schemas.microsoft.com/office/word/2012/wordml",
                wpg: "http://schemas.microsoft.com/office/word/2010/wordprocessingGroup",
                wpi: "http://schemas.microsoft.com/office/word/2010/wordprocessingInk",
                wne: "http://schemas.microsoft.com/office/word/2006/wordml",
                wps: "http://schemas.microsoft.com/office/word/2010/wordprocessingShape",
                Ignorable: "w14 w15 wp14",
            }),
        );

        const begin = new Footnote({
            id: separatorId,
            type: FootnoteType.SEPERATOR,
            children: [
                new Paragraph({
                    spacing: {
                        after: 0,
                        line: 240,
                        lineRule: LineRuleType.AUTO,
                    },
                    children: [new SeperatorRun()],
                }),
            ],
        });

        this.root.push(begin);

        const spacing = new Footnote({
            id: continuationSeparatorId,
            type: FootnoteType.CONTINUATION_SEPERATOR,
            children: [
                new Paragraph({
                    spacing: {
                        after: 0,
                        line: 240,
                        lineRule: LineRuleType.AUTO,
                    },
                    children: [new ContinuationSeperatorRun()],
                }),
            ],
        });

        this.root.push(spacing);
    }

    /**
     * Creates and adds a new footnote to the collection.
     *
     * @param id - Unique numeric identifier for the footnote
     * @param paragraph - The paragraphs and tables that make up the footnote content
     * @param customMark - The mark at its start, in place of its number
     */
    public createFootNote(id: number, paragraph: NoteContent["children"], customMark?: string): void {
        const footnote = new Footnote({
            id: id,
            children: paragraph,
            customMark,
        });

        this.root.push(footnote);
        if (Number.isFinite(id)) {
            // eslint-disable-next-line functional/immutable-data
            this.highestId = Math.max(this.highestId, Math.floor(id));
        }
    }

    /**
     * The id of the footnote that a reference run brings with it, which is added to the footnotes the first time the
     * run is written, with an id no other footnote has. Word has footnotes only in a document's body, so a run written
     * anywhere else, such as in a header, has none, and its footnote isn't added.
     *
     * @internal
     * @param reference - The run, which has the same footnote each time it is written
     * @param footnote - The footnote's content
     * @param context - The context the run is written in
     * @returns The footnote's id, or undefined outside the document's body
     */
    public idOf(reference: object, footnote: NoteReferenceOptions, context: IContext): number | undefined {
        if (context.viewWrapper !== context.file.Document) {
            return undefined;
        }
        const existing = this.ownNotes.get(reference);
        if (existing !== undefined) {
            return existing;
        }
        const id = this.highestId + 1;
        this.createFootNote(id, footnote.children, footnote.customMark);
        // eslint-disable-next-line functional/immutable-data
        this.ownNotes.set(reference, id);
        return id;
    }

    /**
     * Formats the footnotes, with the page numbers worked out for their document written into their fields, when the
     * document's body is written with an estimate of its pages.
     */
    public override prepForXml(context: IContext): IXmlableObject | undefined {
        const xml = super.prepForXml(context);
        fillPartPageNumbers(xml, context);
        return xml;
    }
}
