/**
 * Columns module for WordprocessingML section properties.
 *
 * Defines multi-column layouts within document sections.
 *
 * Reference: http://officeopenxml.com/WPsectionPr.php
 *
 * @module
 */
import { BuilderElement, type XmlComponent } from "@file/xml-components";
import { type PositiveUniversalMeasure, decimalNumber, twipsMeasureValue } from "@util/values";

import type { Column } from "./column";

/**
 * Options for configuring column layout in a section.
 *
 * @property space - Spacing between columns in twips (default: 720)
 * @property count - Number of columns (default: the number of children written, or 1 without any)
 * @property separate - Whether to draw vertical separator lines between columns
 * @property equalWidth - Whether all columns have equal width (default: false with children, or true without any)
 * @property children - Individual column definitions (left out when equalWidth is true)
 */
export type IColumnsAttributes = {
    /** Spacing between columns in twips (default: 720) */
    readonly space?: number | PositiveUniversalMeasure;
    /** Number of columns (default: the number of children written, or 1 without any) */
    readonly count?: number;
    /** Whether to draw vertical separator lines between columns */
    readonly separate?: boolean;
    /** Whether all columns have equal width (default: false with children, or true without any) */
    readonly equalWidth?: boolean;
    /** Individual column definitions (left out when equalWidth is true, max: 45) */
    readonly children?: readonly Column[];
};

/**
 * Creates column layout settings (cols) for a document section.
 *
 * This element defines the multi-column layout properties for a section,
 * including column count, spacing, and whether columns have equal or custom widths.
 *
 * Reference: http://officeopenxml.com/WPsectionPr.php
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_Columns">
 *   <xsd:sequence minOccurs="0">
 *     <xsd:element name="col" type="CT_Column" maxOccurs="45"/>
 *   </xsd:sequence>
 *   <xsd:attribute name="equalWidth" type="s:ST_OnOff" use="optional"/>
 *   <xsd:attribute name="space" type="s:ST_TwipsMeasure" use="optional" default="720"/>
 *   <xsd:attribute name="num" type="ST_DecimalNumber" use="optional" default="1"/>
 *   <xsd:attribute name="sep" type="s:ST_OnOff" use="optional"/>
 * </xsd:complexType>
 * ```
 *
 * @example
 * ```typescript
 * // Two equal-width columns with separator
 * createColumns({
 *   count: 2,
 *   space: 720,
 *   separate: true,
 *   equalWidth: true
 * });
 *
 * // Custom column widths
 * createColumns({
 *   equalWidth: false,
 *   children: [
 *     { width: 3000, space: 720 },
 *     { width: 4000, space: 0 }
 *   ]
 * });
 * ```
 */
export const createColumns = ({ space, count, separate, equalWidth, children }: IColumnsAttributes): XmlComponent => {
    const columns = !equalWidth && children?.length ? children : undefined;

    return new BuilderElement<Omit<IColumnsAttributes, "children">>({
        name: "w:cols",
        attributes: {
            space: { key: "w:space", value: space === undefined ? undefined : twipsMeasureValue(space) },
            // Without them, Word takes w:num as 1 and w:equalWidth as true, which leaves out the columns' own widths
            // ([MS-OI29500] 2.1.213)
            count: { key: "w:num", value: count === undefined ? columns?.length : decimalNumber(count) },
            separate: { key: "w:sep", value: separate },
            equalWidth: { key: "w:equalWidth", value: columns ? false : equalWidth },
        },
        children: columns,
    });
};
