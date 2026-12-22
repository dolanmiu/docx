/**
 * Table width module for WordprocessingML documents.
 *
 * This module provides width specifications for tables and cells.
 *
 * Reference: http://officeopenxml.com/WPtableWidth.php
 *
 * @module
 */
import { BuilderElement, type XmlComponent } from "@file/xml-components";
import { type Percentage, type UniversalMeasure, measurementOrPercentValue, readNumberString } from "@util/values";

/**
 * Width type values for tables and cells.
 *
 * ## XSD Schema
 * ```xml
 * <xsd:simpleType name="ST_TblWidth">
 *   <xsd:restriction base="xsd:string">
 *     <xsd:enumeration value="nil"/>
 *     <xsd:enumeration value="pct"/>
 *     <xsd:enumeration value="dxa"/>
 *     <xsd:enumeration value="auto"/>
 *   </xsd:restriction>
 * </xsd:simpleType>
 * ```
 *
 * @publicApi
 */
export const WidthType = {
    /** Auto. */
    AUTO: "auto",
    /** Value is in twentieths of a point */
    DXA: "dxa",
    /** No (empty) value. */
    NIL: "nil",
    /** Value is in percentage. */
    PERCENTAGE: "pct",
} as const;

/**
 * Properties for specifying table or cell width.
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_TblWidth">
 *   <xsd:attribute name="w" type="ST_MeasurementOrPercent"/>
 *   <xsd:attribute name="type" type="ST_TblWidth"/>
 * </xsd:complexType>
 * ```
 */
export type ITableWidthProperties = {
    readonly size: number | Percentage | UniversalMeasure;
    readonly type?: (typeof WidthType)[keyof typeof WidthType];
};

/**
 * Creates a table width element in a WordprocessingML document.
 *
 * Used for specifying widths of tables, cells, margins, and indentation.
 *
 * Reference: http://officeopenxml.com/WPtableWidth.php
 *
 * @example
 * ```typescript
 * createTableWidthElement("w:tblW", { size: 5000, type: WidthType.DXA });
 * createTableWidthElement("w:tcW", { size: 50, type: WidthType.PERCENTAGE });
 * ```
 */
export const createTableWidthElement = (name: string, { type = WidthType.AUTO, size }: ITableWidthProperties): XmlComponent => {
    let tableWidthValue = readNumberString(size);
    if (type === WidthType.PERCENTAGE && typeof tableWidthValue === "number") {
        // For pct widths, Word writes the value in fiftieths of a percent
        // (100% = 5000), not a "50%" string. Both forms are permitted by
        // ST_MeasurementOrPercent, but stricter consumers — Google Docs and
        // Apple Pages/QuickLook/Mail — misread the string form and collapse the
        // table columns. Emit the integer to match Word's output. Callers who
        // want the literal percent string can still pass a Percentage (e.g.
        // "50%"). See #1457.
        tableWidthValue = Math.round(tableWidthValue * 50);
    }

    return new BuilderElement<ITableWidthProperties>({
        name,
        attributes: {
            type: { key: "w:type", value: type },
            size: { key: "w:w", value: measurementOrPercentValue(tableWidthValue) },
        },
    });
};
