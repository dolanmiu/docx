/**
 * Content types manager for OOXML [Content_Types].xml management.
 *
 * @module
 */

import { isSamePart } from "@util/package-paths";
import type { XmlElement as Element } from "@util/xml";

import { localName, packageElementsOf } from "./util";

/**
 * Appends a content type definition to the [Content_Types].xml structure.
 *
 * The [Content_Types].xml file declares the MIME types for all file extensions
 * in the OOXML package. This function adds a new content type if it doesn't
 * already exist, ensuring that newly added media files are properly declared.
 *
 * @param element - The [Content_Types].xml root element
 * @param contentType - The MIME type (e.g., "image/png")
 * @param extension - The file extension (e.g., "png")
 *
 * @example
 * ```typescript
 * appendContentType(contentTypesElement, "image/png", "png");
 * appendContentType(contentTypesElement, "image/jpeg", "jpg");
 * ```
 */
export const appendContentType = (element: Element, contentType: string, extension: string): void => {
    const { elements, nameOf } = packageElementsOf(element, "Types");

    const exist = elements.some(
        (el) =>
            el.type === "element" &&
            localName(el) === "Default" &&
            el?.attributes?.ContentType === contentType &&
            el?.attributes?.Extension === extension,
    );
    if (exist) {
        return;
    }

    // eslint-disable-next-line functional/immutable-data
    elements.push({
        attributes: {
            ContentType: contentType,
            Extension: extension,
        },
        // In the root's namespace, whatever its prefix
        name: nameOf("Default"),
        type: "element",
    });
};

/**
 * Appends a content type for one part of the package to the [Content_Types].xml structure, such as a chart a patch
 * adds, unless the part already has one.
 *
 * @param element - The [Content_Types].xml root element
 * @param contentType - The part's MIME type (e.g., "application/vnd.openxmlformats-officedocument.drawingml.chart+xml")
 * @param partName - The part's path in the package (e.g., "/word/charts/chart1.xml")
 */
export const appendContentTypeOverride = (element: Element, contentType: string, partName: string): void => {
    const { elements, nameOf } = packageElementsOf(element, "Types");

    if (
        elements.some(
            (el) => el.type === "element" && localName(el) === "Override" && isSamePart(String(el.attributes?.PartName), partName),
        )
    ) {
        return;
    }

    // eslint-disable-next-line functional/immutable-data
    elements.push({
        attributes: {
            ContentType: contentType,
            PartName: partName,
        },
        // In the root's namespace, whatever its prefix
        name: nameOf("Override"),
        type: "element",
    });
};

/**
 * Gives a copy of a part of the package the content type the part has, such as a chart's. A part without one of its own has
 * the one of its extension, and so does its copy, whatever the package says of a part it doesn't have at the copy's path.
 * Part names are compared without case.
 *
 * @param element - The [Content_Types].xml root element
 * @param partName - The part's path in the package (e.g., "/word/charts/chart1.xml")
 * @param copyName - The copy's path (e.g., "/word/charts/chart2.xml")
 */
export const copyContentTypeOverride = (element: Element, partName: string, copyName: string): void => {
    const override = packageElementsOf(element, "Types").elements.find(
        (el) => localName(el) === "Override" && isSamePart(String(el.attributes?.PartName), partName),
    );
    removeContentTypeOverride(element, copyName);
    if (override) {
        appendContentTypeOverride(element, String(override.attributes!.ContentType), copyName);
    }
};

/**
 * Removes the content type of one part of the package from the [Content_Types].xml structure, such as a part a patch
 * removes. Part names are compared without case.
 *
 * @param element - The [Content_Types].xml root element
 * @param partName - The part's path in the package (e.g., "/word/embeddings/Microsoft_Excel_Worksheet1.xlsx")
 */
export const removeContentTypeOverride = (element: Element, partName: string): void => {
    // Found by its local name, as it can have a prefix
    const types = element.elements?.find((el) => localName(el) === "Types");
    if (types?.elements === undefined) {
        return;
    }

    // eslint-disable-next-line functional/immutable-data
    types.elements = types.elements.filter(
        (el) => !(localName(el) === "Override" && isSamePart(String(el.attributes?.PartName ?? ""), partName)),
    );
};
