/**
 * The custom properties of a patched document, which Word shows in File > Properties > Custom.
 *
 * Reference: ISO-IEC29500-4_2016 shared-documentPropertiesCustom.xsd
 *
 * @module
 */
import { Formatter } from "@export/formatter";
import { CustomProperties, CustomProperty, type ICustomPropertyOptions } from "@file/custom-properties";
import { type XmlElement as Element, stringifyXmlable } from "@util/xml";

import { type PropertiesPart, localName, prefixOf, readPropertiesPart } from "./core-properties";
import { toJson } from "./util";

const formatter = new Formatter();

const VARIANT_TYPES_NAMESPACE = "http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes";

const CUSTOM_PROPERTIES_PART: PropertiesPart = {
    relationshipType: "http://schemas.openxmlformats.org/officeDocument/2006/relationships/custom-properties",
    contentType: "application/vnd.openxmlformats-officedocument.custom-properties+xml",
    path: "docProps/custom.xml",
    // The part a Document without custom properties has
    create: () => toJson(stringifyXmlable(formatter.format(new CustomProperties([])), { declaration: { standalone: "yes" } })),
};

// The id of a property, or 0 for one whose id isn't a whole number written in decimal, as an xsd:int is, which no
// property has
const pidOf = (property: Element): number => {
    const pid = String(property.attributes?.pid).trim();
    return /^[+-]?\d+$/.test(pid) ? Number(pid) : 0;
};

/**
 * Sets the given custom properties of a document in its custom properties part, as a `Document` writes them. A
 * property with a name the template's has, which Word compares without regard to case, replaces it, and the template's
 * other custom properties are kept. A template without the part is given one.
 *
 * Each new property has an id that none of the template's have, from 2 on, as in a `Document`.
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_Properties">
 *   <xsd:sequence>
 *     <xsd:element name="property" minOccurs="0" maxOccurs="unbounded" type="CT_Property"/>
 *   </xsd:sequence>
 * </xsd:complexType>
 * ```
 *
 * @param parts - The package's XML parts, by their paths, which the part is set in
 * @param binaryParts - The package's other parts, by their paths, which the part is taken from if it's one of them
 * @param addContentTypeOverride - Adds the content type of the part, if it's new
 */
export const patchCustomProperties = (
    parts: Map<string, Element>,
    binaryParts: Map<string, Uint8Array>,
    properties: readonly ICustomPropertyOptions[],
    { addContentTypeOverride }: { readonly addContentTypeOverride: (contentType: string, partName: string) => void },
): void => {
    const { path, part } = readPropertiesPart(parts, binaryParts, CUSTOM_PROPERTIES_PART, addContentTypeOverride);
    const root = part.elements?.find((element) => localName(element) === "Properties");
    if (root === undefined) {
        throw new Error(`Could not find the custom properties in ${path}`);
    }
    root.elements ??= [];

    // A property is in the namespace of the part's root, and its value in the variant types'
    const prefix = root.name!.slice(0, root.name!.indexOf(":") + 1);
    const valuePrefix = prefixOf(root, VARIANT_TYPES_NAMESPACE, "vt");
    // Found without spreading the properties into Math.max, which a part with very many of them would overflow
    let nextPid = root.elements.reduce((highest, element) => Math.max(highest, pidOf(element)), 1) + 1;

    for (const property of properties) {
        const index = root.elements.findIndex(
            (item) => localName(item) === "property" && item.attributes?.name?.toString().toLowerCase() === property.name.toLowerCase(),
        );
        // A property that's replaced keeps its id, if it's one a property can have
        const replacedPid = index === -1 ? 0 : pidOf(root.elements[index]);
        const pid = replacedPid >= 2 ? replacedPid : nextPid++;

        const [element] = toJson(stringifyXmlable(formatter.format(new CustomProperty(pid, property)))).elements!;
        // eslint-disable-next-line functional/immutable-data
        element.name = `${prefix}${element.name}`;
        for (const value of element.elements!) {
            // eslint-disable-next-line functional/immutable-data
            value.name = `${valuePrefix}${localName(value)}`;
        }

        if (index === -1) {
            root.elements.push(element);
        } else {
            root.elements[index] = element;
        }
    }
};
