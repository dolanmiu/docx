/**
 * Textbox module for WordprocessingML documents.
 *
 * This module provides support for text boxes using VML shapes. Textboxes allow for
 * creating floating text containers with custom positioning and styling.
 *
 * @module
 */
import { FileChild } from "@file/file-child";
import { type IParagraphOptions, Paragraph, ParagraphProperties } from "@file/paragraph";
import type { Table } from "@file/table";
import { BuilderElement, type IContext, type IXmlableObject, type XmlComponent, elementOf } from "@file/xml-components";
import { uniqueId } from "@util/convenience-functions";

import { createPictElement } from "./pict-element/pict-element";
import { type VmlShapeStyle, createShape } from "./shape/shape";

/**
 * Options for creating a Textbox.
 *
 * Extends paragraph options while replacing the style property with VML shape styling,
 * and the text and children with what is inside the textbox.
 *
 * @property style - VML shape style properties for positioning and sizing
 * @property text - Simple text content for the textbox
 * @property children - The paragraphs and tables inside the textbox
 */
type ITextboxOptions = Omit<IParagraphOptions, "style" | "text" | "children"> & {
    /** VML shape style properties for the textbox (positioning, sizing, wrapping, etc.) */
    readonly style?: VmlShapeStyle;
    /** Simple text content for the textbox. Creates a single paragraph inside it, before the children */
    readonly text?: string;
    /** The paragraphs and tables inside the textbox */
    readonly children?: readonly (Paragraph | Table)[];
};

/**
 * Represents a textbox in a WordprocessingML document.
 *
 * A Textbox creates a floating text container using VML shapes that can be positioned
 * anywhere on the page. Unlike regular paragraphs, textboxes support absolute positioning,
 * custom dimensions, and text wrapping control.
 *
 * A standalone textbox is a paragraph with a run containing a picture element (w:pict)
 * with a VML shape (v:shape) that contains a VML textbox (v:textbox) with the actual content.
 * As a child of a paragraph or hyperlink, or of a paragraph patch, the textbox is written
 * as a run and its own paragraph options, such as alignment, are ignored.
 *
 * @publicApi
 *
 * ## XSD Schema
 * The Textbox combines multiple OOXML elements:
 * - w:p (paragraph container for a standalone textbox)
 * - w:r (run containing the picture)
 * - w:pict (picture element containing VML)
 * - v:shape (VML shape with styling)
 * - v:textbox (VML textbox content container)
 * - w:txbxContent (WordprocessingML textbox content)
 *
 * @example
 * ```typescript
 * // Simple textbox with text
 * new Textbox({
 *   children: [new Paragraph("Hello World")],
 *   style: {
 *     width: "3in",
 *     height: "1in"
 *   }
 * });
 *
 * // Positioned textbox with wrapping
 * new Textbox({
 *   children: [
 *     new Paragraph({
 *       children: [
 *         new TextRun({ text: "Floating Text", bold: true }),
 *         new TextRun({ text: " in a textbox", break: 1 })
 *       ]
 *     })
 *   ],
 *   style: {
 *     width: "2.5in",
 *     height: "1.5in",
 *     position: "absolute",
 *     left: "1in",
 *     top: "2in",
 *     wrapStyle: "square"
 *   }
 * });
 *
 * // Textbox in a paragraph, after its text
 * new Paragraph({
 *   children: [
 *     new TextRun("See the note: "),
 *     new Textbox({
 *       children: [new Paragraph("A note")],
 *       style: { width: "2in", height: "auto" }
 *     })
 *   ]
 * });
 * ```
 */
export class Textbox extends FileChild {
    private readonly run: XmlComponent;

    public constructor({ style, text, children = [], ...rest }: ITextboxOptions) {
        super("w:p");
        this.root.push(new ParagraphProperties(rest));

        // The schema only allows the picture in a run
        this.run = new BuilderElement({
            name: "w:r",
            children: [
                createPictElement({
                    shape: createShape({
                        // As in a paragraph, the text comes before the children
                        children: text ? [new Paragraph(text), ...children] : children,
                        id: uniqueId(),
                        style: style,
                    }),
                }),
            ],
        });
        this.root.push(this.run);
    }

    public prepForXml(context: IContext): IXmlableObject | undefined {
        // Both w:p and w:hyperlink take EG_PContent, which allows a run but no paragraph.
        // Checking the element name also works for parents from another copy of docx.
        const parent = elementOf(context.stack[context.stack.length - 1]);
        return parent === "w:p" || parent === "w:hyperlink" ? this.run.prepForXml(context) : super.prepForXml(context);
    }
}
