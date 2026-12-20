/**
 * Text module for WordprocessingML run content.
 *
 * This module provides the Text class for text content within runs.
 *
 * @module
 */
import { SpaceType } from "@file/shared";
import { XmlComponent } from "@file/xml-components";

import { createBreak } from "../break";
import { TextAttributes } from "../text-attributes";

// <xsd:complexType name="CT_Text">
//     <xsd:simpleContent>
//         <xsd:extension base="s:ST_String">
//             <xsd:attribute ref="xml:space" use="optional" />
//         </xsd:extension>
//     </xsd:simpleContent>
// </xsd:complexType>

/**
 * Options for creating a Text element.
 */
type ITextOptions = {
    /** How whitespace should be handled */
    readonly space?: (typeof SpaceType)[keyof typeof SpaceType];
    /** The text content */
    readonly text?: string;
};

/**
 * Represents a text element within a run.
 *
 * Text is the container for actual character content in a Word document.
 * It corresponds to the `<w:t>` element.
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_Text">
 *   <xsd:simpleContent>
 *     <xsd:extension base="s:ST_String">
 *       <xsd:attribute ref="xml:space" use="optional"/>
 *     </xsd:extension>
 *   </xsd:simpleContent>
 * </xsd:complexType>
 * ```
 */
export class Text extends XmlComponent {
    public constructor(options: string | ITextOptions) {
        super("w:t");

        if (typeof options === "string") {
            this.root.push(new TextAttributes({ space: SpaceType.PRESERVE }));
            this.root.push(options);
        } else {
            this.root.push(new TextAttributes({ space: options.space ?? SpaceType.DEFAULT }));
            this.root.push(options.text);
        }
    }
}

// A Windows line ending (\r\n) is one line ending. \v is the character Word writes for a manual line break (Shift+Enter)
// when it gives the text of a document, and isn't allowed in XML, so it would be dropped rather than written
const LINE_ENDING = /\r\n?|[\n\v]/;

/**
 * Writes a string as text with a `<w:br/>` at each line ending in it, \r\n, \r, \n or \v.
 *
 * Word shows a line ending written in `<w:t>` as a space, so a string of several lines would be written on one. Each
 * line is written with `write`, and a line that is empty, such as between two line endings, writes no text, only its
 * break. A string with no line ending in it is written as one text, even when empty.
 *
 * @param text - The string to write
 * @param write - Writes a line of the string, such as in a `<w:t>` or a `<w:delText>`
 * @returns The text and breaks, in order
 */
export const textWithBreaks = (text: string, write: (line: string) => XmlComponent): readonly XmlComponent[] => {
    const lines = text.split(LINE_ENDING);
    return lines.length === 1
        ? [write(text)]
        : lines.flatMap((line, index) => [...(index > 0 ? [createBreak()] : []), ...(line === "" ? [] : [write(line)])]);
};
