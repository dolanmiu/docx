/**
 * What a document's styles say about its paragraphs: which are headings, and which are in lists.
 *
 * @module
 */
import type { XmlElement } from "docx";

import { childOf, childrenOf, valueOf } from "./blocks";

/** What a paragraph is, from its own formatting and its style's */
export type ParagraphFormat = {
    readonly style?: string;
    readonly headingLevel?: number;
    readonly list?: { readonly level: number };
};

// Word shows styles with these names as headings, whether or not they have an outline level
const HEADING_NAME = /^heading ([1-9])$/i;

/** The number a heading's outline level (`w:outlineLvl`) comes to, from 1. The level 9 is body text's */
const headingLevelOf = (outlineLevel: string | undefined): number | undefined => {
    const level = Number(outlineLevel);
    return level >= 0 && level < 9 ? level + 1 : undefined;
};

/**
 * Creates a function that reads a paragraph's format.
 *
 * @param styles - The document's styles, `w:styles`
 */
export const paragraphFormatReader = (styles: XmlElement | undefined): ((paragraph: XmlElement) => ParagraphFormat) => {
    const stylesById = new Map(
        childrenOf(styles)
            .filter(({ name }) => name === "w:style")
            .map((style) => [String(style.attributes?.["w:styleId"]), style]),
    );
    // The style of paragraphs that don't give one, or that give one the document doesn't have, which is usually Normal
    const defaultStyle = [...stylesById].find(
        ([, { attributes }]) => attributes?.["w:type"] === "paragraph" && /^(1|true|on)$/.test(String(attributes["w:default"])),
    )?.[0];
    /** A style and those it is based on, the nearest first. A style can't be based on itself, however far up */
    const chainOf = (id: string | undefined, seen: readonly XmlElement[] = []): readonly XmlElement[] => {
        const style = id === undefined ? undefined : stylesById.get(id);
        return style === undefined || seen.includes(style) ? seen : chainOf(valueOf(style, "w:basedOn"), [...seen, style]);
    };

    return (paragraph) => {
        const properties = childOf(paragraph, "w:pPr");
        const style = valueOf(properties, "w:pStyle");
        const chain = chainOf(style !== undefined && stylesById.has(style) ? style : defaultStyle);
        // The paragraph's own properties, then its style's, then those of the styles that one is based on
        const formats = [properties, ...chain.map((element) => childOf(element, "w:pPr"))];
        const first = (read: (format: XmlElement | undefined) => string | undefined): string | undefined =>
            formats.map(read).find((value) => value !== undefined);

        const outlineLevel = first((format) => valueOf(format, "w:outlineLvl"));
        const [, nameLevel] = chain.map((element) => HEADING_NAME.exec(String(valueOf(element, "w:name")))).find((match) => match) ?? [];
        const headingLevel = outlineLevel === undefined && nameLevel ? Number(nameLevel) : headingLevelOf(outlineLevel);
        // The list 0 takes a paragraph out of its style's list
        const listId = first((format) => valueOf(childOf(format, "w:numPr"), "w:numId")) ?? "0";
        const listLevel = first((format) => valueOf(childOf(format, "w:numPr"), "w:ilvl")) ?? "0";

        return {
            ...(style === undefined ? {} : { style }),
            ...(headingLevel === undefined ? {} : { headingLevel }),
            ...(listId === "0" ? {} : { list: { level: Number(listLevel) } }),
        };
    };
};
