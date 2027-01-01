/**
 * Emphasis mark module for WordprocessingML run properties.
 *
 * This module provides support for East Asian emphasis marks, which are
 * characters placed above or below text to emphasize it.
 *
 * Reference: http://officeopenxml.com/WPrun.php
 *
 * @module
 */
import { BuilderElement, type XmlComponent } from "@file/xml-components";

/**
 * Emphasis mark types.
 *
 * Defines the types of emphasis marks that can be applied to text.
 * Emphasis marks are commonly used in East Asian typography.
 *
 * ## XSD Schema
 * ```xml
 * <xsd:simpleType name="ST_Em">
 *   <xsd:restriction base="xsd:string">
 *     <xsd:enumeration value="none"/>
 *     <xsd:enumeration value="dot"/>
 *     <xsd:enumeration value="comma"/>
 *     <xsd:enumeration value="circle"/>
 *     <xsd:enumeration value="underDot"/>
 *   </xsd:restriction>
 * </xsd:simpleType>
 * ```
 *
 * @publicApi
 */
export const EmphasisMarkType = {
    /** No emphasis mark, for text whose style gives it one */
    NONE: "none",
    /** Dot emphasis mark */
    DOT: "dot",
    /** Comma emphasis mark, above the text. Word draws a circle in Korean and Traditional Chinese */
    COMMA: "comma",
    /** Circle emphasis mark, above the text */
    CIRCLE: "circle",
    /** Dot emphasis mark, below the text */
    UNDER_DOT: "underDot",
} as const;

type IEmphasisMarkAttributes = {
    readonly val: (typeof EmphasisMarkType)[keyof typeof EmphasisMarkType];
};

/**
 * Creates an emphasis mark element for a WordprocessingML document.
 *
 * Emphasis marks are characters (typically dots or circles) placed above or below
 * text to emphasize it. This is commonly used in East Asian typography.
 *
 * Reference: http://officeopenxml.com/WPrun.php
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_Em">
 *   <xsd:attribute name="val" type="ST_Em" use="required"/>
 * </xsd:complexType>
 * ```
 *
 * @example
 * ```typescript
 * // Apply dot emphasis mark
 * createEmphasisMark(EmphasisMarkType.DOT);
 *
 * // Default to dot
 * createEmphasisMark();
 * ```
 */
export const createEmphasisMark = (
    emphasisMarkType: (typeof EmphasisMarkType)[keyof typeof EmphasisMarkType] = EmphasisMarkType.DOT,
): XmlComponent =>
    new BuilderElement<IEmphasisMarkAttributes>({
        name: "w:em",
        attributes: {
            val: { key: "w:val", value: emphasisMarkType },
        },
    });

/**
 * Creates a dot emphasis mark.
 *
 * Convenience function for applying a dot emphasis mark to text.
 */
export const createDotEmphasisMark = (): XmlComponent => createEmphasisMark(EmphasisMarkType.DOT);
