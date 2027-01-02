/**
 * Core Properties module for WordprocessingML documents.
 *
 * Provides support for document metadata based on Dublin Core properties.
 *
 * Reference: ISO-IEC29500-4_2016 shared-documentPropertiesCore.xsd
 *
 * @module
 */
import type { FontOptions } from "@file/fonts/font-table";
import type { ICommentsOptions } from "@file/paragraph/run/comment-run";
import type { IHyphenationOptions } from "@file/settings";
import type { CharacterSpacingControlType } from "@file/settings/character-spacing-control";
import type { ICompatibilityOptions } from "@file/settings/compatibility";
import type { IDocumentProtectionOptions } from "@file/settings/document-protection";
import type { IMultiplePagesOptions } from "@file/settings/multiple-pages";
import { StringContainer, XmlAttributeComponent, XmlComponent } from "@file/xml-components";
import { dateTimeValue } from "@util/values";

import type { ICustomPropertyOptions } from "../custom-properties";
import type { IDocumentBackgroundOptions, PageNumberEstimator } from "../document";
import { DocumentAttributes } from "../document/document-attributes";
import type { DocumentBibliography } from "../document-bibliography";
import type { DocumentMacros } from "../document-macros";
import type { ISectionOptions } from "../file";
import type { NoteContent } from "../footnotes";
import type { INumberingOptions } from "../numbering";
import type { IStylesOptions } from "../styles";
import type { IThemeOptions } from "../theme";

/**
 * Options for configuring document properties.
 *
 * @property sections - Document section configurations
 * @property title - Document title
 * @property subject - Document subject
 * @property creator - Document creator/author
 * @property keywords - Document keywords for searchability
 * @property description - Document description
 * @property lastModifiedBy - User who last modified the document
 * @property revision - Revision number
 * @property externalStyles - External stylesheet reference
 * @property externalNumbering - The lists of a numbering.xml, such as that of the Word document externalStyles came from
 * @property styles - Document styles configuration
 * @property numbering - Numbering configuration
 * @property comments - Document comments configuration
 * @property footnotes - Document footnotes
 * @property background - Document background settings
 * @property features - Document features like track changes
 * @property compatabilityModeVersion - Compatibility mode version
 * @property compatibility - Compatibility settings
 * @property customProperties - Custom document properties
 * @property evenAndOddHeaderAndFooters - Enable different headers/footers for even/odd pages
 * @property defaultTabStop - Default tab stop width in twips, half an inch (720) when not given
 * @property fonts - Font configurations
 * @property hyphenation - Hyphenation settings
 * @property theme - The document's theme: its colors, and its fonts for headings and body text
 * @property pageNumbers - Works out the page each bookmark is on, so the page numbers of tables of contents and page references are written with the document
 * @property macros - The document's VBA macros, which make it a macro-enabled document (.docm)
 * @property protection - What people can change in the document in Word, and the password that turns that protection off
 * @property bibliography - The sources the document's citations and bibliographies refer to
 * @property multiplePages - How the pages are printed: with mirrored margins, two to a sheet, or folded as a booklet
 * @property hideSpellingErrors - Whether Word hides spelling error marks in this document
 * @property hideGrammaticalErrors - Whether Word hides grammar error marks in this document
 * @property characterSpacingControl - Whether the blank space of full-width punctuation is compressed to fit more on a line
 */
export type IPropertiesOptions = {
    readonly sections: readonly ISectionOptions[];
    readonly title?: string;
    readonly subject?: string;
    readonly creator?: string;
    readonly keywords?: string;
    readonly description?: string;
    readonly lastModifiedBy?: string;
    readonly revision?: number;
    readonly externalStyles?: string;
    /**
     * The contents of a `numbering.xml`, such as the one in the Word document `externalStyles` came from. Its lists
     * (`w:num`) and their definitions (`w:abstractNum`) are written to the document with the ids they have there, so the
     * styles of that document that number their paragraphs, such as numbered headings, number them as they did there.
     * The document's own lists, such as those of `numbering` and `bullet` paragraphs, are given the ids after theirs.
     * Picture bullets (`w:numPicBullet`) aren't brought along: their levels are bulleted with the text Word gives them
     * for applications without pictures (`w:lvlText`).
     */
    readonly externalNumbering?: string;
    readonly styles?: IStylesOptions;
    readonly numbering?: INumberingOptions;
    readonly comments?: ICommentsOptions;
    readonly footnotes?: Readonly<Record<string, NoteContent>>;
    readonly endnotes?: Readonly<Record<string, NoteContent>>;
    readonly background?: IDocumentBackgroundOptions;
    readonly features?: {
        readonly trackRevisions?: boolean;
        readonly updateFields?: boolean;
    };
    readonly compatabilityModeVersion?: number;
    readonly compatibility?: ICompatibilityOptions;
    readonly customProperties?: readonly ICustomPropertyOptions[];
    readonly evenAndOddHeaderAndFooters?: boolean;
    readonly defaultTabStop?: number;
    readonly fonts?: readonly FontOptions[];
    readonly hyphenation?: IHyphenationOptions;
    /**
     * The document's theme: its colors, and its fonts for headings and body text. Every document has a theme, Office's
     * from Office 2016 to 2021 unless the options change it
     */
    readonly theme?: IThemeOptions;
    /**
     * Works out the page each bookmark is on, so the page numbers of the document's tables of contents and page
     * references are written with it, rather than left blank until Word updates them. Give it `estimatePageNumbers`
     * from `docx/layout`, which lays out the document's pages as Word would
     */
    readonly pageNumbers?: PageNumberEstimator;
    /**
     * The document's VBA macros. `createMacros` from `docx/macros` writes them from VBA code. A document with macros is a
     * macro-enabled document, which Word only opens from a .docm file
     */
    readonly macros?: DocumentMacros;
    /**
     * What people can change in the document in Word: nothing, or only comments, tracked changes or forms, as Word's
     * Restrict Editing does. A password stops anyone without it turning the protection off. Parts of the document
     * between `EditableRangeStart` and `EditableRangeEnd` can still be changed by anyone
     */
    readonly protection?: IDocumentProtectionOptions;
    /**
     * The sources that the document's citations and bibliographies refer to, and the style they're written in, such as
     * APA. `createBibliography` from `docx/bibliography` writes them. Word lists them in its Source Manager
     */
    readonly bibliography?: DocumentBibliography;
    /**
     * How the pages are printed, as Word's Page Setup offers it under Margins > Pages > Multiple pages: with mirrored
     * margins for pages printed on both sides, two to a sheet, or folded as a booklet. Normal, one page to a sheet, when
     * not given
     */
    readonly multiplePages?: IMultiplePagesOptions;
    /** Whether Word hides spelling error marks in this document, under File > Options > Proofing. */
    readonly hideSpellingErrors?: boolean;
    /** Whether Word hides grammar error marks in this document, under File > Options > Proofing. */
    readonly hideGrammaticalErrors?: boolean;
    /**
     * Whether the blank space of full-width punctuation is compressed to fit more on a line, as Word's Character spacing
     * control. Not compressed when not given
     */
    readonly characterSpacingControl?: (typeof CharacterSpacingControlType)[keyof typeof CharacterSpacingControlType];
};

/**
 * Represents the core properties of a WordprocessingML document.
 *
 * Core properties contain document metadata based on Dublin Core elements,
 * including title, subject, creator, keywords, description, and modification tracking.
 *
 * Reference: ISO-IEC29500-4_2016 shared-documentPropertiesCore.xsd
 *
 * ## XSD Schema
 * ```xml
 * <xs:complexType name="CT_CoreProperties">
 *   <xs:all>
 *     <xs:element name="category" minOccurs="0" maxOccurs="1" type="xs:string"/>
 *     <xs:element name="contentStatus" minOccurs="0" maxOccurs="1" type="xs:string"/>
 *     <xs:element ref="dcterms:created" minOccurs="0" maxOccurs="1"/>
 *     <xs:element ref="dc:creator" minOccurs="0" maxOccurs="1"/>
 *     <xs:element ref="dc:description" minOccurs="0" maxOccurs="1"/>
 *     <xs:element ref="dc:identifier" minOccurs="0" maxOccurs="1"/>
 *     <xs:element name="keywords" minOccurs="0" maxOccurs="1" type="CT_Keywords"/>
 *     <xs:element ref="dc:language" minOccurs="0" maxOccurs="1"/>
 *     <xs:element name="lastModifiedBy" minOccurs="0" maxOccurs="1" type="xs:string"/>
 *     <xs:element name="lastPrinted" minOccurs="0" maxOccurs="1" type="xs:dateTime"/>
 *     <xs:element ref="dcterms:modified" minOccurs="0" maxOccurs="1"/>
 *     <xs:element name="revision" minOccurs="0" maxOccurs="1" type="xs:string"/>
 *     <xs:element ref="dc:subject" minOccurs="0" maxOccurs="1"/>
 *     <xs:element ref="dc:title" minOccurs="0" maxOccurs="1"/>
 *     <xs:element name="version" minOccurs="0" maxOccurs="1" type="xs:string"/>
 *   </xs:all>
 * </xs:complexType>
 * ```
 *
 * @example
 * ```typescript
 * const coreProps = new CoreProperties({
 *   title: "My Document",
 *   subject: "Sample Document",
 *   creator: "John Doe",
 *   keywords: "docx, example",
 *   description: "A sample document",
 *   lastModifiedBy: "Jane Doe",
 *   revision: 1
 * });
 * ```
 */
export class CoreProperties extends XmlComponent {
    public constructor(options: Omit<IPropertiesOptions, "sections">) {
        super("cp:coreProperties");
        this.root.push(new DocumentAttributes(["cp", "dc", "dcterms", "dcmitype", "xsi"]));
        if (options.title) {
            this.root.push(new StringContainer("dc:title", options.title));
        }
        if (options.subject) {
            this.root.push(new StringContainer("dc:subject", options.subject));
        }
        if (options.creator) {
            this.root.push(new StringContainer("dc:creator", options.creator));
        }
        if (options.keywords) {
            this.root.push(new StringContainer("cp:keywords", options.keywords));
        }
        if (options.description) {
            this.root.push(new StringContainer("dc:description", options.description));
        }
        if (options.lastModifiedBy) {
            this.root.push(new StringContainer("cp:lastModifiedBy", options.lastModifiedBy));
        }
        if (options.revision !== undefined) {
            this.root.push(new StringContainer("cp:revision", String(options.revision)));
        }
        this.root.push(new TimestampElement("dcterms:created"));
        this.root.push(new TimestampElement("dcterms:modified"));
    }
}

/**
 * Attributes for timestamp elements in core properties.
 * Specifies the W3C DateTime Format type for timestamps.
 */
class TimestampElementProperties extends XmlAttributeComponent<{ readonly type: string }> {
    protected readonly xmlKeys = { type: "xsi:type" };
}

/**
 * Represents a timestamp element (created or modified date).
 * Uses W3C DateTime Format (dcterms:W3CDTF) for dates.
 */
class TimestampElement extends XmlComponent {
    public constructor(name: string) {
        super(name);
        this.root.push(
            new TimestampElementProperties({
                type: "dcterms:W3CDTF",
            }),
        );
        this.root.push(dateTimeValue(new Date()));
    }
}
