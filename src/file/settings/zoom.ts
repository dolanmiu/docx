/**
 * Zoom module for WordprocessingML documents.
 *
 * Reference: CT_Zoom and ST_Zoom in ISO/IEC 29500-4, wml.xsd
 *
 * @module
 */
import { BuilderElement, type XmlComponent } from "@file/xml-components";
import { wholeNumber } from "@util/values";

/**
 * The sizes of Word's View > Zoom that depend on the window the document is opened in.
 *
 * ## XSD Schema
 * ```xml
 * <xsd:simpleType name="ST_Zoom">
 *   <xsd:restriction base="xsd:string">
 *     <xsd:enumeration value="none"/>
 *     <xsd:enumeration value="fullPage"/>
 *     <xsd:enumeration value="bestFit"/>
 *     <xsd:enumeration value="textFit"/>
 *   </xsd:restriction>
 * </xsd:simpleType>
 * ```
 *
 * @publicApi
 */
export const ZoomType = {
    /** Whole page */
    FULL_PAGE: "fullPage",
    /** Page width */
    BEST_FIT: "bestFit",
    /** Text width */
    TEXT_FIT: "textFit",
} as const;

/** A percentage, such as `150`, or a size that depends on the window. */
export type Zoom = number | (typeof ZoomType)[keyof typeof ZoomType];

/**
 * Creates the zoom a document is opened at.
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_Zoom">
 *   <xsd:attribute name="val" type="ST_Zoom" use="optional"/>
 *   <xsd:attribute name="percent" type="ST_DecimalNumberOrPercent" use="required"/>
 * </xsd:complexType>
 * ```
 *
 * @internal
 */
export const createZoom = (zoom: Zoom): XmlComponent =>
    new BuilderElement<{ readonly val?: string; readonly percent: number }>({
        name: "w:zoom",
        attributes: {
            val: { key: "w:val", value: typeof zoom === "number" ? undefined : zoom },
            // The schema requires a percentage even for a size that depends on the window
            percent: { key: "w:percent", value: typeof zoom === "number" ? wholeNumber(zoom) : 100 },
        },
    });
