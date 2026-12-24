/**
 * Factory module for creating default document styles.
 *
 * Provides a factory class that creates pre-configured styles for common document elements.
 *
 * Reference: http://officeopenxml.com/WPstyles.php
 *
 * @module
 */
import type { XmlComponent } from "@file/xml-components";
import { universalMeasureToTwips } from "@util/values";

import { DocumentAttributes } from "../document/document-attributes";
import { DocumentDefaults, type IDocumentDefaultsOptions } from "./defaults";
import {
    BibliographyStyle,
    CaptionStyle,
    DefaultParagraphFontStyle,
    EndnoteReferenceStyle,
    EndnoteText,
    EndnoteTextChar,
    FootnoteReferenceStyle,
    FootnoteText,
    FootnoteTextChar,
    Heading1Style,
    Heading2Style,
    Heading3Style,
    Heading4Style,
    Heading5Style,
    Heading6Style,
    HyperlinkStyle,
    type IBaseCharacterStyleOptions,
    type IBaseParagraphStyleOptions,
    LineNumberStyle,
    ListParagraph,
    NormalTableStyle,
    StrongStyle,
    StyleForParagraph,
    TableOfContentsStyle,
    TitleStyle,
} from "./style";
import type { IStylesOptions } from "./styles";

/**
 * Options for configuring default document styles.
 *
 * Allows customization of built-in styles for common document elements.
 *
 * @property document - Document-wide default formatting
 * @property title - Title paragraph style options
 * @property heading1 - Heading 1 paragraph style options
 * @property heading2 - Heading 2 paragraph style options
 * @property heading3 - Heading 3 paragraph style options
 * @property heading4 - Heading 4 paragraph style options
 * @property heading5 - Heading 5 paragraph style options
 * @property heading6 - Heading 6 paragraph style options
 * @property strong - Strong paragraph style options
 * @property listParagraph - List paragraph style options
 * @property caption - Caption paragraph style options
 * @property bibliography - Bibliography paragraph style options
 * @property hyperlink - Hyperlink character style options
 * @property footnoteReference - Footnote reference character style options
 * @property footnoteText - Footnote text paragraph style options
 * @property footnoteTextChar - Footnote text character style options
 * @property lineNumber - Line number character style options
 */
export type IDefaultStylesOptions = {
    /** Document-wide default formatting */
    readonly document?: IDocumentDefaultsOptions;
    /** Title paragraph style options */
    readonly title?: IBaseParagraphStyleOptions;
    /** Heading 1 paragraph style options */
    readonly heading1?: IBaseParagraphStyleOptions;
    /** Heading 2 paragraph style options */
    readonly heading2?: IBaseParagraphStyleOptions;
    /** Heading 3 paragraph style options */
    readonly heading3?: IBaseParagraphStyleOptions;
    /** Heading 4 paragraph style options */
    readonly heading4?: IBaseParagraphStyleOptions;
    /** Heading 5 paragraph style options */
    readonly heading5?: IBaseParagraphStyleOptions;
    /** Heading 6 paragraph style options */
    readonly heading6?: IBaseParagraphStyleOptions;
    /** Strong paragraph style options */
    readonly strong?: IBaseParagraphStyleOptions;
    /** List paragraph style options */
    readonly listParagraph?: IBaseParagraphStyleOptions;
    /**
     * The style of captions (`style: "Caption"`), such as "Table 1" above a table. Options given replace the style's
     * own, so a `run` replaces its italic, size and color
     */
    readonly caption?: IBaseParagraphStyleOptions;
    /**
     * The style of the paragraphs of bibliographies, the lists of sources that `Bibliography` from `docx/bibliography`
     * writes. It has no formatting of its own, as each style of citation, such as APA, indents them itself
     */
    readonly bibliography?: IBaseParagraphStyleOptions;
    /** Hyperlink character style options */
    readonly hyperlink?: IBaseCharacterStyleOptions;
    /** Footnote reference character style options */
    readonly footnoteReference?: IBaseCharacterStyleOptions;
    /** Footnote text paragraph style options */
    readonly footnoteText?: IBaseParagraphStyleOptions;
    /** Footnote text character style options */
    readonly footnoteTextChar?: IBaseCharacterStyleOptions;
    readonly endnoteReference?: IBaseCharacterStyleOptions;
    readonly endnoteText?: IBaseParagraphStyleOptions;
    readonly endnoteTextChar?: IBaseCharacterStyleOptions;
    /** The formatting of a section's line numbers (`lineNumbers`), such as their font, size and color */
    readonly lineNumber?: IBaseCharacterStyleOptions;
};

/**
 * How much more Word indents each level of a table of contents than the level above, in twips: the size of the Normal
 * style's font. docx's Normal has no formatting, so that is the document's default size, or 10 points without one.
 */
const tableOfContentsLevelIndentOf = (options: IDefaultStylesOptions): number => {
    const size = options.document?.run?.size;
    if (size === undefined) {
        return 200;
    }
    // A number is in half points, so ten times it is in twips
    return Math.round(typeof size === "number" ? size * 10 : universalMeasureToTwips(size));
};

/** The styles of the entries at each level of a table of contents, TOC 1 to TOC 9 */
type TableOfContentsStyles = Readonly<Record<`tableOfContents${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}`, XmlComponent>>;

/** The styles of the entries at each level of a table of contents, as Word adds them */
const createTableOfContentsStyles = (levelIndent: number): TableOfContentsStyles => ({
    tableOfContents1: new TableOfContentsStyle(1, levelIndent),
    tableOfContents2: new TableOfContentsStyle(2, levelIndent),
    tableOfContents3: new TableOfContentsStyle(3, levelIndent),
    tableOfContents4: new TableOfContentsStyle(4, levelIndent),
    tableOfContents5: new TableOfContentsStyle(5, levelIndent),
    tableOfContents6: new TableOfContentsStyle(6, levelIndent),
    tableOfContents7: new TableOfContentsStyle(7, levelIndent),
    tableOfContents8: new TableOfContentsStyle(8, levelIndent),
    tableOfContents9: new TableOfContentsStyle(9, levelIndent),
});

/**
 * docx's default styles, each under the option of `styles.default` that configures it, and Normal, the default
 * character and table styles and the TOC 1 to TOC 9 styles.
 *
 * @internal
 */
export const createDefaultStyles = (
    options: IDefaultStylesOptions = {},
): {
    readonly normal: XmlComponent;
    readonly defaultParagraphFont: XmlComponent;
    readonly normalTable: XmlComponent;
} & TableOfContentsStyles & {
        readonly [Key in keyof IDefaultStylesOptions]-?: XmlComponent;
    } => ({
    // The style of paragraphs that don't name one, which the headings and others are based on. It has no formatting, so
    // it changes nothing in Word, which takes Normal as the default paragraph style anyway. A style with its id, such as
    // one in paragraphStyles or externalStyles, takes its place
    normal: new StyleForParagraph({ id: "Normal", name: "Normal", quickFormat: true }),
    // The default style of text, which the character styles are based on. A style with its id, such as one in
    // externalStyles, takes its place
    defaultParagraphFont: new DefaultParagraphFontStyle(),
    // The default style of tables, with the cell margins Word gives the tables it makes. A style with its id, such as
    // one in externalStyles, takes its place
    normalTable: new NormalTableStyle(),
    document: new DocumentDefaults(options.document ?? {}),
    title: new TitleStyle({
        run: {
            size: 56,
        },
        ...options.title,
    }),
    heading1: new Heading1Style({
        run: {
            color: "2E74B5",
            size: 32,
        },
        ...options.heading1,
    }),
    heading2: new Heading2Style({
        run: {
            color: "2E74B5",
            size: 26,
        },
        ...options.heading2,
    }),
    heading3: new Heading3Style({
        run: {
            color: "1F4D78",
            size: 24,
        },
        ...options.heading3,
    }),
    heading4: new Heading4Style({
        run: {
            color: "2E74B5",
            italics: true,
        },
        ...options.heading4,
    }),
    heading5: new Heading5Style({
        run: {
            color: "2E74B5",
        },
        ...options.heading5,
    }),
    heading6: new Heading6Style({
        run: {
            color: "1F4D78",
        },
        ...options.heading6,
    }),
    strong: new StrongStyle({
        run: {
            bold: true,
        },
        ...options.strong,
    }),
    listParagraph: new ListParagraph(options.listParagraph || {}),
    caption: new CaptionStyle(options.caption || {}),
    bibliography: new BibliographyStyle(options.bibliography || {}),
    // The styles of the entries of tables of contents, as Word adds them. A style with their id, or a paragraph style with
    // their name, such as one in paragraphStyles or externalStyles, takes their place
    ...createTableOfContentsStyles(tableOfContentsLevelIndentOf(options)),
    hyperlink: new HyperlinkStyle(options.hyperlink || {}),
    footnoteReference: new FootnoteReferenceStyle(options.footnoteReference || {}),
    footnoteText: new FootnoteText(options.footnoteText || {}),
    footnoteTextChar: new FootnoteTextChar(options.footnoteTextChar || {}),
    endnoteReference: new EndnoteReferenceStyle(options.endnoteReference || {}),
    endnoteText: new EndnoteText(options.endnoteText || {}),
    endnoteTextChar: new EndnoteTextChar(options.endnoteTextChar || {}),
    lineNumber: new LineNumberStyle(options.lineNumber || {}),
});

/**
 * Factory for creating default document styles.
 *
 * This factory creates a complete set of default styles for common document elements
 * such as headings, hyperlinks, and footnotes with sensible default formatting.
 *
 * @example
 * ```typescript
 * // Create default styles with custom heading colors
 * const factory = new DefaultStylesFactory();
 * const styles = factory.newInstance({
 *   heading1: {
 *     run: { color: "FF0000", size: 32 }
 *   },
 *   heading2: {
 *     run: { color: "00FF00", size: 26 }
 *   }
 * });
 * ```
 */
export class DefaultStylesFactory {
    public newInstance(options: IDefaultStylesOptions = {}): IStylesOptions {
        const documentAttributes = new DocumentAttributes(["mc", "r", "w", "w14", "w15"], "w14 w15");
        return {
            initialStyles: documentAttributes,
            importedStyles: Object.values(createDefaultStyles(options)),
        };
    }
}
