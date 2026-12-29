/**
 * Relationship manager for OOXML .rels file management.
 *
 * @module
 */

import type { RelationshipType, TargetModeType } from "@file/relationships/relationship/relationship";
import { pathIn, relationshipsPathOf, resolveTarget } from "@util/package-paths";
import type { XmlElement as Element } from "@util/xml";

import { localName, packageElementsOf } from "./util";

const OFFICE_RELATIONSHIPS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

/**
 * Extracts the numeric ID from a relationship ID string.
 *
 * @param relationshipId - Relationship ID in format "rId123"
 * @returns The numeric portion of the ID
 */
const getIdFromRelationshipId = (relationshipId: string): number => {
    const output = parseInt(relationshipId.substring(3), 10);
    return isNaN(output) ? 0 : output;
};

/**
 * Determines the next available relationship ID number.
 *
 * Scans all existing relationships and returns the next sequential ID number
 * to use when adding a new relationship.
 *
 * @param relationships - The relationships XML element
 * @returns The next available relationship ID number
 *
 * @example
 * ```typescript
 * const nextId = getNextRelationshipIndex(relationshipsElement);
 * // If highest existing ID is rId5, returns 6
 * ```
 */
export const getNextRelationshipIndex = (relationships: Element): number =>
    packageElementsOf(relationships, "Relationships")
        .elements.map((e) => getIdFromRelationshipId(e.attributes?.Id?.toString() ?? ""))
        .reduce((acc, curr) => Math.max(acc, curr), 0) + 1;

/**
 * Appends a new relationship to a .rels file structure.
 *
 * Relationships define connections between parts of an OOXML package,
 * such as linking documents to images, hyperlinks, or other resources.
 *
 * @param relationships - The relationships XML element
 * @param id - The relationship ID (number or string)
 * @param type - The relationship type URI
 * @param target - The target path or URI
 * @param targetMode - Optional target mode (Internal or External)
 * @returns The updated relationship elements array
 *
 * @example
 * ```typescript
 * appendRelationship(
 *   relationshipsElement,
 *   6,
 *   "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image",
 *   "media/image1.png"
 * );
 * ```
 */
export const appendRelationship = (
    relationships: Element,
    id: number | string,
    type: RelationshipType,
    target: string,
    targetMode?: (typeof TargetModeType)[keyof typeof TargetModeType],
): readonly Element[] => {
    const { elements, nameOf } = packageElementsOf(relationships, "Relationships");
    // eslint-disable-next-line functional/immutable-data
    elements.push({
        attributes: {
            Id: `rId${id}`,
            Type: type,
            Target: target,
            TargetMode: targetMode,
        },
        // In the root's namespace, whatever its prefix
        name: nameOf("Relationship"),
        type: "element",
    });

    return elements;
};

/**
 * The relationships of a relationships part, whatever the prefix of its root, `Relationships`.
 *
 * @param relationships - The relationships part, parsed, or undefined for a part without relationships
 */
export const relationshipsOf = (relationships: Element | undefined): readonly Element[] =>
    relationships === undefined
        ? []
        : packageElementsOf(relationships, "Relationships").elements.filter((element) => localName(element) === "Relationship");

/**
 * Creates an empty relationships part, for a part that has none.
 */
export const createRelationshipFile = (): Element => ({
    declaration: {
        attributes: {
            version: "1.0",
            encoding: "UTF-8",
            standalone: "yes",
        },
    },
    elements: [
        {
            type: "element",
            name: "Relationships",
            attributes: {
                xmlns: "http://schemas.openxmlformats.org/package/2006/relationships",
            },
            elements: [],
        },
    ],
});

/** The path of the first part of a type that a part refers to, or that the package itself (`""`) does */
const relatedPathOf = (parts: ReadonlyMap<string, Element>, from: string, type: string, defaultPath: string): string => {
    const relationship = relationshipsOf(parts.get(pathIn(relationshipsPathOf(from), parts))).find(
        ({ attributes }) => attributes?.Type === `${OFFICE_RELATIONSHIPS}/${type}`,
    );
    return pathIn(relationship ? resolveTarget(from, String(relationship.attributes!.Target)) : defaultPath, parts);
};

/**
 * The path of the document's main part, which has its body. It isn't always word/document.xml, such as in documents from
 * Word for the web, whose can be word/document2.xml.
 *
 * @param parts - The document's XML parts, parsed, by their paths
 */
export const documentPathOf = (parts: ReadonlyMap<string, Element>): string =>
    relatedPathOf(parts, "", "officeDocument", "word/document.xml");

/**
 * The path of the document's styles, which isn't always word/styles.xml either.
 *
 * @param parts - The document's XML parts, parsed, by their paths
 */
export const stylesPathOf = (parts: ReadonlyMap<string, Element>): string =>
    relatedPathOf(parts, documentPathOf(parts), "styles", "word/styles.xml");
