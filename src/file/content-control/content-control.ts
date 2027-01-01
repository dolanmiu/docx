/**
 * Content control module for WordprocessingML documents.
 *
 * Content controls (structured document tags) mark a part of a document that is filled in, by people in Word or by
 * programs that find it by its tag.
 *
 * Reference: http://www.datypic.com/sc/ooxml/e-w_sdt-3.html
 *
 * @module
 */
import { FileChild } from "@file/file-child";
import type { ExternalHyperlink, ParagraphChild } from "@file/paragraph";
import { paragraphChildComponents } from "@file/paragraph/paragraph-children";
import { StructuredDocumentTagContent } from "@file/table-of-contents/sdt-content";
import { type IContentControlChanges, trackContentControl } from "@file/track-revision/track-revision-components/content-control-change";
import { type BaseXmlComponent, XmlComponent, elementOf } from "@file/xml-components";

import { type IContentControlPropertiesOptions, createContentControlProperties } from "./content-control-properties";

export type IContentControlOptions = {
    /** What is in the content control. For an external link, put the content control in the link instead */
    readonly children: readonly Exclude<ParagraphChild, ExternalHyperlink>[];
} & IContentControlChanges &
    IContentControlPropertiesOptions;

export type IBlockContentControlOptions = {
    /** What is in the content control, at least one paragraph or table */
    readonly children: readonly FileChild[];
} & IContentControlChanges &
    IContentControlPropertiesOptions;

const createContent = (
    children: readonly (FileChild | ParagraphChild)[],
    { contentStart, contentEnd }: ReturnType<typeof trackContentControl>,
): XmlComponent => {
    const content = new StructuredDocumentTagContent();
    contentStart.forEach((child) => content.addChildElement(child));
    for (const child of paragraphChildComponents(children)) {
        // Only a paragraph gives the external links in it their relationships, and the type can't see one in a bookmark
        if (elementOf(child) === "w:externalHyperlink") {
            throw new Error("A content control can't have an ExternalHyperlink in it. Put the content control in the link instead");
        }
        content.addChildElement(child as XmlComponent);
    }
    contentEnd.forEach((child) => content.addChildElement(child));
    return content;
};

/**
 * Represents a content control in a paragraph.
 *
 * @publicApi
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_SdtRun">
 *   <xsd:sequence>
 *     <xsd:element name="sdtPr" type="CT_SdtPr" minOccurs="0"/>
 *     <xsd:element name="sdtEndPr" type="CT_SdtEndPr" minOccurs="0"/>
 *     <xsd:element name="sdtContent" type="CT_SdtContentRun" minOccurs="0"/>
 *   </xsd:sequence>
 * </xsd:complexType>
 * ```
 *
 * @example
 * ```typescript
 * new ContentControl({
 *   type: "text",
 *   alias: "Name",
 *   tag: "customer-name",
 *   showingPlaceholder: true,
 *   children: [new TextRun("Enter your name")],
 * });
 * ```
 */
export class ContentControl extends XmlComponent {
    // Only in the type: with no members of its own, any component, such as a Paragraph, would type check as one
    declare private readonly brand: "ContentControl";
    private readonly tracked: ReturnType<typeof trackContentControl>;

    public constructor({ children, ...options }: IContentControlOptions) {
        super("w:sdt");
        this.tracked = trackContentControl(options);
        this.root.push(createContentControlProperties(options), createContent(children, this.tracked));
    }

    public get writtenAs(): readonly BaseXmlComponent[] {
        return [...this.tracked.before, this, ...this.tracked.after];
    }
}

/**
 * Represents a content control around paragraphs and tables.
 *
 * @publicApi
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_SdtBlock">
 *   <xsd:sequence>
 *     <xsd:element name="sdtPr" type="CT_SdtPr" minOccurs="0" maxOccurs="1"/>
 *     <xsd:element name="sdtEndPr" type="CT_SdtEndPr" minOccurs="0" maxOccurs="1"/>
 *     <xsd:element name="sdtContent" type="CT_SdtContentBlock" minOccurs="0" maxOccurs="1"/>
 *   </xsd:sequence>
 * </xsd:complexType>
 * ```
 *
 * @example
 * ```typescript
 * new BlockContentControl({
 *   alias: "Terms",
 *   lock: ContentControlLock.CONTENT,
 *   children: [new Paragraph("The terms can't be edited.")],
 * });
 * ```
 */
export class BlockContentControl extends FileChild {
    // Only in the type: with no members of its own, any FileChild would type check as one
    declare private readonly brand: "BlockContentControl";
    private readonly tracked: ReturnType<typeof trackContentControl>;

    public constructor({ children, ...options }: IBlockContentControlOptions) {
        super("w:sdt");
        this.tracked = trackContentControl(options);
        this.root.push(createContentControlProperties(options), createContent(children, this.tracked));
    }

    public get writtenAs(): readonly BaseXmlComponent[] {
        return [...this.tracked.before, this, ...this.tracked.after];
    }
}
