/**
 * The properties of a patched document, such as its title, which Word shows in File > Info.
 *
 * @module
 */
import type { IPropertiesOptions } from "@file/core-properties";
import type { RelationshipType } from "@file/relationships/relationship/relationship";
import { pathIn, resolveTarget } from "@util/package-paths";
import type { XmlElement as Element } from "@util/xml";

import { appendRelationship, createRelationshipFile, getNextRelationshipIndex, relationshipsOf } from "./relationship-manager";
import { localName, toJson } from "./util";

/**
 * The properties of a document that `patchDocument` sets, with the names `Document` gives them. Word shows `keywords`
 * as the document's tags and `description` as its comments.
 */
export type PatchDocumentProperties = Pick<
    IPropertiesOptions,
    "title" | "subject" | "creator" | "keywords" | "description" | "lastModifiedBy" | "revision"
>;

const PACKAGE_RELATIONSHIPS_PATH = "_rels/.rels";

const NAMESPACES = {
    cp: "http://schemas.openxmlformats.org/package/2006/metadata/core-properties",
    dc: "http://purl.org/dc/elements/1.1/",
} as const;

// The element of each property: its namespace, by its usual prefix, and its name, in the order Document writes them
const ELEMENTS: Readonly<Record<keyof PatchDocumentProperties, { readonly namespace: keyof typeof NAMESPACES; readonly name: string }>> = {
    title: { namespace: "dc", name: "title" },
    subject: { namespace: "dc", name: "subject" },
    creator: { namespace: "dc", name: "creator" },
    keywords: { namespace: "cp", name: "keywords" },
    description: { namespace: "dc", name: "description" },
    lastModifiedBy: { namespace: "cp", name: "lastModifiedBy" },
    revision: { namespace: "cp", name: "revision" },
};

// The text of a property's element. An empty value clears the property
const textOf = (value: string | number): Element[] => (value === "" ? [] : [{ type: "text", text: String(value) }]);

/**
 * The prefix, with its colon, that the root gives a namespace, or none if it's the default one. A root without the
 * namespace is given it with its usual prefix, or with that prefix and a number if the root gives the prefix to another
 * namespace.
 *
 * @param namespace - The namespace's URI
 * @param usualPrefix - The prefix the namespace usually has, without its colon
 */
export const prefixOf = (root: Element, namespace: string, usualPrefix: string): string => {
    const declaration = Object.entries({ ...root.attributes }).find(
        ([name, value]) => (name === "xmlns" || name.startsWith("xmlns:")) && value === namespace,
    )?.[0];
    if (declaration === undefined) {
        let prefix = usualPrefix;
        for (let count = 1; root.attributes?.[`xmlns:${prefix}`] !== undefined; count++) {
            prefix = `${usualPrefix}${count}`;
        }
        root.attributes = { ...root.attributes, [`xmlns:${prefix}`]: namespace };
        return `${prefix}:`;
    }
    return declaration === "xmlns" ? "" : `${declaration.slice("xmlns:".length)}:`;
};

/**
 * The text of a part, in UTF-16, from its byte order mark, or else in UTF-8.
 */
const decode = (bytes: Uint8Array): string => {
    const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8";
    return new TextDecoder(encoding).decode(bytes);
};

/**
 * The package's part at a path, if it has one. The patcher keeps a part in UTF-16, or one whose name doesn't end in
 * .xml, with its other parts, as it found it, so that is read and moved to its XML parts, to be written in UTF-8 with
 * them, rather than written over them as it was.
 *
 * The path is the package's own name for the part, found with {@link pathIn}: part names are compared without regard to
 * case, so a relationship can name a part in other case than the package does.
 */
export const readPart = (parts: Map<string, Element>, binaryParts: Map<string, Uint8Array>, path: string): Element | undefined => {
    const found = pathIn(path, parts, binaryParts);
    const bytes = binaryParts.get(found);
    if (bytes === undefined) {
        return parts.get(found);
    }

    const part = toJson(decode(bytes));
    if (part.declaration?.attributes) {
        // eslint-disable-next-line functional/immutable-data
        part.declaration.attributes.encoding = "UTF-8";
    }
    // eslint-disable-next-line functional/immutable-data
    binaryParts.delete(found);
    // eslint-disable-next-line functional/immutable-data
    parts.set(found, part);
    return part;
};

/**
 * A part of the package's properties, such as its core properties: how the package refers to it, and what it is when
 * the package doesn't have it.
 */
// eslint-disable-next-line functional/no-mixed-types -- the part for a package without one is made anew each time, as it's changed in place
export type PropertiesPart = {
    /** The type of the package's relationship to the part */
    readonly relationshipType: RelationshipType;
    /** The part's content type */
    readonly contentType: string;
    /** Where Word and docx put the part */
    readonly path: string;
    /** The part for a package without one */
    readonly create: () => Element;
};

const CORE_PROPERTIES_PART: PropertiesPart = {
    relationshipType: "http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties",
    contentType: "application/vnd.openxmlformats-package.core-properties+xml",
    path: "docProps/core.xml",
    create: () => ({
        declaration: { attributes: { version: "1.0", encoding: "UTF-8", standalone: "yes" } },
        elements: [{ type: "element", name: "cp:coreProperties", attributes: { "xmlns:cp": NAMESPACES.cp }, elements: [] }],
    }),
};

/**
 * The path of one of the package's properties parts, found from its relationships, which are read as any part is, in
 * UTF-16 too: the package's own name for the part, which the relationship can give in other case. A package without one
 * is given a relationship to the part's usual path.
 */
const propertiesPathOf = (
    parts: Map<string, Element>,
    binaryParts: Map<string, Uint8Array>,
    { relationshipType, path }: PropertiesPart,
): string => {
    const relationshipsPath = pathIn(PACKAGE_RELATIONSHIPS_PATH, parts, binaryParts);
    const relationships = readPart(parts, binaryParts, relationshipsPath) ?? createRelationshipFile();
    const target = relationshipsOf(relationships).find((relationship) => relationship.attributes?.Type === relationshipType)?.attributes
        ?.Target;
    if (typeof target === "string") {
        return pathIn(resolveTarget("", target), parts, binaryParts);
    }

    appendRelationship(relationships, getNextRelationshipIndex(relationships), relationshipType, path);
    // eslint-disable-next-line functional/immutable-data
    parts.set(relationshipsPath, relationships);
    return path;
};

/**
 * One of the package's properties parts, with its path, found from the package's relationships. A package without the
 * part is given it, with a relationship to it and its content type.
 *
 * @param parts - The package's XML parts, by their paths, which the part is set in
 * @param binaryParts - The package's other parts, by their paths, which the part is taken from if it's one of them
 * @param addContentTypeOverride - Adds the content type of the part, if it's new
 */
export const readPropertiesPart = (
    parts: Map<string, Element>,
    binaryParts: Map<string, Uint8Array>,
    propertiesPart: PropertiesPart,
    addContentTypeOverride: (contentType: string, partName: string) => void,
): { readonly path: string; readonly part: Element } => {
    const path = propertiesPathOf(parts, binaryParts, propertiesPart);
    const existing = readPart(parts, binaryParts, path);
    if (existing !== undefined) {
        return { path, part: existing };
    }

    const part = propertiesPart.create();
    // eslint-disable-next-line functional/immutable-data
    parts.set(path, part);
    addContentTypeOverride(propertiesPart.contentType, `/${path}`);
    return { path, part };
};

/**
 * Sets the given properties of a document in its core properties part, replacing the template's, and leaves the
 * others as they are. A template without the part is given one.
 *
 * @param parts - The package's XML parts, by their paths, which the part is set in
 * @param binaryParts - The package's other parts, by their paths, which the part is taken from if it's one of them
 * @param addContentTypeOverride - Adds the content type of the part, if it's new
 */
export const patchCoreProperties = (
    parts: Map<string, Element>,
    binaryParts: Map<string, Uint8Array>,
    properties: PatchDocumentProperties,
    { addContentTypeOverride }: { readonly addContentTypeOverride: (contentType: string, partName: string) => void },
): void => {
    const { path, part } = readPropertiesPart(parts, binaryParts, CORE_PROPERTIES_PART, addContentTypeOverride);
    const root = part.elements?.find((element) => localName(element) === "coreProperties");
    if (root === undefined) {
        throw new Error(`Could not find the core properties in ${path}`);
    }
    root.elements ??= [];

    // Only the properties are read, so options with others, such as a Document's, can be given
    for (const [key, { namespace, name }] of Object.entries(ELEMENTS)) {
        const value = properties[key as keyof PatchDocumentProperties];
        if (value === undefined) {
            continue;
        }
        const element = root.elements.find((item) => localName(item) === name);
        if (element) {
            // The value replaces the element's, and any keywords in other languages that it has
            // eslint-disable-next-line functional/immutable-data
            element.elements = textOf(value);
        } else {
            root.elements.push({
                type: "element",
                name: `${prefixOf(root, NAMESPACES[namespace], namespace)}${name}`,
                elements: textOf(value),
            });
        }
    }
};
