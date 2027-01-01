/**
 * Default styles module for WordprocessingML documents.
 *
 * Provides pre-configured style classes for common document elements like headings,
 * hyperlinks, and footnotes.
 *
 * Reference: http://officeopenxml.com/WPstyles.php
 *
 * @module
 */
import { LineRuleType } from "@file/paragraph";
import { UnderlineType } from "@file/paragraph/run/underline";
import { TableProperties } from "@file/table/table-properties";
import { WidthType } from "@file/table/table-width";
import type { IContext, IXmlableObject } from "@file/xml-components";

import { type IBaseCharacterStyleOptions, StyleForCharacter } from "./character-style";
import { type IBaseParagraphStyleOptions, type IParagraphStyleOptions, StyleForParagraph } from "./paragraph-style";
import { Style } from "./style";

/**
 * Base class for heading styles.
 *
 * Provides common configuration for heading styles, including basedOn="Normal"
 * and quickFormat enabled.
 *
 * @example
 * ```typescript
 * // Typically extended by specific heading classes
 * new HeadingStyle({
 *   id: "CustomHeading",
 *   name: "Custom Heading",
 *   run: { bold: true, size: 28 }
 * });
 * ```
 */
export class HeadingStyle extends StyleForParagraph {
    public constructor(options: IParagraphStyleOptions) {
        super({
            basedOn: "Normal",
            next: "Normal",
            quickFormat: true,
            ...options,
        });
    }
}

/**
 * Represents the Title paragraph style.
 *
 * Used for document titles with larger font size and emphasis.
 *
 * @example
 * ```typescript
 * new TitleStyle({
 *   run: { size: 56, bold: true }
 * });
 * ```
 */
export class TitleStyle extends HeadingStyle {
    public constructor(options: IBaseParagraphStyleOptions) {
        super({
            id: "Title",
            name: "Title",
            ...options,
        });
    }
}

/**
 * Represents the Heading 1 paragraph style.
 *
 * First-level heading style for major document sections.
 *
 * @example
 * ```typescript
 * new Heading1Style({
 *   run: { size: 32, color: "2E74B5" }
 * });
 * ```
 */
export class Heading1Style extends HeadingStyle {
    public constructor(options: IBaseParagraphStyleOptions) {
        super({
            id: "Heading1",
            name: "heading 1",
            ...options,
        });
    }
}

/**
 * Represents the Heading 2 paragraph style.
 *
 * Second-level heading style for subsections.
 */
export class Heading2Style extends HeadingStyle {
    public constructor(options: IBaseParagraphStyleOptions) {
        super({
            id: "Heading2",
            name: "heading 2",
            ...options,
        });
    }
}

/**
 * Represents the Heading 3 paragraph style.
 *
 * Third-level heading style for sub-subsections.
 */
export class Heading3Style extends HeadingStyle {
    public constructor(options: IBaseParagraphStyleOptions) {
        super({
            id: "Heading3",
            name: "heading 3",
            ...options,
        });
    }
}

/**
 * Represents the Heading 4 paragraph style.
 *
 * Fourth-level heading style for nested sections.
 */
export class Heading4Style extends HeadingStyle {
    public constructor(options: IBaseParagraphStyleOptions) {
        super({
            id: "Heading4",
            name: "heading 4",
            ...options,
        });
    }
}

/**
 * Represents the Heading 5 paragraph style.
 *
 * Fifth-level heading style for deeply nested sections.
 */
export class Heading5Style extends HeadingStyle {
    public constructor(options: IBaseParagraphStyleOptions) {
        super({
            id: "Heading5",
            name: "heading 5",
            ...options,
        });
    }
}

/**
 * Represents the Heading 6 paragraph style.
 *
 * Sixth-level heading style for the deepest nested sections.
 */
export class Heading6Style extends HeadingStyle {
    public constructor(options: IBaseParagraphStyleOptions) {
        super({
            id: "Heading6",
            name: "heading 6",
            ...options,
        });
    }
}

/**
 * Represents the Strong character style.
 *
 * Used for emphasizing important text with bold formatting. Word reserves the name for a character style.
 */
export class StrongStyle extends StyleForCharacter {
    public constructor(options: IBaseCharacterStyleOptions) {
        super({
            id: "Strong",
            name: "Strong",
            basedOn: "DefaultParagraphFont",
            uiPriority: 22,
            quickFormat: true,
            ...options,
        });
    }
}

/**
 * Represents the List Paragraph style.
 *
 * Used for paragraphs within numbered or bulleted lists.
 */
export class ListParagraph extends StyleForParagraph {
    public constructor(options: IBaseParagraphStyleOptions) {
        super({
            id: "ListParagraph",
            name: "List Paragraph",
            basedOn: "Normal",
            quickFormat: true,
            ...options,
        });
    }
}

/**
 * Represents the Caption paragraph style.
 *
 * Word gives the captions it inserts (References > Insert Caption) the paragraph style named "caption", and this is that
 * style as Word writes it: small italic text in the theme's second dark color, with space after it.
 */
export class CaptionStyle extends StyleForParagraph {
    public constructor(options: IBaseParagraphStyleOptions) {
        super({
            id: "Caption",
            name: "caption",
            basedOn: "Normal",
            next: "Normal",
            uiPriority: 35,
            semiHidden: true,
            unhideWhenUsed: true,
            quickFormat: true,
            paragraph: {
                spacing: {
                    after: 200,
                },
            },
            run: {
                italics: true,
                color: { theme: "dark2" },
                size: 18,
            },
            ...options,
        });
    }
}

/**
 * Represents the Bibliography paragraph style.
 *
 * Word gives the paragraphs of the bibliographies it writes (References > Bibliography) the paragraph style named
 * "Bibliography", and this is that style as Word writes it. It has no formatting of its own: each style of citation,
 * such as APA, indents the paragraphs of its bibliography itself.
 */
export class BibliographyStyle extends StyleForParagraph {
    public constructor(options: IBaseParagraphStyleOptions) {
        super({
            id: "Bibliography",
            name: "Bibliography",
            basedOn: "Normal",
            next: "Normal",
            uiPriority: 37,
            unhideWhenUsed: true,
            ...options,
        });
    }
}

// The formatted TOC 1 to TOC 9 styles of docx's own, which a style of the document's with their name replaces
const tableOfContentsStyles = new WeakSet<object>();

/**
 * Whether a formatted style is one of docx's TOC 1 to TOC 9 styles, which a style with its name replaces, such as one in
 * a template saved by Word in another language, with an id of its own.
 */
export const isDefaultTableOfContentsStyle = (style: object): boolean => tableOfContentsStyles.has(style);

/**
 * Represents a TOC 1 to TOC 9 paragraph style, the style of the entries at a level of a table of contents.
 *
 * Word gives the entries it writes the paragraph styles named "toc 1" to "toc 9", and adds the styles when the
 * document doesn't have them: with 5 points of space after, and each level indented by the size of the Normal style's
 * font more than the level above. Without them, LibreOffice indents no level once it updates the table. Like Word's,
 * they are hidden until they are used.
 */
export class TableOfContentsStyle extends StyleForParagraph {
    /**
     * @param level - The level of the entries, 1 to 9
     * @param levelIndent - How much more each level is indented than the level above, in twips
     */
    public constructor(level: number, levelIndent: number) {
        super({
            id: `TOC${level}`,
            name: `toc ${level}`,
            basedOn: "Normal",
            next: "Normal",
            uiPriority: 39,
            semiHidden: true,
            unhideWhenUsed: true,
            paragraph: {
                spacing: {
                    after: 100,
                },
                ...(level > 1 ? { indent: { left: (level - 1) * levelIndent } } : {}),
            },
        });
    }

    public prepForXml(context: IContext): IXmlableObject {
        const xml = super.prepForXml(context) as IXmlableObject;
        tableOfContentsStyles.add(xml);
        return xml;
    }
}

/**
 * Represents the Footnote Text paragraph style.
 *
 * Used for the text content of footnotes with smaller font size and tighter spacing.
 */
export class FootnoteText extends StyleForParagraph {
    public constructor(options: IBaseParagraphStyleOptions) {
        super({
            id: "FootnoteText",
            name: "footnote text",
            link: "FootnoteTextChar",
            basedOn: "Normal",
            uiPriority: 99,
            semiHidden: true,
            unhideWhenUsed: true,
            paragraph: {
                spacing: {
                    after: 0,
                    line: 240,
                    lineRule: LineRuleType.AUTO,
                },
            },
            run: {
                size: 20,
            },
            ...options,
        });
    }
}

/**
 * Represents the Footnote Reference character style.
 *
 * Used for footnote reference numbers in the main text, displayed as superscript.
 */
export class FootnoteReferenceStyle extends StyleForCharacter {
    public constructor(options: IBaseCharacterStyleOptions) {
        super({
            id: "FootnoteReference",
            name: "footnote reference",
            basedOn: "DefaultParagraphFont",
            semiHidden: true,
            run: {
                superScript: true,
            },
            ...options,
        });
    }
}

/**
 * Represents the Footnote Text Char character style.
 *
 * Character style linked to FootnoteText paragraph style for consistent formatting.
 */
export class FootnoteTextChar extends StyleForCharacter {
    public constructor(options: IBaseCharacterStyleOptions) {
        super({
            id: "FootnoteTextChar",
            name: "Footnote Text Char",
            basedOn: "DefaultParagraphFont",
            link: "FootnoteText",
            semiHidden: true,
            run: {
                size: 20,
            },
            ...options,
        });
    }
}

/**
 * Represents the Endnote Text paragraph style.
 *
 * Used for the text content of endnotes with smaller font size and tighter spacing.
 */
export class EndnoteText extends StyleForParagraph {
    public constructor(options: IBaseParagraphStyleOptions) {
        super({
            id: "EndnoteText",
            name: "endnote text",
            link: "EndnoteTextChar",
            basedOn: "Normal",
            uiPriority: 99,
            semiHidden: true,
            unhideWhenUsed: true,
            paragraph: {
                spacing: {
                    after: 0,
                    line: 240,
                    lineRule: LineRuleType.AUTO,
                },
            },
            run: {
                size: 20,
            },
            ...options,
        });
    }
}

/**
 * Represents the Endnote Reference character style.
 *
 * Used for endnote reference numbers in the main text, displayed as superscript.
 */
export class EndnoteReferenceStyle extends StyleForCharacter {
    public constructor(options: IBaseCharacterStyleOptions) {
        super({
            id: "EndnoteReference",
            name: "endnote reference",
            basedOn: "DefaultParagraphFont",
            semiHidden: true,
            run: {
                superScript: true,
            },
            ...options,
        });
    }
}

/**
 * Represents the Endnote Text Char character style.
 *
 * Character style linked to EndnoteText paragraph style for consistent formatting.
 */
export class EndnoteTextChar extends StyleForCharacter {
    public constructor(options: IBaseCharacterStyleOptions) {
        super({
            id: "EndnoteTextChar",
            name: "Endnote Text Char",
            basedOn: "DefaultParagraphFont",
            link: "EndnoteText",
            semiHidden: true,
            run: {
                size: 20,
            },
            ...options,
        });
    }
}

/**
 * Represents the Hyperlink character style.
 *
 * Used for hyperlinks with blue color and single underline formatting.
 */
export class HyperlinkStyle extends StyleForCharacter {
    public constructor(options: IBaseCharacterStyleOptions) {
        super({
            id: "Hyperlink",
            name: "Hyperlink",
            basedOn: "DefaultParagraphFont",
            run: {
                color: "0563C1",
                underline: {
                    type: UnderlineType.SINGLE,
                },
            },
            ...options,
        });
    }
}

/**
 * Represents the Line Number character style.
 *
 * Word draws a section's line numbers in the character style named "line number", whatever its id, so this style
 * formats them. Like Word's, it has no formatting of its own, so line numbers take the document defaults.
 */
export class LineNumberStyle extends StyleForCharacter {
    public constructor(options: IBaseCharacterStyleOptions) {
        super({
            id: "LineNumber",
            name: "line number",
            basedOn: "DefaultParagraphFont",
            semiHidden: true,
            ...options,
        });
    }
}

/**
 * Represents the Default Paragraph Font style, the default style of text, which the other character styles are based on.
 *
 * It has no formatting: Word ignores any in the style with its id.
 */
export class DefaultParagraphFontStyle extends StyleForCharacter {
    public constructor() {
        super({ id: "DefaultParagraphFont", name: "Default Paragraph Font", uiPriority: 1, semiHidden: true });
    }
}

/**
 * Represents the Normal Table style, the default style of tables.
 *
 * It gives cells the margins Word gives the tables it makes: 108 twips (0.075 inches) on the left and right. Without a
 * default table style, Word gives cells no margins, so their text touches the borders, where LibreOffice and other
 * applications use these margins.
 */
export class NormalTableStyle extends Style {
    public constructor() {
        super(
            { type: "table", styleId: "TableNormal", default: true },
            { name: "Normal Table", uiPriority: 99, semiHidden: true, unhideWhenUsed: true },
        );
        this.root.push(
            new TableProperties({
                indent: { size: 0, type: WidthType.DXA },
                cellMargin: { top: 0, left: 108, bottom: 0, right: 108 },
            }),
        );
    }
}
