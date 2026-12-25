/**
 * Character spacing control module for WordprocessingML documents.
 *
 * Reference: ISO/IEC 29500-1 17.15.1.18 (characterSpacingControl), 17.18.7 (ST_CharacterSpacing)
 *
 * @module
 */

/**
 * The choices of Word's Character spacing control: whether the blank space of full-width characters is compressed to fit
 * more on a line.
 *
 * ## XSD Schema
 * ```xml
 * <xsd:simpleType name="ST_CharacterSpacing">
 *   <xsd:restriction base="xsd:string">
 *     <xsd:enumeration value="doNotCompress"/>
 *     <xsd:enumeration value="compressPunctuation"/>
 *     <xsd:enumeration value="compressPunctuationAndJapaneseKana"/>
 *   </xsd:restriction>
 * </xsd:simpleType>
 * ```
 *
 * @publicApi
 */
export const CharacterSpacingControlType = {
    /** Don't compress */
    DO_NOT_COMPRESS: "doNotCompress",
    /** Compress only punctuation */
    COMPRESS_PUNCTUATION: "compressPunctuation",
    /** Compress punctuation and Japanese kana */
    COMPRESS_PUNCTUATION_AND_JAPANESE_KANA: "compressPunctuationAndJapaneseKana",
} as const;
