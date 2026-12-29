/**
 * Paragraph module for WordprocessingML documents.
 *
 * Reference: http://officeopenxml.com/WPparagraph.php
 *
 * @module
 */
import type { SectionProperties } from "@file/document/body/section-properties/section-properties";
import { FileChild } from "@file/file-child";
import type { FootnoteReferenceRun } from "@file/footnotes";
import type { Textbox } from "@file/textbox";
import { type IContext, type IXmlableObject, elementOf } from "@file/xml-components";
import { uniqueId } from "@util/convenience-functions";

import type { CheckBox } from "../checkbox";
import { TargetModeType } from "../relationships/relationship/relationship";
import type {
    DeletedMath,
    DeletedTextRun,
    InsertedMath,
    InsertedTextRun,
    MoveFromRangeEnd,
    MoveFromRangeStart,
    MoveToRangeEnd,
    MoveToRangeStart,
    MovedFromTextRun,
    MovedToTextRun,
} from "../track-revision";
import type { ColumnBreak, PageBreak } from "./formatting/break";
import { Bookmark, ConcreteHyperlink, type ExternalHyperlink, type InternalHyperlink } from "./links";
import { externalHyperlinkTarget } from "./links/external-hyperlink-target";
import type { Math } from "./math";
import { type IParagraphPropertiesOptions, ParagraphProperties } from "./properties";
import {
    type ImageRun,
    type Run,
    type SequentialIdentifier,
    type SimpleField,
    type SimpleMailMergeField,
    type SymbolRun,
    TextRun,
} from "./run";
import type { Comment, CommentRangeEnd, CommentRangeStart, CommentReference, Comments } from "./run/comment-run";
import type { EditableRangeEnd, EditableRangeStart } from "./run/editable-range";

/**
 * The types of children that can be contained within a Paragraph element.
 * This union type represents all valid inline content elements that can appear
 * within a paragraph in WordprocessingML.
 */
export type ParagraphChild =
    | TextRun
    | ImageRun
    | SymbolRun
    | Bookmark
    | PageBreak
    | ColumnBreak
    | SequentialIdentifier
    | FootnoteReferenceRun
    | InternalHyperlink
    | ExternalHyperlink
    | InsertedTextRun
    | DeletedTextRun
    | MovedFromTextRun
    | MovedToTextRun
    | MoveFromRangeStart
    | MoveFromRangeEnd
    | MoveToRangeStart
    | MoveToRangeEnd
    | Math
    | InsertedMath
    | DeletedMath
    | SimpleField
    | SimpleMailMergeField
    | Comments
    | Comment
    | CommentRangeStart
    | CommentRangeEnd
    | CommentReference
    | EditableRangeStart
    | EditableRangeEnd
    | CheckBox
    | Textbox;

/**
 * Options for creating a Paragraph element.
 *
 * @property text - Simple text content for the paragraph (creates a single TextRun)
 * @property children - Array of child elements (runs, hyperlinks, bookmarks, etc.)
 */
export type IParagraphOptions = {
    /** Simple text content for the paragraph. Creates a single TextRun. */
    readonly text?: string;
    /** Array of child elements such as TextRun, ImageRun, Hyperlink, Bookmark, etc. */
    readonly children?: readonly ParagraphChild[];
} & IParagraphPropertiesOptions;

/**
 * Represents a paragraph in a WordprocessingML document.
 *
 * A paragraph is the primary unit of block-level content in a document and can contain
 * various inline elements such as text runs, images, hyperlinks, and bookmarks.
 *
 * Reference: http://officeopenxml.com/WPparagraph.php
 *
 * @publicApi
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_P">
 *   <xsd:sequence>
 *     <xsd:element name="pPr" type="CT_PPr" minOccurs="0"/>
 *     <xsd:group ref="EG_PContent" minOccurs="0" maxOccurs="unbounded"/>
 *   </xsd:sequence>
 *   <xsd:attribute name="rsidRPr" type="ST_LongHexNumber"/>
 *   <xsd:attribute name="rsidR" type="ST_LongHexNumber"/>
 *   <xsd:attribute name="rsidDel" type="ST_LongHexNumber"/>
 *   <xsd:attribute name="rsidP" type="ST_LongHexNumber"/>
 *   <xsd:attribute name="rsidRDefault" type="ST_LongHexNumber"/>
 * </xsd:complexType>
 * ```
 *
 * @example
 * ```typescript
 * // Simple paragraph with text
 * new Paragraph("Hello World");
 *
 * // Paragraph with options
 * new Paragraph({
 *   children: [new TextRun("Hello"), new TextRun({ text: "World", bold: true })],
 *   alignment: AlignmentType.CENTER,
 * });
 * ```
 */
export class Paragraph extends FileChild {
    /** The options the paragraph was made with. A paragraph made from a string has it as its `text` */
    public readonly options: IParagraphOptions;
    private readonly properties: ParagraphProperties;
    private readonly alignment: Pick<IParagraphOptions, "alignment" | "bidirectional">;
    // The hyperlink each external hyperlink is written as, for each relationship list it was written to
    private readonly concreteHyperlinks = new Map<ExternalHyperlink, WeakMap<object, ConcreteHyperlink>>();

    public constructor(options: string | IParagraphOptions) {
        super("w:p");
        this.options = typeof options === "string" ? { text: options } : options;

        if (typeof options === "string") {
            this.alignment = {};
            this.properties = new ParagraphProperties({});
            this.root.push(this.properties);
            this.root.push(new TextRun(options));
            return this;
        }

        this.alignment = { alignment: options.alignment, bidirectional: options.bidirectional };
        this.properties = new ParagraphProperties(options);

        this.root.push(this.properties);

        if (options.text) {
            this.root.push(new TextRun(options.text));
        }

        if (options.children) {
            for (const child of options.children) {
                if (child instanceof Bookmark) {
                    this.root.push(...child.writtenAs);
                    continue;
                }

                this.root.push(child);
            }
        }
    }

    public prepForXml(context: IContext): IXmlableObject | undefined {
        // Each external hyperlink is written as a `ConcreteHyperlink` only while the paragraph is written, and the
        // paragraph's children are put back afterwards. A paragraph written again, to the same part or to another one,
        // still has its `ExternalHyperlink`, so each part gets the relationship its `r:id` points to
        const children = [...this.root];
        for (const [index, element] of children.entries()) {
            // An external hyperlink is known by its element, so one from another copy of docx gets its relationship too.
            // Otherwise it is written as itself, `w:externalHyperlink`, which isn't an element of WordprocessingML, and
            // the link has no relationship to point to
            if (elementOf(element) === "w:externalHyperlink") {
                // Only `ExternalHyperlink` writes that element, and its options are the same in every copy of docx, so
                // reading them from another copy's hyperlink is safe
                this.root[index] = this.concreteHyperlinkFor(element as ExternalHyperlink, context);
            }
        }

        try {
            return super.prepForXml(context);
        } finally {
            for (const [index, element] of children.entries()) {
                this.root[index] = element;
            }
        }
    }

    /**
     * The hyperlink an external hyperlink is written as, with its relationship added to the part being written.
     *
     * It is made once for each relationship list, so writing the paragraph to the same part again reuses it and adds no
     * second relationship. A part with other relationships, such as a document patched before, gets a new id, so the id
     * can't be one the part already has.
     */
    private concreteHyperlinkFor(externalHyperlink: ExternalHyperlink, context: IContext): ConcreteHyperlink {
        const relationships = context.viewWrapper.Relationships;
        const byRelationships = this.concreteHyperlinks.get(externalHyperlink) ?? new WeakMap<object, ConcreteHyperlink>();
        // eslint-disable-next-line functional/immutable-data
        this.concreteHyperlinks.set(externalHyperlink, byRelationships);
        const written = byRelationships.get(relationships);
        if (written) {
            return written;
        }

        const { options } = externalHyperlink;
        const { target, anchor } = externalHyperlinkTarget(options.link);
        // The full link goes with the split one, so pictures in the hyperlink can link to the address with its fragment
        const hyperlink = new ConcreteHyperlink(options.children, uniqueId(), anchor, options.link, options.tooltip);
        relationships.addRelationship(
            hyperlink.linkId,
            "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink",
            target,
            TargetModeType.EXTERNAL,
        );
        byRelationships.set(relationships, hyperlink);
        return hyperlink;
    }

    /**
     * Ends a section at this paragraph by adding the section's properties to the paragraph's properties,
     * as Word does with the last paragraph of each section but the last.
     *
     * The body adds them only while it is written and removes them afterwards with
     * {@link removeSectionProperties}, so the same paragraph can be used in other documents.
     *
     * @internal
     * @param sectionProperties - The properties of the section the paragraph ends
     */
    public addSectionProperties(sectionProperties: SectionProperties): void {
        this.properties.addSectionProperties(sectionProperties);
    }

    /**
     * Removes the section properties added with {@link addSectionProperties}.
     *
     * @internal
     * @param sectionProperties - The properties of the section to remove
     */
    public removeSectionProperties(sectionProperties: SectionProperties): void {
        this.properties.removeSectionProperties(sectionProperties);
    }

    /**
     * The paragraph's alignment and direction, which a table gives the empty paragraphs of the cells it adds below a
     * cell merged down rows (`rowSpan`), so that the merged cell is aligned as one.
     *
     * @internal
     */
    public get Alignment(): Pick<IParagraphOptions, "alignment" | "bidirectional"> {
        return this.alignment;
    }

    /**
     * Makes a new paragraph with the paragraph's options and these, which take the place of its own, such as to indent
     * the paragraphs a parser made. The paragraph itself is left as it is, and the new one has the same children.
     *
     * Each option given replaces the paragraph's whole option: to keep the rest of its spacing, give
     * `spacing: { ...paragraph.options.spacing, before: 240 }`. An option given as `undefined` is removed.
     *
     * @example
     * ```typescript
     * const indented = paragraphs.map((paragraph) => paragraph.with({ indent: { left: 720, right: 720 } }));
     * ```
     */
    public with(options: IParagraphOptions): Paragraph {
        return new Paragraph({ ...this.options, ...options });
    }

    public addRunToFront(run: Run): Paragraph {
        this.root.splice(1, 0, run);
        return this;
    }
}
