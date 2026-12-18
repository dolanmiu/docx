/**
 * Custom Properties module for WordprocessingML documents.
 *
 * Provides support for managing custom document properties collection.
 *
 * Reference: ISO-IEC29500-4_2016 shared-documentPropertiesCustom.xsd
 *
 * @module
 */
import { type IContext, type IXmlableObject, XmlComponent } from "@file/xml-components";

import { CustomPropertiesAttributes } from "./custom-properties-attributes";
import { CustomProperty, type ICustomPropertyOptions } from "./custom-property";

/**
 * Represents the collection of custom document properties.
 *
 * Custom properties allow storing arbitrary metadata as name-value pairs.
 * Each property is assigned a unique ID starting from 2 (per Office specification).
 *
 * Word compares the names without regard to case, and can't open a document with two properties of one name, so a
 * property replaces one added before whose name differs from its own only in case, if any, keeping its place and ID.
 *
 * Reference: ISO-IEC29500-4_2016 shared-documentPropertiesCustom.xsd
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_CustomProperties">
 *   <xsd:sequence>
 *     <xsd:element name="property" type="CT_Property" minOccurs="0" maxOccurs="unbounded"/>
 *   </xsd:sequence>
 * </xsd:complexType>
 * ```
 *
 * @example
 * ```typescript
 * const customProps = new CustomProperties([
 *   { name: "Department", value: "Engineering" },
 *   { name: "Project", value: "Alpha" }
 * ]);
 * ```
 */
export class CustomProperties extends XmlComponent {
    private nextId: number;
    // The properties added, with the names and IDs they're written with
    private readonly properties: { readonly name: string; readonly id: number; readonly element: CustomProperty }[] = [];

    public constructor(properties: readonly ICustomPropertyOptions[]) {
        super("Properties");

        this.root.push(
            new CustomPropertiesAttributes({
                xmlns: "http://schemas.openxmlformats.org/officeDocument/2006/custom-properties",
                vt: "http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes",
            }),
        );

        // I'm not sure why, but every example I have seen starts with 2
        // https://docs.microsoft.com/en-us/office/open-xml/how-to-set-a-custom-property-in-a-word-processing-document
        this.nextId = 2;

        for (const property of properties) {
            this.addCustomProperty(property);
        }
    }

    public prepForXml(context: IContext): IXmlableObject | undefined {
        // Replace the properties written before, after the attributes, so a document packed again doesn't repeat them
        this.root.splice(1, this.root.length - 1, ...this.properties.map(({ element }) => element));
        return super.prepForXml(context);
    }

    /**
     * Adds a property, or replaces the one added before whose name is the same without regard to case, as Word
     * compares them. The property replaced keeps its place and ID, as `patchDocument`'s custom properties replace a
     * template's.
     */
    public addCustomProperty(property: ICustomPropertyOptions): void {
        const index = this.properties.findIndex(({ name }) => name.toLowerCase() === property.name.toLowerCase());
        // eslint-disable-next-line functional/immutable-data
        const id = index === -1 ? this.nextId++ : this.properties[index].id;
        const added = { name: property.name, id, element: new CustomProperty(id, property) };
        if (index === -1) {
            this.properties.push(added);
        } else {
            this.properties[index] = added;
        }
    }
}
