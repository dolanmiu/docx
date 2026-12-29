/**
 * Deleted content module for track changes.
 *
 * Reference: ISO/IEC 29500-1, §17.3.3.7 (Deleted Text) and §17.16.13 (Deleted Field Code)
 *
 * @module
 */
import type { IXmlableObject } from "@file/xml-components";

// The names of text and of a field's code in a deletion
const DELETED_NAMES: Readonly<Record<string, string>> = { "w:t": "w:delText", "w:instrText": "w:delInstrText" };

// What the text is in. The text of a drawing, such as a shape, is in paragraphs of its own
const HOLDERS: ReadonlySet<string> = new Set(["w:del", "w:r"]);

/** Writes the text and field codes in a `w:del` as deleted ones */
export const withDeletedNames = (xml: IXmlableObject): IXmlableObject => {
    const [[name, content]] = Object.entries(xml);
    if (HOLDERS.has(name) && Array.isArray(content)) {
        return { [name]: content.map((child) => (typeof child === "string" ? child : withDeletedNames(child as IXmlableObject))) };
    }
    return name in DELETED_NAMES ? { [DELETED_NAMES[name]]: content } : xml;
};
