/**
 * Styles module for WordprocessingML documents.
 *
 * This module provides style definitions for paragraphs, characters and tables.
 *
 * Reference: http://officeopenxml.com/WPstyles.php
 *
 * @module
 */
import type { IDefaultStylesOptions } from "@file/styles/factory";
import { type BaseXmlComponent, type IContext, type IXmlableObject, type ImportedXmlComponent, XmlComponent } from "@file/xml-components";

import { StyleForCharacter, StyleForParagraph, StyleForTable, isDefaultTableOfContentsStyle } from "./style";
import type { ICharacterStyleOptions } from "./style/character-style";
import type { IParagraphStyleOptions } from "./style/paragraph-style";
import type { ITableStyleOptions } from "./style/table-style";

/**
 * Options for configuring document styles.
 *
 * @property default - Default styles for document, headings, and common elements
 * @property initialStyles - Initial base XML component for styles root element
 * @property paragraphStyles - Array of custom paragraph style definitions
 * @property characterStyles - Array of custom character style definitions
 * @property tableStyles - Array of custom table style definitions
 * @property importedStyles - Array of styles imported from external sources
 *
 * @see {@link Styles}
 */
export type IStylesOptions = {
    /**
     * Default styles for document, headings, and common elements. With `externalStyles`, each one given here takes the
     * place of the external style with its id, or of the external document defaults
     */
    readonly default?: IDefaultStylesOptions;
    /** Initial base XML component for styles root element */
    readonly initialStyles?: BaseXmlComponent;
    /** Array of custom paragraph style definitions. Each takes the place of a default or external style with its id */
    readonly paragraphStyles?: readonly IParagraphStyleOptions[];
    /** Array of custom character style definitions. Each takes the place of a default or external style with its id */
    readonly characterStyles?: readonly ICharacterStyleOptions[];
    /**
     * Array of custom table style definitions, which a `Table` takes by giving its id as `style`. Each takes the place of
     * a default or external style with its id
     */
    readonly tableStyles?: readonly ITableStyleOptions[];
    /** Array of styles imported from external sources */
    readonly importedStyles?: readonly (XmlComponent | StyleForParagraph | StyleForCharacter | ImportedXmlComponent)[];
};

/** The name of a formatted element, such as `w:style`, or `_attr` for its parent's attributes */
const nameOf = (child: unknown): string | undefined => (typeof child === "object" ? Object.keys(child as object)[0] : undefined);

/** The attributes of a formatted `w:style` */
const attributesOf = (style: IXmlableObject): Record<string, unknown> | undefined =>
    [style["w:style"]].flat().find((part) => part._attr)?._attr;

/** The id of a formatted `w:style` */
const styleIdOf = (style: IXmlableObject): string | undefined => attributesOf(style)?.["w:styleId"] as string | undefined;

/** The name of a formatted `w:style`, in lower case, as Word compares the names of its built-in styles */
const styleNameOf = (style: IXmlableObject): string | undefined => {
    const name = [style["w:style"]].flat().find((part) => nameOf(part) === "w:name")?.["w:name"]?._attr?.["w:val"];
    return name === undefined ? undefined : String(name).toLowerCase();
};

/** Whether a formatted element is a style of a type, as a `w:style` is a paragraph style when its type isn't given */
const isStyleOfType = (child: unknown, type: string): child is IXmlableObject =>
    nameOf(child) === "w:style" && (attributesOf(child as IXmlableObject)?.["w:type"] ?? "paragraph") === type;

/** Whether a formatted element is a paragraph style, as a `w:style` is when its type isn't given */
const isParagraphStyle = (child: unknown): child is IXmlableObject => isStyleOfType(child, "paragraph");

/** Whether a formatted element is a style marked as the default for its type */
const isDefaultStyleOfType = (child: unknown, type: string): boolean => {
    const attributes = isStyleOfType(child, type) ? attributesOf(child) : undefined;
    // ST_OnOff is off as 0, false or off
    return attributes?.["w:default"] !== undefined && !["0", "false", "off"].includes(String(attributes["w:default"]));
};

/**
 * The id of the style marked as the default for each type when no style of the type is: Normal for paragraphs, Default
 * Paragraph Font for text, and Normal Table for tables
 */
const DEFAULT_STYLE_IDS = { paragraph: "Normal", character: "DefaultParagraphFont", table: "TableNormal" } as const;

/** A formatted `w:style`, marked as the default for its type */
const markedAsDefault = (style: IXmlableObject): IXmlableObject => ({
    "w:style": [style["w:style"]].flat().map((part) => (part._attr ? { _attr: { ...part._attr, "w:default": "1" } } : part)),
});

/**
 * Represents the styles definitions in a WordprocessingML document.
 *
 * The styles element contains document defaults, latent styles, and
 * individual style definitions for paragraphs, characters and tables. Styles provide
 * a way to define consistent formatting across a document.
 *
 * Reference: http://officeopenxml.com/WPstyles.php
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_Styles">
 *   <xsd:sequence>
 *     <xsd:element name="docDefaults" type="CT_DocDefaults" minOccurs="0"/>
 *     <xsd:element name="latentStyles" type="CT_LatentStyles" minOccurs="0" maxOccurs="1"/>
 *     <xsd:element name="style" type="CT_Style" minOccurs="0" maxOccurs="unbounded"/>
 *   </xsd:sequence>
 * </xsd:complexType>
 * ```
 *
 * @example
 * ```typescript
 * // Create styles with custom paragraph and character styles
 * new Styles({
 *   paragraphStyles: [{
 *     id: "CustomHeading",
 *     name: "Custom Heading",
 *     basedOn: "Normal",
 *     run: { bold: true, size: 28 }
 *   }],
 *   characterStyles: [{
 *     id: "Highlight",
 *     name: "Highlight",
 *     run: { color: "FF0000" }
 *   }]
 * });
 * ```
 */
export class Styles extends XmlComponent {
    public constructor(options: IStylesOptions) {
        super("w:styles");

        if (options.initialStyles) {
            this.root.push(options.initialStyles);
        }

        if (options.importedStyles) {
            for (const style of options.importedStyles) {
                this.root.push(style);
            }
        }

        if (options.paragraphStyles) {
            for (const style of options.paragraphStyles) {
                this.root.push(new StyleForParagraph(style));
            }
        }

        if (options.characterStyles) {
            for (const style of options.characterStyles) {
                this.root.push(new StyleForCharacter(style));
            }
        }

        if (options.tableStyles) {
            for (const style of options.tableStyles) {
                this.root.push(new StyleForTable(style));
            }
        }
    }

    /**
     * Writes the styles in the schema's order: the document defaults, the latent styles, then the styles. A style id
     * can only be used once, so a style replaces an earlier one with its id. That way external styles replace docx's
     * default styles, and paragraph, character and table styles replace the default and imported ones. docx's TOC 1 to
     * TOC 9 styles are also replaced by a paragraph style with their name, such as a template's in another language, with
     * an id of its own. Of several document defaults, or several latent styles, the last is kept. Normal is marked as the
     * default paragraph style when no paragraph style is, Default Paragraph Font as the default character style when no
     * character style is, and Normal Table as the default table style when no table style is.
     */
    public prepForXml(context: IContext): IXmlableObject {
        const xml = super.prepForXml(context) as IXmlableObject;
        const children: unknown = xml["w:styles"];
        if (!Array.isArray(children)) {
            return xml;
        }
        const named = (name: string): readonly unknown[] => children.filter((child) => nameOf(child) === name);
        const ids = children.map((child) => (nameOf(child) === "w:style" ? styleIdOf(child) : undefined));
        const unique = children.filter(
            (child, index) =>
                !["_attr", "w:docDefaults", "w:latentStyles"].includes(nameOf(child) as string) &&
                (ids[index] === undefined || ids.lastIndexOf(ids[index]) === index),
        );
        // The names of the paragraph styles other than docx's TOC styles. A character style can't take their place, as an
        // entry is a paragraph
        const otherNames = new Set(
            unique.filter((child) => isParagraphStyle(child) && !isDefaultTableOfContentsStyle(child)).map(styleNameOf),
        );
        const kept = unique.filter(
            (child) => !isDefaultTableOfContentsStyle(child as object) || !otherNames.has(styleNameOf(child as IXmlableObject)),
        );
        // Word takes Normal as the default paragraph style when no style is marked as the default, such as when Normal
        // comes from paragraphStyles. Other applications need the mark: Pages draws math tiny without it. Word only takes
        // Normal Table as the default table style with the mark, such as when it comes from tableStyles: without it, tables
        // without a style lose Normal Table's cell margins
        const unmarked = Object.entries(DEFAULT_STYLE_IDS).filter(([type]) => !kept.some((child) => isDefaultStyleOfType(child, type)));
        const styles = kept.map((child) =>
            unmarked.some(([type, id]) => isStyleOfType(child, type) && styleIdOf(child) === id) ? markedAsDefault(child) : child,
        );
        return {
            "w:styles": [...named("_attr"), ...named("w:docDefaults").slice(-1), ...named("w:latentStyles").slice(-1), ...styles],
        };
    }
}
