/**
 * RubyRun module for WordprocessingML documents.
 *
 * This module provides support for phonetic guides: small text over other text that says how to read it, such as
 * furigana over kanji.
 *
 * Reference: ISO/IEC 29500-1, §17.3.3.25 (ruby)
 *
 * @module
 */
// cspell:ignore furigana
import { BuilderElement, HpsMeasureElement, StringValueElement } from "@file/xml-components";

import { type IRunOptions, Run } from "./run";

/**
 * Options for creating a RubyRun.
 *
 * @see {@link RubyRun}
 */
export type IRubyRunOptions = {
    /** The text to read, such as kanji */
    readonly text: string;
    /** The phonetic guide over the text, such as its furigana, at half the text's size */
    readonly ruby: string;
    /** The text's size in half-points, which the guide's size and height over the text are worked out from */
    readonly size: number;
} & Omit<IRunOptions, "break" | "children" | "size" | "sizeComplexScript" | "text">;

/**
 * Represents text with a phonetic guide over it, Word's "Phonetic Guide", in a WordprocessingML document.
 *
 * Reference: ISO/IEC 29500-1, §17.3.3.25 (ruby)
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_Ruby">
 *   <xsd:sequence>
 *     <xsd:element name="rubyPr" type="CT_RubyPr"/>
 *     <xsd:element name="rt" type="CT_RubyContent"/>
 *     <xsd:element name="rubyBase" type="CT_RubyContent"/>
 *   </xsd:sequence>
 * </xsd:complexType>
 *
 * <xsd:complexType name="CT_RubyPr">
 *   <xsd:sequence>
 *     <xsd:element name="rubyAlign" type="CT_RubyAlign"/>
 *     <xsd:element name="hps" type="CT_HpsMeasure"/>
 *     <xsd:element name="hpsRaise" type="CT_HpsMeasure"/>
 *     <xsd:element name="hpsBaseText" type="CT_HpsMeasure"/>
 *     <xsd:element name="lid" type="CT_Lang"/>
 *     <xsd:element name="dirty" type="CT_OnOff" minOccurs="0"/>
 *   </xsd:sequence>
 * </xsd:complexType>
 * ```
 *
 * @publicApi
 *
 * @example
 * ```typescript
 * new RubyRun({ text: "漢字", ruby: "かんじ", size: 24 });
 * ```
 */
export class RubyRun extends Run {
    public constructor({ text, ruby, ...options }: IRubyRunOptions) {
        super(options);
        const { size, language } = options;
        const rubySize = Math.round(size / 2);
        this.root.push(
            new BuilderElement({
                name: "w:ruby",
                children: [
                    new BuilderElement({
                        name: "w:rubyPr",
                        children: [
                            new StringValueElement("w:rubyAlign", "distributeSpace"),
                            new HpsMeasureElement("w:hps", rubySize),
                            // The guide's height over the text's baseline, as Word's own guides have it
                            new HpsMeasureElement("w:hpsRaise", Math.max(size - 2, 0)),
                            new HpsMeasureElement("w:hpsBaseText", size),
                            new StringValueElement("w:lid", language?.eastAsia ?? language?.value ?? language?.bidirectional ?? "ja-JP"),
                        ],
                    }),
                    new BuilderElement({ name: "w:rt", children: [new Run({ ...options, size: rubySize, text: ruby })] }),
                    new BuilderElement({ name: "w:rubyBase", children: [new Run({ ...options, text })] }),
                ],
            }),
        );
    }
}
