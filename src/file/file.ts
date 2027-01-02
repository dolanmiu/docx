/**
 * File module for WordprocessingML documents.
 *
 * The File class is the main entry point for creating DOCX documents.
 * It manages all document parts including content, styles, numbering, and media.
 *
 * @module
 */
import { uniqueUuid } from "@util/convenience-functions";

import { AppProperties } from "./app-properties/app-properties";
import { ContentTypes } from "./content-types/content-types";
import { CoreProperties, type IPropertiesOptions } from "./core-properties";
import { CustomProperties } from "./custom-properties";
import { HeaderFooterReferenceType, type ISectionPropertiesOptions } from "./document/body/section-properties";
import { createSourcesProperties } from "./document-bibliography/document-bibliography";
import { createMacroEvents } from "./document-macros/document-macros";
import { DocumentWrapper } from "./document-wrapper";
import { EndnotesWrapper } from "./endnotes-wrapper";
import type { FileChild } from "./file-child";
import { FontWrapper } from "./fonts/font-wrapper";
import { FooterWrapper, type IDocumentFooter } from "./footer-wrapper";
import type { NoteContent } from "./footnotes";
import { FootnotesWrapper } from "./footnotes-wrapper";
import type { Footer, Header } from "./header";
import { HeaderWrapper, type IDocumentHeader } from "./header-wrapper";
import { Media } from "./media";
import { Numbering } from "./numbering";
import { PackageParts } from "./package-part/package-part";
import { Comments } from "./paragraph/run/comment-run";
import { CommentsExtended, CommentsIds } from "./paragraph/run/comments-extended";
import { Relationships } from "./relationships";
import { Settings } from "./settings";
import { Styles } from "./styles";
import { ExternalStylesFactory } from "./styles/external-styles-factory";
import { DefaultStylesFactory, createDefaultStyles } from "./styles/factory";
import { Theme } from "./theme";
import type { XmlComponent } from "./xml-components";

/** The notes of the `footnotes` or `endnotes` option, with their ids */
const notesIn = (notes: IPropertiesOptions["footnotes"]): readonly (readonly [number, NoteContent["children"]])[] => {
    const list: (readonly [number, NoteContent["children"]])[] = [];
    // eslint-disable-next-line guard-for-in
    for (const key in notes) {
        // eslint-disable-next-line functional/immutable-data
        list.push([parseFloat(key), notes[key].children]);
    }
    return list;
};

/**
 * Options for a document section.
 *
 * Each section can have its own headers, footers, and page properties.
 *
 * @property headers - Optional header definitions for the section
 * @property headers.default - Default header for all pages (when first/even not specified)
 * @property headers.first - Header for the first page of the section
 * @property headers.even - Header for even-numbered pages
 * @property footers - Optional footer definitions for the section
 * @property footers.default - Default footer for all pages (when first/even not specified)
 * @property footers.first - Footer for the first page of the section
 * @property footers.even - Footer for even-numbered pages
 * @property properties - Section properties such as page size, margins, and orientation
 * @property children - Array of content elements (paragraphs, tables, etc.) for this section
 */
export type ISectionOptions = {
    /** Optional header definitions for the section. */
    readonly headers?: {
        /** Default header for all pages (when first/even not specified). */
        readonly default?: Header;
        /** Header for the first page of the section. */
        readonly first?: Header;
        /** Header for even-numbered pages. */
        readonly even?: Header;
    };
    /** Optional footer definitions for the section. */
    readonly footers?: {
        /** Default footer for all pages (when first/even not specified). */
        readonly default?: Footer;
        /** Footer for the first page of the section. */
        readonly first?: Footer;
        /** Footer for even-numbered pages. */
        readonly even?: Footer;
    };
    /** Section properties such as page size, margins, and orientation. */
    readonly properties?: ISectionPropertiesOptions;
    /** Array of content elements (paragraphs, tables, etc.) for this section. */
    readonly children: readonly FileChild[];
};

// The first bytes of a compound file, the format of a VBA project
const COMPOUND_FILE_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

/**
 * A document's macros, as the document writes them.
 */
type FileMacros = {
    /** The VBA project (word/vbaProject.bin) */
    readonly project: Uint8Array;
    /** The events of the document the project handles (word/vbaData.xml), if it handles any */
    readonly events?: XmlComponent;
    /** The project's relationships (word/_rels/vbaProject.bin.rels), to its events */
    readonly relationships: Relationships;
};

/**
 * A document's sources, as the document writes them.
 */
type FileBibliography = {
    /** The sources (customXml/item1.xml) */
    readonly sources: XmlComponent;
    /** The properties of their part (customXml/itemProps1.xml) */
    readonly properties: XmlComponent;
    /** Their part's relationships (customXml/_rels/item1.xml.rels), to its properties */
    readonly relationships: Relationships;
};

/**
 * Represents a Word document file.
 *
 * The File class (exported as `Document`) is the main entry point for creating DOCX documents.
 * It manages all document components including content, styles, numbering, headers/footers,
 * and media. Documents are organized into sections, each of which can have its own page
 * settings, headers, and footers.
 *
 * This class handles the assembly of all OOXML parts required for a valid .docx file,
 * including relationships, content types, and document properties.
 *
 * @publicApi
 *
 * @example
 * ```typescript
 * // Simple document with one section
 * const doc = new Document({
 *   sections: [{
 *     children: [
 *       new Paragraph("Hello World"),
 *     ],
 *   }],
 * });
 *
 * // Document with multiple sections and headers/footers
 * const doc = new Document({
 *   creator: "John Doe",
 *   sections: [
 *     {
 *       headers: {
 *         default: new Header({
 *           children: [new Paragraph("Header Text")],
 *         }),
 *       },
 *       children: [
 *         new Paragraph("Section 1 content"),
 *       ],
 *     },
 *     {
 *       children: [
 *         new Paragraph("Section 2 content"),
 *       ],
 *     },
 *   ],
 * });
 *
 * // Document with custom styles and numbering
 * const doc = new Document({
 *   styles: {
 *     paragraphStyles: [
 *       {
 *         id: "MyHeading",
 *         name: "My Heading",
 *         basedOn: "Heading1",
 *         run: { bold: true, color: "FF0000" },
 *       },
 *     ],
 *   },
 *   numbering: {
 *     config: [
 *       {
 *         reference: "my-numbering",
 *         levels: [
 *           { level: 0, format: "decimal", text: "%1.", alignment: "left" },
 *         ],
 *       },
 *     ],
 *   },
 *   sections: [{
 *     children: [new Paragraph("Content")],
 *   }],
 * });
 * ```
 */
export class File {
    private currentRelationshipId: number = 1;

    private readonly documentWrapper: DocumentWrapper;
    private readonly headers: IDocumentHeader[] = [];
    private readonly footers: IDocumentFooter[] = [];
    private readonly coreProperties: CoreProperties;
    private readonly numbering: Numbering;
    private readonly media: Media;
    private readonly fileRelationships: Relationships;
    private readonly footnotesWrapper: FootnotesWrapper;
    private readonly endnotesWrapper: EndnotesWrapper;
    private readonly settings: Settings;
    private readonly contentTypes: ContentTypes;
    private readonly customProperties: CustomProperties;
    private readonly appProperties: AppProperties;
    private readonly styles: Styles;
    private readonly comments: Comments;
    /** Extended comment data for reply threading and resolved state (word/commentsExtended.xml). */
    private readonly commentsExtended?: CommentsExtended;
    /** Durable comment id mapping (word/commentsIds.xml). */
    private readonly commentsIds?: CommentsIds;
    private readonly fontWrapper: FontWrapper;
    private readonly theme: Theme;
    private readonly packageParts: PackageParts;
    private readonly macros?: FileMacros;
    private readonly bibliography?: FileBibliography;

    public constructor(options: IPropertiesOptions) {
        if (options.macros !== undefined) {
            const { project, events = [] } = options.macros;
            const bytes = project instanceof Uint8Array ? project : new Uint8Array(project);
            // Every VBA project is a compound file, which starts with this signature. The .docm itself, a zip, is the
            // likeliest mistake
            if (!COMPOUND_FILE_SIGNATURE.every((byte, index) => bytes[index] === byte)) {
                throw new Error(
                    "macros.project isn't a VBA project. Use createMacros from docx/macros, or the word/vbaProject.bin in a .docm rather than the .docm itself",
                );
            }
            // The events are in their own part, which the project's relationships point to
            const relationships = new Relationships();
            if (events.length > 0) {
                relationships.addRelationship(1, "http://schemas.microsoft.com/office/2006/relationships/wordVbaData", "vbaData.xml");
            }
            this.macros = { project: bytes, events: events.length > 0 ? createMacroEvents(events) : undefined, relationships };
        }

        this.coreProperties = new CoreProperties({
            ...options,
            creator: options.creator ?? "Un-named",
            revision: options.revision ?? 1,
            lastModifiedBy: options.lastModifiedBy ?? "Un-named",
        });

        this.numbering = new Numbering(options.numbering ? options.numbering : { config: [] }, options.externalNumbering);

        this.comments = new Comments(options.comments ?? { children: [] });
        // Build commentsExtended.xml when any comment is a reply or resolved.
        if (this.comments.ThreadData) {
            this.commentsExtended = new CommentsExtended(this.comments.ThreadData);
        }
        // Build commentsIds.xml when comments carry a durableId
        if (this.comments.CommentIdsData) {
            this.commentsIds = new CommentsIds(this.comments.CommentIdsData);
        }
        this.fileRelationships = new Relationships();
        this.customProperties = new CustomProperties(options.customProperties ?? []);
        this.appProperties = new AppProperties();
        const footnotes = notesIn(options.footnotes);
        const endnotes = notesIn(options.endnotes);
        this.footnotesWrapper = new FootnotesWrapper(footnotes.map(([id]) => id));
        this.endnotesWrapper = new EndnotesWrapper(endnotes.map(([id]) => id));
        this.contentTypes = new ContentTypes({ macros: this.macros !== undefined });
        if (this.macros?.events !== undefined) {
            this.contentTypes.addOverride("application/vnd.ms-word.vbaData+xml", "/word/vbaData.xml");
        }
        if (options.bibliography !== undefined) {
            const relationships = new Relationships();
            relationships.addRelationship(
                1,
                "http://schemas.openxmlformats.org/officeDocument/2006/relationships/customXmlProps",
                "itemProps1.xml",
            );
            this.bibliography = {
                sources: options.bibliography.sources,
                properties: createSourcesProperties(`{${uniqueUuid().toUpperCase()}}`),
                relationships,
            };
            this.contentTypes.addOverride(
                "application/vnd.openxmlformats-officedocument.customXmlProperties+xml",
                "/customXml/itemProps1.xml",
            );
        }
        this.packageParts = new PackageParts(this.contentTypes);
        this.documentWrapper = new DocumentWrapper({ background: options.background, pageNumbers: options.pageNumbers });
        this.settings = new Settings({
            compatibilityModeVersion: options.compatabilityModeVersion,
            compatibility: options.compatibility,
            evenAndOddHeaders: options.evenAndOddHeaderAndFooters ? true : false,
            trackRevisions: options.features?.trackRevisions,
            updateFields: options.features?.updateFields,
            embedFonts: options.fonts?.length ? true : undefined,
            defaultTabStop: options.defaultTabStop,
            protection: options.protection,
            multiplePages: options.multiplePages,
            characterSpacingControl: options.characterSpacingControl,
            themeFontLanguage: options.theme?.fontLanguage,
            hyphenation: {
                autoHyphenation: options.hyphenation?.autoHyphenation,
                hyphenationZone: options.hyphenation?.hyphenationZone,
                consecutiveHyphenLimit: options.hyphenation?.consecutiveHyphenLimit,
                doNotHyphenateCaps: options.hyphenation?.doNotHyphenateCaps,
            },
        });

        // Images are numbered with the other parts in word/, so an image never takes a part's name, nor a part an image's
        this.media = new Media((extension) => this.packageParts.takePath("media", "image", extension));

        if (options.externalStyles !== undefined) {
            const given = options.styles?.default ?? {};
            const defaultStyles = Object.entries(createDefaultStyles(given));
            const isGiven = ([key]: readonly [string, XmlComponent]): boolean => given[key as keyof typeof given] !== undefined;
            const externalFactory = new ExternalStylesFactory();
            const externalStyles = externalFactory.newInstance(options.externalStyles);
            // A style replaces an earlier one with its id. So the external styles replace docx's default styles, and the
            // default styles given in styles.default, then the imported, paragraph, character and table styles, replace
            // the external ones
            //
            // The paragraph, character and table styles are passed through rather than left to the caller, because this
            // branch builds its own options for Styles instead of spreading options.styles. Without them, a document that
            // combines a Word template's styles with its own named styles silently loses the named ones, and paragraphs
            // that reference them fall back to Normal. Styles writes them after every imported style, so they win over
            // an external or default style with their id, the same precedence they have without externalStyles. The styles
            // in styles.importedStyles are kept in the same way, after the external ones
            this.styles = new Styles({
                ...externalStyles,
                paragraphStyles: options.styles?.paragraphStyles,
                characterStyles: options.styles?.characterStyles,
                tableStyles: options.styles?.tableStyles,
                importedStyles: [
                    ...defaultStyles.filter((entry) => !isGiven(entry)).map(([, style]) => style),
                    ...externalStyles.importedStyles!,
                    ...defaultStyles.filter(isGiven).map(([, style]) => style),
                    ...(options.styles?.importedStyles ?? []),
                ],
            });
        } else if (options.styles) {
            const stylesFactory = new DefaultStylesFactory();
            const defaultStyles = stylesFactory.newInstance(options.styles.default);
            this.styles = new Styles({
                ...defaultStyles,
                ...options.styles,
            });
        } else {
            const stylesFactory = new DefaultStylesFactory();
            this.styles = new Styles(stylesFactory.newInstance());
        }

        this.addDefaultRelationships();

        for (const section of options.sections) {
            this.addSection(section);
        }

        for (const [id, children] of footnotes) {
            this.footnotesWrapper.View.createFootNote(id, children);
        }

        for (const [id, children] of endnotes) {
            this.endnotesWrapper.View.createEndnote(id, children);
        }

        this.fontWrapper = new FontWrapper(options.fonts ?? []);

        this.theme = new Theme(options.theme);
        // After the headers and footers, so their relationships keep the ids they had before documents had a theme
        this.documentWrapper.Relationships.addRelationship(
            // eslint-disable-next-line functional/immutable-data
            this.currentRelationshipId++,
            "http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme",
            "theme/theme1.xml",
        );
        if (this.macros !== undefined) {
            this.documentWrapper.Relationships.addRelationship(
                // eslint-disable-next-line functional/immutable-data
                this.currentRelationshipId++,
                "http://schemas.microsoft.com/office/2006/relationships/vbaProject",
                "vbaProject.bin",
            );
        }
        if (this.bibliography !== undefined) {
            this.documentWrapper.Relationships.addRelationship(
                // eslint-disable-next-line functional/immutable-data
                this.currentRelationshipId++,
                "http://schemas.openxmlformats.org/officeDocument/2006/relationships/customXml",
                "../customXml/item1.xml",
            );
        }
    }

    private addSection({ headers = {}, footers = {}, children, properties }: ISectionOptions): void {
        this.documentWrapper.View.Body.addSection({
            ...properties,
            headerWrapperGroup: {
                default: headers.default ? this.createHeader(headers.default) : undefined,
                first: headers.first ? this.createHeader(headers.first) : undefined,
                even: headers.even ? this.createHeader(headers.even) : undefined,
            },
            footerWrapperGroup: {
                default: footers.default ? this.createFooter(footers.default) : undefined,
                first: footers.first ? this.createFooter(footers.first) : undefined,
                even: footers.even ? this.createFooter(footers.even) : undefined,
            },
        });

        for (const child of children) {
            this.documentWrapper.View.add(child);
        }
    }

    private createHeader(header: Header): HeaderWrapper {
        // eslint-disable-next-line functional/immutable-data
        const wrapper = new HeaderWrapper(this.media, this.currentRelationshipId++);

        for (const child of header.options.children) {
            wrapper.add(child);
        }

        this.addHeaderToDocument(wrapper);
        return wrapper;
    }

    private createFooter(footer: Footer): FooterWrapper {
        // eslint-disable-next-line functional/immutable-data
        const wrapper = new FooterWrapper(this.media, this.currentRelationshipId++);

        for (const child of footer.options.children) {
            wrapper.add(child);
        }

        this.addFooterToDocument(wrapper);
        return wrapper;
    }

    private addHeaderToDocument(
        header: HeaderWrapper,
        type: (typeof HeaderFooterReferenceType)[keyof typeof HeaderFooterReferenceType] = HeaderFooterReferenceType.DEFAULT,
    ): void {
        // eslint-disable-next-line functional/immutable-data
        this.headers.push({ header, type });
        this.documentWrapper.Relationships.addRelationship(
            header.View.ReferenceId,
            "http://schemas.openxmlformats.org/officeDocument/2006/relationships/header",
            `header${this.headers.length}.xml`,
        );
        this.contentTypes.addHeader(this.headers.length);
    }

    private addFooterToDocument(
        footer: FooterWrapper,
        type: (typeof HeaderFooterReferenceType)[keyof typeof HeaderFooterReferenceType] = HeaderFooterReferenceType.DEFAULT,
    ): void {
        // eslint-disable-next-line functional/immutable-data
        this.footers.push({ footer, type });
        this.documentWrapper.Relationships.addRelationship(
            footer.View.ReferenceId,
            "http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer",
            `footer${this.footers.length}.xml`,
        );
        this.contentTypes.addFooter(this.footers.length);
    }

    private addDefaultRelationships(): void {
        this.fileRelationships.addRelationship(
            1,
            "http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument",
            "word/document.xml",
        );
        this.fileRelationships.addRelationship(
            2,
            "http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties",
            "docProps/core.xml",
        );
        this.fileRelationships.addRelationship(
            3,
            "http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties",
            "docProps/app.xml",
        );
        this.fileRelationships.addRelationship(
            4,
            "http://schemas.openxmlformats.org/officeDocument/2006/relationships/custom-properties",
            "docProps/custom.xml",
        );

        this.documentWrapper.Relationships.addRelationship(
            // eslint-disable-next-line functional/immutable-data
            this.currentRelationshipId++,
            "http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles",
            "styles.xml",
        );
        this.documentWrapper.Relationships.addRelationship(
            // eslint-disable-next-line functional/immutable-data
            this.currentRelationshipId++,
            "http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering",
            "numbering.xml",
        );
        this.documentWrapper.Relationships.addRelationship(
            // eslint-disable-next-line functional/immutable-data
            this.currentRelationshipId++,
            "http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes",
            "footnotes.xml",
        );
        this.documentWrapper.Relationships.addRelationship(
            // eslint-disable-next-line functional/immutable-data
            this.currentRelationshipId++,
            "http://schemas.openxmlformats.org/officeDocument/2006/relationships/endnotes",
            "endnotes.xml",
        );
        this.documentWrapper.Relationships.addRelationship(
            // eslint-disable-next-line functional/immutable-data
            this.currentRelationshipId++,
            "http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings",
            "settings.xml",
        );
        // Only when there are comments: Google Drive won't open a document with an empty comments part
        if (!this.comments.IsEmpty) {
            this.documentWrapper.Relationships.addRelationship(
                // eslint-disable-next-line functional/immutable-data
                this.currentRelationshipId++,
                "http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments",
                "comments.xml",
            );
            this.contentTypes.addComments();
        }

        if (this.commentsExtended) {
            this.documentWrapper.Relationships.addRelationship(
                // eslint-disable-next-line functional/immutable-data
                this.currentRelationshipId++,
                "http://schemas.microsoft.com/office/2011/relationships/commentsExtended",
                "commentsExtended.xml",
            );
            this.contentTypes.addCommentsExtended();
        }

        if (this.commentsIds) {
            this.documentWrapper.Relationships.addRelationship(
                // eslint-disable-next-line functional/immutable-data
                this.currentRelationshipId++,
                "http://schemas.microsoft.com/office/2016/09/relationships/commentsIds",
                "commentsIds.xml",
            );
            this.contentTypes.addCommentsIds();
        }
    }

    public get Document(): DocumentWrapper {
        return this.documentWrapper;
    }

    public get Styles(): Styles {
        return this.styles;
    }

    public get CoreProperties(): CoreProperties {
        return this.coreProperties;
    }

    public get Numbering(): Numbering {
        return this.numbering;
    }

    public get Media(): Media {
        return this.media;
    }

    public get FileRelationships(): Relationships {
        return this.fileRelationships;
    }

    public get Headers(): readonly HeaderWrapper[] {
        return this.headers.map((item) => item.header);
    }

    public get Footers(): readonly FooterWrapper[] {
        return this.footers.map((item) => item.footer);
    }

    public get ContentTypes(): ContentTypes {
        return this.contentTypes;
    }

    public get CustomProperties(): CustomProperties {
        return this.customProperties;
    }

    public get AppProperties(): AppProperties {
        return this.appProperties;
    }

    public get FootNotes(): FootnotesWrapper {
        return this.footnotesWrapper;
    }

    public get Endnotes(): EndnotesWrapper {
        return this.endnotesWrapper;
    }

    public get Settings(): Settings {
        return this.settings;
    }

    public get Comments(): Comments {
        return this.comments;
    }

    /** Extended comments part for replies and resolved state. Undefined when no comment is a reply or resolved. */
    public get CommentsExtended(): CommentsExtended | undefined {
        return this.commentsExtended;
    }

    /** Durable comment id part. Undefined when no comment carries a durableId. */
    public get CommentsIds(): CommentsIds | undefined {
        return this.commentsIds;
    }

    public get FontTable(): FontWrapper {
        return this.fontWrapper;
    }

    /** The document's theme (word/theme/theme1.xml). */
    public get Theme(): Theme {
        return this.theme;
    }

    /** The parts that drawings, such as charts, add to the package when it is written. */
    public get PackageParts(): PackageParts {
        return this.packageParts;
    }

    /**
     * The document's macros, when it has any: its VBA project (word/vbaProject.bin), the events of the document it
     * handles (word/vbaData.xml), and the project's relationships, to the events.
     */
    public get Macros(): FileMacros | undefined {
        return this.macros;
    }

    /**
     * The document's sources, when it has a bibliography: the part they're in (customXml/item1.xml), its properties
     * (customXml/itemProps1.xml), and its relationships, to its properties.
     */
    public get Bibliography(): FileBibliography | undefined {
        return this.bibliography;
    }
}
