/**
 * Printer paper source settings for WordprocessingML sections.
 *
 * @module
 */
import { BuilderElement, type XmlComponent } from "@file/xml-components";
import { decimalNumber } from "@util/values";

/**
 * Printer driver tray codes for the pages of a section.
 *
 * @publicApi
 */
export type IPaperSourceAttributes = {
    /** Tray code for the first page of the section. */
    readonly first?: number;
    /** Tray code for the remaining pages of the section. */
    readonly other?: number;
};

/**
 * Creates the paper source element (paperSrc) for a section.
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_PaperSource">
 *   <xsd:attribute name="first" type="ST_DecimalNumber"/>
 *   <xsd:attribute name="other" type="ST_DecimalNumber"/>
 * </xsd:complexType>
 * ```
 */
export const createPaperSource = ({ first, other }: IPaperSourceAttributes): XmlComponent =>
    new BuilderElement<IPaperSourceAttributes>({
        name: "w:paperSrc",
        attributes: {
            first: { key: "w:first", value: first === undefined ? undefined : decimalNumber(first) },
            other: { key: "w:other", value: other === undefined ? undefined : decimalNumber(other) },
        },
    });
