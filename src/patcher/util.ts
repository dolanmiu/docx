/**
 * Utility functions for XML manipulation in document patching.
 *
 * @module
 */

import { DocumentAttributeNamespaces } from "@file/document";
import { type XmlElement as Element, parseXml } from "@util/xml";

/**
 * The text of a part, which is UTF-8. A byte order mark at its start is kept, as JSZip, which docx used to unzip with,
 * kept it.
 *
 * @param bytes - The part's bytes
 * @returns The part's text
 */
export const decodeUtf8 = (bytes: Uint8Array): string => new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);

/**
 * Converts XML string to JSON element structure.
 *
 * Parses XML text into a JavaScript object representation that can be
 * manipulated programmatically. Preserves spaces between elements for
 * accurate text handling.
 *
 * @param xmlData - The XML string to parse
 * @returns Parsed XML as an Element object
 *
 * @example
 * ```typescript
 * const element = toJson('<w:p><w:r><w:t>Hello</w:t></w:r></w:p>');
 * ```
 */
export const toJson = (xmlData: string): Element => {
    const xmlObj = parseXml(xmlData, { keepWhitespaceText: true });
    return xmlObj;
};

/** Whether a part is in UTF-16, which its byte order mark says */
export const isUtf16 = (bytes: Uint8Array): boolean => (bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff);

/**
 * Parses a part, in UTF-16 or UTF-8, as XML can be in either. Parts are written in UTF-8, so that is the encoding the XML
 * declaration of one in UTF-16 is given.
 *
 * @param bytes - The part's bytes
 * @returns The part's XML
 */
export const parsePart = (bytes: Uint8Array): Element => {
    if (!isUtf16(bytes)) {
        return toJson(decodeUtf8(bytes));
    }
    const part = toJson(new TextDecoder(bytes[0] === 0xff ? "utf-16le" : "utf-16be").decode(bytes));
    if (part.declaration?.attributes) {
        // eslint-disable-next-line functional/immutable-data
        part.declaration.attributes.encoding = "UTF-8";
    }
    return part;
};

/**
 * Creates text element contents from a text string.
 *
 * Generates the element contents of a text node (w:t), which are empty for
 * empty text. Used when creating new text runs during replacement operations.
 *
 * @param text - The text content to wrap in element structure
 * @returns Array of XML elements representing the text
 *
 * @example
 * ```typescript
 * const elements = createTextElementContents("Hello World");
 * // Returns XML elements for <w:t>Hello World</w:t>
 * ```
 */
export const createTextElementContents = (text: string): Element[] => (text ? [{ type: "text", text }] : []);

/**
 * Adds xml:space="preserve" attribute to an element.
 *
 * The xml:space attribute instructs XML processors to preserve whitespace
 * in the element's content. This is important when text contains leading
 * or trailing spaces that must be maintained.
 *
 * @param element - The element to patch
 * @returns New element with xml:space attribute added
 *
 * @example
 * ```typescript
 * const patched = patchSpaceAttribute(textElement);
 * // Adds xml:space="preserve" to maintain whitespace
 * ```
 */
export const patchSpaceAttribute = (element: Element): Element => ({
    ...element,
    attributes: {
        "xml:space": "preserve",
    },
});

/**
 * An element's name without its namespace prefix, which a document may choose, such as "Relationships" for
 * `pr:Relationships`.
 */
export const localName = (element: Element): string | undefined => element.name?.slice(element.name.indexOf(":") + 1);

/**
 * The children of the root of one of the package's own parts, its content types or a part's relationships, which can be
 * added to, with the name to give a new child: its local name in the root's namespace, such as `pr:Relationship` in a
 * `pr:Relationships`.
 *
 * The root is found by its local name, as the Open Packaging Conventions allow it any prefix, though Word, LibreOffice
 * and docx write none. A part without the root has no children, and what is added to them isn't kept.
 *
 * @param part - The part, parsed
 * @param root - The root's local name
 */
export const packageElementsOf = (
    part: Element,
    root: "Types" | "Relationships",
): { readonly elements: Element[]; readonly nameOf: (name: string) => string } => {
    const element = part.elements?.find((child) => localName(child) === root);
    if (element === undefined) {
        return { elements: [], nameOf: (name) => name };
    }
    // An empty root, such as <Relationships/>, is given its list of children, so what is added to it is kept
    // eslint-disable-next-line functional/immutable-data
    element.elements ??= [];
    const prefix = element.name!.slice(0, element.name!.indexOf(":") + 1);
    return { elements: element.elements, nameOf: (name) => `${prefix}${name}` };
};

/**
 * Retrieves first-level child elements by parent element name.
 *
 * Finds the first element with the specified name and returns its children, which elements can be added to.
 * Used to access collections like relationship elements or content type definitions.
 *
 * @param relationships - The parent XML element to search
 * @param id - The element name to find
 * @returns Array of child elements
 *
 * @example
 * ```typescript
 * const rels = getFirstLevelElements(relationshipsXml, "Relationships");
 * // Returns array of Relationship elements
 * ```
 */
export const getFirstLevelElements = (relationships: Element, id: string): Element[] => {
    const parent = relationships.elements?.find((e) => e.name === id);
    if (parent === undefined) {
        return [];
    }
    // An empty element, such as <Relationships/>, is given its list of children, so what is added to it is kept
    // eslint-disable-next-line functional/immutable-data
    parent.elements ??= [];
    return parent.elements;
};

/**
 * Checks the delimiters of a template's placeholders, which must be more than spaces.
 *
 * @param delimiters - The delimiters, such as `{{` and `}}`
 * @throws Error if either delimiter is empty or only spaces
 */
export const checkPlaceholderDelimiters = (delimiters: { readonly start: string; readonly end: string } | undefined): void => {
    if (!delimiters?.start.trim() || !delimiters?.end.trim()) {
        throw new Error("Both start and end delimiters must be non-empty strings.");
    }
};

/**
 * The name a part's root gives `mc:Ignorable`, which can only be there once. The prefix isn't always "mc", such as in
 * documents from Word 2008 for Mac, whose is "ve".
 */
export const ignorableNameIn = (attributes: Element["attributes"] = {}): string =>
    Object.keys(attributes).find(
        (name) =>
            name.endsWith(":Ignorable") && attributes[`xmlns:${name.slice(0, -":Ignorable".length)}`] === DocumentAttributeNamespaces.mc,
    ) ?? "mc:Ignorable";
