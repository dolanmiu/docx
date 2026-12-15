/**
 * The first paragraph of a footnote or endnote, which starts with the note's number.
 *
 * @module
 */
import { Paragraph } from "@file/paragraph";
import type { Run } from "@file/paragraph/run";
import type { Table } from "@file/table";
import { type BaseXmlComponent, type IContext, type IXmlableObject, XmlComponent, elementOf } from "@file/xml-components";

/**
 * The first paragraph of a footnote or endnote, written with the run that shows the note's number before its content.
 *
 * The run is added to what the paragraph is written as, rather than to the paragraph, so a paragraph in more than one
 * note, such as the notes of two documents, or two notes with the same content, has one number in each.
 *
 * @internal
 */
export class FirstNoteParagraph extends XmlComponent {
    /**
     * @param paragraph - The note's first paragraph, which may be from another copy of docx
     * @param mark - The run that shows the note's number
     */
    public constructor(
        private readonly paragraph: BaseXmlComponent,
        private readonly mark: Run,
    ) {
        super("w:p");
    }

    public override prepForXml(context: IContext): IXmlableObject | undefined {
        const content: unknown = this.paragraph.prepForXml(context)!["w:p"];
        // A paragraph is written as its properties and content, or, with neither, as an empty object
        const children: readonly IXmlableObject[] = Array.isArray(content) ? content : [];
        // The number goes after the paragraph's properties, as its first run
        const index = children.length > 0 && "w:pPr" in children[0] ? 1 : 0;
        return { "w:p": [...children.slice(0, index), this.mark.prepForXml(context)!, ...children.slice(index)] };
    }
}

/**
 * A footnote's or endnote's content, with the run that shows the note's number at its start: in its first paragraph,
 * or, when it starts with something else, such as a table, in a paragraph of its own before it. The number is in a
 * paragraph, as a run can't be in a table, and the content after it is kept as it is, as pandoc writes such a note.
 *
 * The first child is known by its element rather than its class, so a paragraph from another copy of docx gets the
 * number too, rather than a paragraph before it.
 *
 * @internal
 */
export const withNoteMark = (children: readonly (Paragraph | Table)[], mark: Run): readonly XmlComponent[] => {
    if (children.length === 0) {
        return [];
    }
    const [first, ...rest] = children;
    return elementOf(first) === "w:p" ? [new FirstNoteParagraph(first, mark), ...rest] : [new Paragraph({ children: [mark] }), ...children];
};
