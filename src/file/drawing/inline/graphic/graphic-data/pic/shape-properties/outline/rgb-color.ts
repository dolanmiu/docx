/**
 * RGB color element for DrawingML shapes.
 *
 * This module provides RGB color support for solid fills.
 *
 * @module
 */
import { BuilderElement, type XmlComponent } from "@file/xml-components";
import { hexColorValue } from "@util/values";

/**
 * Options for RGB color.
 */
type SolidRgbColorOptions = {
    /** A 6-digit hex color such as `"FF0000"` or `"#FF0000"` */
    readonly value: string;
};

// <xsd:complexType name="CT_SRgbColor">
//     <xsd:sequence>
//         <xsd:group ref="EG_ColorTransform" minOccurs="0" maxOccurs="unbounded"/>
//     </xsd:sequence>
//     <xsd:attribute name="val" type="s:ST_HexColorRGB" use="required"/>
// </xsd:complexType>

/**
 * Creates an sRGB color element.
 *
 * Specifies a color using RGB hex values.
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_SRgbColor">
 *   <xsd:sequence>
 *     <xsd:group ref="EG_ColorTransform" minOccurs="0" maxOccurs="unbounded"/>
 *   </xsd:sequence>
 *   <xsd:attribute name="val" type="s:ST_HexColorRGB" use="required"/>
 * </xsd:complexType>
 * ```
 *
 * @throws If the color is not a 6-digit hex value
 *
 * @example
 * ```typescript
 * const redColor = createSolidRgbColor({ value: "FF0000" });
 * const blueColor = createSolidRgbColor({ value: "0000FF" });
 * ```
 */
export const createSolidRgbColor = (options: SolidRgbColorOptions): XmlComponent => {
    // hexColorValue takes "auto", which ST_HexColor allows and ST_HexColorRGB doesn't
    if (options.value === "auto") {
        throw new Error(`Invalid fill or outline color 'auto'. Expected 6 digit hex value`);
    }

    return new BuilderElement<SolidRgbColorOptions>({
        name: "a:srgbClr",
        attributes: {
            value: {
                key: "val",
                value: hexColorValue(options.value),
            },
        },
    });
};
