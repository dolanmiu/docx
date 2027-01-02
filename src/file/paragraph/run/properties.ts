/**
 * Run properties module for WordprocessingML documents.
 *
 * This module provides the run properties (rPr) element which specifies
 * the formatting applied to a run of text.
 *
 * Reference: https://www.ecma-international.org/wp-content/uploads/ECMA-376-1_5th_edition_december_2016.zip
 * Section 17.3.2.21 (page 297)
 *
 * @module
 */
import { type IBorderOptions, createBorderElement } from "@file/border";
import { type IShadingAttributesProperties, createShading } from "@file/shading";
import type { ThemeColor } from "@file/theme/theme-color";
import { ChangeAttributes, type IChangedAttributesProperties } from "@file/track-revision/track-revision";
import { DeletionTrackChange } from "@file/track-revision/track-revision-components/deletion-track-change";
import { InsertionTrackChange } from "@file/track-revision/track-revision-components/insertion-track-change";
import { MoveTrackChange } from "@file/track-revision/track-revision-components/move-track-change";
import {
    BaseXmlComponent,
    HpsMeasureElement,
    type IContext,
    type IXmlableObject,
    IgnoreIfEmptyXmlComponent,
    NumberValueElement,
    OnOffElement,
    StringValueElement,
    XmlComponent,
    elementOf,
} from "@file/xml-components";
import { type PositiveUniversalMeasure, type UniversalMeasure, wholeNumber } from "@util/values";

import type { Paragraph } from "../paragraph";
import { type IEastAsianLayoutOptions, createEastAsianLayout } from "./east-asian-layout";
import { type EmphasisMarkType, createEmphasisMark } from "./emphasis-mark";
import { type IFitTextOptions, createFitText } from "./fit-text";
import { CharacterSpacing, Color, Highlight } from "./formatting";
import { type ILanguageOptions, createLanguageComponent } from "./language";
import { type IFontAttributesProperties, type IThemeFontReference, createRunFonts } from "./run-fonts";
import { createBaselineScript, createSubScript, createSuperScript } from "./script";
import { type UnderlineType, createUnderline } from "./underline";

type IFontOptions = {
    readonly name: string;
    readonly hint?: string;
};

/**
 * Text animation effect types.
 *
 * These effects specify animations that can be applied to text. Note that
 * these effects are deprecated and may not be supported by all applications.
 *
 * Reference: http://officeopenxml.com/WPtextFormatting.php
 *
 * ## XSD Schema
 * ```xml
 * <xsd:simpleType name="ST_TextEffect">
 *   <xsd:restriction base="xsd:string">
 *     <xsd:enumeration value="blinkBackground"/>
 *     <xsd:enumeration value="lights"/>
 *     <xsd:enumeration value="antsBlack"/>
 *     <xsd:enumeration value="antsRed"/>
 *     <xsd:enumeration value="shimmer"/>
 *     <xsd:enumeration value="sparkle"/>
 *     <xsd:enumeration value="none"/>
 *   </xsd:restriction>
 * </xsd:simpleType>
 * ```
 *
 * @publicApi
 */
export const TextEffect = {
    /** Blinking background animation */
    BLINK_BACKGROUND: "blinkBackground",
    /** Lights animation effect */
    LIGHTS: "lights",
    /** Black marching ants animation */
    ANTS_BLACK: "antsBlack",
    /** Red marching ants animation */
    ANTS_RED: "antsRed",
    /** Shimmer animation effect */
    SHIMMER: "shimmer",
    /** Sparkle animation effect */
    SPARKLE: "sparkle",
    /** No text effect */
    NONE: "none",
} as const;

/**
 * Highlight color values for text highlighting.
 *
 * These colors specify the background highlight color that can be applied to text.
 *
 * Reference: http://officeopenxml.com/WPtextShading.php
 *
 * ## XSD Schema
 * ```xml
 * <xsd:simpleType name="ST_HighlightColor">
 *   <xsd:restriction base="xsd:string">
 *     <xsd:enumeration value="black"/>
 *     <xsd:enumeration value="blue"/>
 *     <xsd:enumeration value="cyan"/>
 *     <xsd:enumeration value="green"/>
 *     <xsd:enumeration value="magenta"/>
 *     <xsd:enumeration value="red"/>
 *     <xsd:enumeration value="yellow"/>
 *     <xsd:enumeration value="white"/>
 *     <xsd:enumeration value="darkBlue"/>
 *     <xsd:enumeration value="darkCyan"/>
 *     <xsd:enumeration value="darkGreen"/>
 *     <xsd:enumeration value="darkMagenta"/>
 *     <xsd:enumeration value="darkRed"/>
 *     <xsd:enumeration value="darkYellow"/>
 *     <xsd:enumeration value="darkGray"/>
 *     <xsd:enumeration value="lightGray"/>
 *     <xsd:enumeration value="none"/>
 *   </xsd:restriction>
 * </xsd:simpleType>
 * ```
 */
export const HighlightColor = {
    /** Black highlight */
    BLACK: "black",
    /** Blue highlight */
    BLUE: "blue",
    /** Cyan highlight */
    CYAN: "cyan",
    /** Dark blue highlight */
    DARK_BLUE: "darkBlue",
    /** Dark cyan highlight */
    DARK_CYAN: "darkCyan",
    /** Dark gray highlight */
    DARK_GRAY: "darkGray",
    /** Dark green highlight */
    DARK_GREEN: "darkGreen",
    /** Dark magenta highlight */
    DARK_MAGENTA: "darkMagenta",
    /** Dark red highlight */
    DARK_RED: "darkRed",
    /** Dark yellow highlight */
    DARK_YELLOW: "darkYellow",
    /** Green highlight */
    GREEN: "green",
    /** Light gray highlight */
    LIGHT_GRAY: "lightGray",
    /** Magenta highlight */
    MAGENTA: "magenta",
    /** No highlight */
    NONE: "none",
    /** Red highlight */
    RED: "red",
    /** White highlight */
    WHITE: "white",
    /** Yellow highlight */
    YELLOW: "yellow",
} as const;

/**
 * Run style properties options.
 *
 * These properties define the formatting that can be applied to a run of text,
 * including font, size, bold, italic, underline, color, and other character formatting.
 *
 * Reference: http://officeopenxml.com/WPtextFormatting.php
 */
export type IRunStylePropertiesOptions = {
    readonly noProof?: boolean;
    readonly bold?: boolean;
    /** Bold for complex script characters (`w:bCs`). Defaults to `bold`; `false` turns it off even where a style turns it on. */
    readonly boldComplexScript?: boolean;
    readonly italics?: boolean;
    /** Italics for complex script characters (`w:iCs`). Defaults to `italics`; `false` turns it off even where a style turns it on. */
    readonly italicsComplexScript?: boolean;
    readonly underline?: {
        readonly color?: string | ThemeColor;
        readonly type?: (typeof UnderlineType)[keyof typeof UnderlineType];
    };
    readonly effect?: (typeof TextEffect)[keyof typeof TextEffect];
    readonly emphasisMark?: {
        readonly type?: (typeof EmphasisMarkType)[keyof typeof EmphasisMarkType];
    };
    /** The text's color: a hex color such as `"FF0000"`, `"auto"`, or a color of the document's theme such as `{ theme: "accent1" }` */
    readonly color?: string | ThemeColor;
    /** The smallest font size to kern, in half-points (`w:kern`); `0` turns kerning off even where a style turns it on. */
    readonly kern?: number | PositiveUniversalMeasure;
    readonly position?: UniversalMeasure;
    readonly size?: number | PositiveUniversalMeasure;
    readonly sizeComplexScript?: boolean | number | PositiveUniversalMeasure;
    readonly rightToLeft?: boolean;
    /** Uses the formatting for complex scripts, such as Thai and Hindi, for all the text (`w:cs`) */
    readonly complexScript?: boolean;
    readonly smallCaps?: boolean;
    readonly allCaps?: boolean;
    readonly strike?: boolean;
    readonly doubleStrike?: boolean;
    /** Lowers the text as subscript (`w:vertAlign`); `false` puts it on the baseline even where a style raises or lowers it */
    readonly subScript?: boolean;
    /** Raises the text as superscript (`w:vertAlign`); `false` puts it on the baseline even where a style raises or lowers it */
    readonly superScript?: boolean;
    /**
     * The font: a font name, a font for each character set, or one of the fonts of the document's theme, such as
     * `{ theme: "body" }`
     */
    readonly font?: string | IFontOptions | IFontAttributesProperties | IThemeFontReference;
    readonly highlight?: (typeof HighlightColor)[keyof typeof HighlightColor];
    /**
     * @deprecated Has no effect. WordprocessingML has no highlight of its own for complex script text: `highlight`
     * highlights all the run's text. docx used to write it as `w:highlightCs`, which is in no schema.
     */
    readonly highlightComplexScript?: boolean | string;
    /** Space added between characters, in twips (`w:spacing`); `0` turns it off even where a style sets it. */
    readonly characterSpacing?: number;
    readonly shading?: IShadingAttributesProperties;
    /**
     * Squeezes or spreads the run's text so that it takes up the width given, as Word's Fit Text does. Runs next to each
     * other with the same `group` are fitted to it together.
     */
    readonly fitText?: IFitTextOptions;
    readonly emboss?: boolean;
    readonly imprint?: boolean;
    readonly revision?: IRunPropertiesChangeOptions;
    readonly language?: ILanguageOptions;
    /**
     * Word's East Asian typography for the run's text: two lines in one, which sets it in two half-size lines within
     * one line, optionally in brackets, and horizontal in vertical, which sets it across the line in text that runs
     * down the page
     */
    readonly eastAsianLayout?: IEastAsianLayoutOptions;
    readonly border?: IBorderOptions;
    readonly snapToGrid?: boolean;
    /** Hides the text. `false` shows text that the run's style hides. */
    readonly vanish?: boolean;
    /**
     * Keeps a hidden paragraph mark hidden even when hidden text is shown, so its paragraph always runs on into the next one,
     * as Word's style separator does. It is meant for a paragraph's mark, with `vanish`:
     * `new Paragraph({ run: { vanish: true, specVanish: true } })`. Without `vanish`, Word doesn't hide the mark.
     */
    readonly specVanish?: boolean;
    readonly scale?: number;
    readonly math?: boolean;
};

/**
 * Options for configuring run properties.
 *
 * Extends IRunStylePropertiesOptions with a style reference.
 */
export type IRunPropertiesOptions = {
    /** Reference to a character style by name */
    readonly style?: string;
} & IRunStylePropertiesOptions;

/**
 * Options for run properties change tracking.
 *
 * Used for revision tracking when run properties have been modified.
 */
export type IRunPropertiesChangeOptions = Omit<IRunPropertiesOptions, "revision"> & IChangedAttributesProperties;

/**
 * Options for the run properties of a paragraph mark: its formatting, and whether it was inserted, deleted or moved.
 */
export type IParagraphRunPropertiesOptions = {
    /**
     * Marks the paragraph mark as inserted, as Word marks a paragraph break typed with track changes on. Writes `w:ins`
     * first in the mark's `w:rPr`
     */
    readonly insertion?: IChangedAttributesProperties;
    /**
     * Marks the paragraph mark as deleted, so that accepting the deletion joins the paragraph to the next. Writes `w:del`
     * in the mark's `w:rPr`, after any `w:ins` and before the formatting
     */
    readonly deletion?: IChangedAttributesProperties;
    /** Marks the paragraph mark as moved elsewhere, for a whole paragraph that was moved. Writes `w:moveFrom` */
    readonly moveFrom?: IChangedAttributesProperties;
    /** Marks the paragraph mark as moved here, for a whole paragraph that was moved. Writes `w:moveTo` */
    readonly moveTo?: IChangedAttributesProperties;
} & IRunPropertiesOptions;

/**
 * Gets the `scale` of the paragraph that run properties are being written in.
 *
 * The paragraph mark and equations aren't scaled, and the paragraphs of a text box have their own scale.
 */
const paragraphScale = (context: IContext): number | undefined => {
    const { stack }: { readonly stack: readonly unknown[] } = context;
    for (let i = stack.length - 1; i >= 0; i--) {
        const element = elementOf(stack[i]);
        if (element === "w:p") {
            return (stack[i] as Partial<Paragraph>).options?.scale ?? undefined;
        }
        if (element === "w:pPr" || element === "m:r") {
            return undefined;
        }
    }
    return undefined;
};

/**
 * The scale (`w:w`) of a run without one of its own, which is its paragraph's.
 *
 * WordprocessingML only has a scale for runs, so a paragraph's is written in each of them. A run can be in several
 * paragraphs, so the scale is looked up when the run is written.
 */
class ParagraphScale extends BaseXmlComponent {
    public constructor() {
        super("w:w");
    }

    public prepForXml(context: IContext): IXmlableObject | undefined {
        const scale = paragraphScale(context);
        return scale === undefined ? undefined : new NumberValueElement("w:w", wholeNumber(scale)).prepForXml(context);
    }
}

const PARAGRAPH_SCALE = new ParagraphScale();

/**
 * Represents run properties (rPr) in a WordprocessingML document.
 *
 * Run properties specify all character-level formatting applied to text,
 * such as bold, italic, font, size, color, underline, and other text effects.
 *
 * Reference: http://officeopenxml.com/WPtextFormatting.php
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_RPr">
 *   <xsd:sequence>
 *     <xsd:group ref="EG_RPrContent" minOccurs="0"/>
 *   </xsd:sequence>
 * </xsd:complexType>
 * ```
 *
 * The EG_RPrBase group includes elements like rStyle, rFonts, b, bCs, i, iCs,
 * caps, smallCaps, strike, dstrike, outline, shadow, emboss, imprint, noProof,
 * snapToGrid, vanish, color, spacing, w, kern, position, sz, szCs, highlight,
 * u, effect, bdr, shd, vertAlign, rtl, em, lang, and more.
 */
export class RunProperties extends IgnoreIfEmptyXmlComponent {
    public constructor(options?: IRunPropertiesOptions, includeIfEmpty?: boolean) {
        super("w:rPr", includeIfEmpty);

        if (!options) {
            return;
        }

        if (options.style) {
            this.push(new StringValueElement("w:rStyle", options.style));
        }

        if (options.font) {
            if (typeof options.font === "string") {
                this.push(createRunFonts(options.font));
            } else if ("name" in options.font) {
                this.push(createRunFonts(options.font.name, options.font.hint));
            } else {
                this.push(createRunFonts(options.font));
            }
        }

        if (options.bold !== undefined) {
            this.push(new OnOffElement("w:b", options.bold));
        }

        // An explicit `false` is written too, so a run can turn off what its style turns on.
        const boldComplexScript = options.boldComplexScript ?? options.bold;
        if (boldComplexScript !== undefined) {
            this.push(new OnOffElement("w:bCs", boldComplexScript));
        }

        if (options.italics !== undefined) {
            this.push(new OnOffElement("w:i", options.italics));
        }

        const italicsComplexScript = options.italicsComplexScript ?? options.italics;
        if (italicsComplexScript !== undefined) {
            this.push(new OnOffElement("w:iCs", italicsComplexScript));
        }

        // Text can't be in both, so with both on only small caps are written. One that is off is written with the other, so
        // `smallCaps: false` doesn't leave out `allCaps: true`
        if (options.allCaps !== undefined && !(options.allCaps && options.smallCaps)) {
            this.push(new OnOffElement("w:caps", options.allCaps));
        }

        if (options.smallCaps !== undefined) {
            this.push(new OnOffElement("w:smallCaps", options.smallCaps));
        }

        if (options.strike !== undefined) {
            this.push(new OnOffElement("w:strike", options.strike));
        }

        if (options.doubleStrike !== undefined) {
            this.push(new OnOffElement("w:dstrike", options.doubleStrike));
        }

        if (options.emboss !== undefined) {
            this.push(new OnOffElement("w:emboss", options.emboss));
        }

        if (options.imprint !== undefined) {
            this.push(new OnOffElement("w:imprint", options.imprint));
        }

        if (options.noProof !== undefined) {
            this.push(new OnOffElement("w:noProof", options.noProof));
        }

        if (options.snapToGrid !== undefined) {
            this.push(new OnOffElement("w:snapToGrid", options.snapToGrid));
        }

        if (options.vanish !== undefined) {
            // https://c-rex.net/projects/samples/ooxml/e1/Part4/OOXML_P4_DOCX_vanish_topic_ID0E6W3O.html
            // http://www.datypic.com/sc/ooxml/e-w_vanish-1.html
            this.push(new OnOffElement("w:vanish", options.vanish));
        }

        if (options.color) {
            this.push(new Color(options.color));
        }

        // Zero is written too, so a run can turn off the spacing or kerning its style sets.
        if (options.characterSpacing !== undefined) {
            this.push(new CharacterSpacing(options.characterSpacing));
        }

        if (options.scale !== undefined) {
            this.push(new NumberValueElement("w:w", wholeNumber(options.scale)));
        } else {
            this.root.push(PARAGRAPH_SCALE);
        }

        if (options.kern !== undefined) {
            this.push(new HpsMeasureElement("w:kern", options.kern));
        }

        if (options.position) {
            this.push(new StringValueElement("w:position", options.position));
        }

        if (options.size !== undefined) {
            this.push(new HpsMeasureElement("w:sz", options.size));
        }
        const szCs =
            options.sizeComplexScript === undefined || options.sizeComplexScript === true ? options.size : options.sizeComplexScript;
        if (szCs) {
            this.push(new HpsMeasureElement("w:szCs", szCs));
        }

        if (options.highlight) {
            this.push(new Highlight(options.highlight));
        }

        if (options.underline) {
            this.push(createUnderline(options.underline.type, options.underline.color));
        }

        if (options.effect) {
            this.push(new StringValueElement("w:effect", options.effect));
        }

        if (options.border) {
            this.push(createBorderElement("w:bdr", options.border));
        }

        if (options.shading) {
            this.push(createShading(options.shading));
        }

        if (options.fitText) {
            this.push(createFitText(options.fitText));
        }

        if (options.subScript) {
            this.push(createSubScript());
        }

        if (options.superScript) {
            this.push(createSuperScript());
        }

        // False is written too, so a run can turn off the superscript or subscript its style sets
        if (!options.subScript && !options.superScript && (options.subScript === false || options.superScript === false)) {
            this.push(createBaselineScript());
        }

        if (options.rightToLeft !== undefined) {
            this.push(new OnOffElement("w:rtl", options.rightToLeft));
        }

        if (options.complexScript !== undefined) {
            this.push(new OnOffElement("w:cs", options.complexScript));
        }

        if (options.emphasisMark) {
            this.push(createEmphasisMark(options.emphasisMark.type));
        }

        if (options.language) {
            this.push(createLanguageComponent(options.language));
        }

        if (options.eastAsianLayout) {
            this.push(createEastAsianLayout(options.eastAsianLayout));
        }

        if (options.specVanish !== undefined) {
            // https://c-rex.net/projects/samples/ooxml/e1/Part4/OOXML_P4_DOCX_specVanish_topic_ID0EIE1O.html
            this.push(new OnOffElement("w:specVanish", options.specVanish));
        }

        if (options.math !== undefined) {
            this.push(new OnOffElement("w:oMath", options.math));
        }

        if (options.revision) {
            this.push(new RunPropertiesChange(options.revision));
        }
    }

    public push(item: XmlComponent): void {
        this.root.push(item);
    }
}

/**
 * Represents the run properties of a paragraph mark (rPr inside pPr).
 *
 * They format the paragraph mark, and can mark it as inserted, deleted or moved.
 *
 * ## XSD Schema
 * ```xml
 * <xsd:complexType name="CT_ParaRPr">
 *   <xsd:sequence>
 *     <xsd:group ref="EG_ParaRPrTrackChanges" minOccurs="0"/>
 *     <xsd:group ref="EG_RPrBase" minOccurs="0" maxOccurs="unbounded"/>
 *     <xsd:element name="rPrChange" type="CT_ParaRPrChange" minOccurs="0"/>
 *   </xsd:sequence>
 * </xsd:complexType>
 * ```
 *
 * The EG_ParaRPrTrackChanges group holds ins, del, moveFrom and moveTo.
 */
export class ParagraphRunProperties extends RunProperties {
    public constructor(options?: IParagraphRunPropertiesOptions) {
        super(options);

        // The tracked changes come before the formatting and w:rPrChange that RunProperties has written
        this.root.unshift(
            ...(options?.insertion ? [new InsertionTrackChange(options.insertion)] : []),
            ...(options?.deletion ? [new DeletionTrackChange(options.deletion)] : []),
            ...(options?.moveFrom ? [new MoveTrackChange("w:moveFrom", options.moveFrom)] : []),
            ...(options?.moveTo ? [new MoveTrackChange("w:moveTo", options.moveTo)] : []),
        );
    }
}

/**
 * Represents a run properties change element for revision tracking.
 *
 * This element is used to track changes to run properties when revision
 * tracking is enabled in the document.
 */
export class RunPropertiesChange extends XmlComponent {
    public constructor(options: IRunPropertiesChangeOptions) {
        super("w:rPrChange");
        this.root.push(
            new ChangeAttributes({
                id: options.id,
                author: options.author,
                date: options.date,
            }),
        );
        // the schema requires w:rPr here, even when the run had no formatting before, and has no w:rPrChange in it. The type
        // has no revision either, but TypeScript lets one in with options that are spread
        this.addChildElement(new RunProperties({ ...options, revision: undefined }, true));
    }
}
