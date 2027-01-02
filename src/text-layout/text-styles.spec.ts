import { describe, expect, it } from "vitest";

import { File } from "@file/file";
import type { IContext, IStylesOptions } from "docx";

import wmlSchema from "../../ooxml-schemas/ISO-IEC29500-4_2016/wml.xsd?raw";
import {
    BORDER_WIDTHS,
    WORD_DEFAULT_STYLES,
    fontOf,
    getTextStyles,
    hasDefaultParagraphSpacing,
    isArtBorder,
    isEastAsianRun,
    pointsOf,
    readCellMargins,
    readParagraphFormat,
    readRunFormat,
    readTextStyles,
    singleFontOf,
    spansOf,
    styleChain,
    unknownRunFont,
    unknownRunFormatting,
} from "./text-styles";

const contextOf = (file: File): IContext => ({ file, stack: [] }) as unknown as IContext;

const stylesOf = (styles: IStylesOptions & { readonly default?: object }): ReturnType<typeof getTextStyles> =>
    getTextStyles(contextOf(new File({ styles, sections: [] })));

describe("getTextStyles", () => {
    it("should use Word's defaults when the context has no document", () => {
        expect(getTextStyles({ stack: [] } as unknown as IContext)).to.equal(WORD_DEFAULT_STYLES);
    });

    it("should read the document's default run and paragraph formatting", () => {
        const styles = stylesOf({
            default: { document: { run: { font: "Calibri", size: 22 }, paragraph: { spacing: { after: 160, line: 259 } } } },
        });
        // A font given by name is the high ANSI font, and the font of East Asian text and of complex scripts too, and a size
        // the size of both
        expect(styles.run).to.deep.equal({
            font: "Calibri",
            size: 11,
            highAnsiFont: "Calibri",
            eastAsiaFont: "Calibri",
            complexScriptFont: "Calibri",
            complexScriptSize: 11,
        });
        expect(styles.paragraph).to.deep.equal({ spaceAfter: 8, lineSpacing: { rule: "multiple", multiple: 259 / 240 } });
    });

    it("should read the styles of a document once", () => {
        const context = contextOf(new File({ sections: [] }));
        expect(getTextStyles(context)).to.equal(getTextStyles(context));
    });

    it("should use the style marked as the default, which is Normal unless another is", () => {
        // docx writes Normal as the default paragraph style, and one in paragraphStyles takes its place
        expect(stylesOf({}).defaultParagraphStyle).to.equal("Normal");
        expect(stylesOf({ paragraphStyles: [{ id: "Normal", name: "Normal" }] }).defaultParagraphStyle).to.equal("Normal");
        // A character style called Normal isn't the default for paragraphs, and replaces docx's Normal, as ids are unique
        expect(stylesOf({ characterStyles: [{ id: "Normal", name: "Normal" }] }).defaultParagraphStyle).to.equal(undefined);

        const imported = getTextStyles(
            contextOf(
                new File({
                    externalStyles: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
    <w:style w:type="paragraph" w:default="1" w:styleId="Body"><w:name w:val="Body"/></w:style>
    <w:style w:type="paragraph" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
    <w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/></w:style>
    <w:style w:type="character" w:default="0" w:styleId="Other"><w:name w:val="Other"/></w:style>
    <w:style w:type="table"><w:name w:val="No id"/></w:style>
</w:styles>`,
                    sections: [],
                }),
            ),
        );
        expect(imported.defaultParagraphStyle).to.equal("Body");
        expect(imported.defaultCharacterStyle).to.equal("DefaultParagraphFont");
    });

    it("should leave out the formatting of Default Paragraph Font, as Word ignores it, but not that of another default", () => {
        const styles = stylesOf({
            characterStyles: [
                { id: "Large", name: "Large", run: { size: 48 } },
                { id: "DefaultParagraphFont", name: "Default Paragraph Font", basedOn: "Large", run: { bold: true } },
            ],
        });
        expect(styles.defaultCharacterStyle).to.equal("DefaultParagraphFont");
        expect(styleChain(styles, "DefaultParagraphFont", "character").map(({ run }) => run)).to.deep.equal([{}]);

        const other = readTextStyles({
            "w:styles": [
                {
                    "w:style": [
                        { _attr: { "w:type": "character", "w:default": "1", "w:styleId": "Other" } },
                        { "w:rPr": [{ "w:sz": { _attr: { "w:val": 48 } } }] },
                    ],
                },
            ],
        });
        expect(styleChain(other, other.defaultCharacterStyle, "character").map(({ run }) => run)).to.deep.equal([{ size: 24 }]);
    });

    it("should take a style without a type as a paragraph style, as the schema does and as Styles writes it", () => {
        const styles = getTextStyles(
            contextOf(
                new File({
                    externalStyles: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
    <w:style w:default="1" w:styleId="Body"><w:name w:val="Body"/><w:rPr><w:sz w:val="28"/></w:rPr></w:style>
    <w:style w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Body"/><w:rPr><w:b/></w:rPr></w:style>
</w:styles>`,
                    sections: [],
                }),
            ),
        );
        expect(styles.defaultParagraphStyle).to.equal("Body");
        // Quote is based on Body, and neither has a type
        expect(styleChain(styles, "Quote", "paragraph").map(({ run }) => run)).to.deep.equal([{ size: 14 }, { bold: true }]);
    });

    it("should read styles imported from another document, whose values are text", () => {
        const styles = getTextStyles(
            contextOf(
                new File({
                    externalStyles: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
    <w:docDefaults>
        <w:rPrDefault><w:rPr><w:rFonts w:asciiTheme="minorHAnsi" w:hAnsi="Aptos"/><w:kern w:val="2"/><w:sz w:val="24"/><w:b w:val="0"/></w:rPr></w:rPrDefault>
        <w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="278" w:lineRule="auto"/></w:pPr></w:pPrDefault>
    </w:docDefaults>
    <w:style w:type="paragraph" w:styleId="Quote">
        <w:name w:val="Quote"/>
        <w:pPr><w:spacing w:before="120" w:line="300" w:lineRule="exact"/><w:ind w:start="720" w:end="360" w:hanging="360"/><w:contextualSpacing/></w:pPr>
        <w:rPr><w:i/><w:caps w:val="off"/><w:spacing w:val="10"/><w:w w:val="90"/></w:rPr>
    </w:style>
    <w:style w:type="paragraph" w:styleId="Tall">
        <w:name w:val="Tall"/>
        <w:pPr><w:spacing w:line="480" w:lineRule="atLeast"/><w:ind w:left="100" w:right="200" w:firstLine="300"/></w:pPr>
        <w:rPr><w:rFonts w:ascii="Arial"/><w:vanish/><w:smallCaps w:val="true"/></w:rPr>
    </w:style>
</w:styles>`,
                    sections: [],
                }),
            ),
        );
        // The theme's font for body text takes the place of the font named beside it. Text is kerned from 1 point, as in
        // Word's own defaults
        expect(styles.run).to.deep.equal({ font: "Calibri", size: 12, bold: false, kerning: 1, highAnsiFont: "Aptos" });
        expect(styles.paragraph).to.deep.equal({ spaceAfter: 8, lineSpacing: { rule: "multiple", multiple: 278 / 240 } });
        expect(styles.styles.get("Quote")).to.deep.equal({
            type: "paragraph",
            name: "Quote",
            basedOn: undefined,
            run: { italic: true, allCaps: false, characterSpacing: 0.5, scale: 90 },
            paragraph: {
                spaceBefore: 6,
                lineSpacing: { rule: "exact", height: 15 },
                indentLeft: 36,
                indentRight: 18,
                firstLineIndent: -18,
                contextualSpacing: true,
            },
        });
        expect(styles.styles.get("Tall")).to.deep.equal({
            type: "paragraph",
            name: "Tall",
            basedOn: undefined,
            run: { font: "Arial", hidden: true, smallCaps: true },
            paragraph: { lineSpacing: { rule: "atLeast", height: 24 }, indentLeft: 5, indentRight: 10, firstLineIndent: 15 },
        });
    });

    it("should read the margins table styles give cells, and which table style is the default", () => {
        const styles = getTextStyles(
            contextOf(
                new File({
                    externalStyles: `<w:styles xmlns:w="main">
    <w:style w:type="table" w:styleId="Padded">
        <w:basedOn w:val="TableNormal"/>
        <w:tblPr><w:tblCellMar><w:top w:w="50" w:type="dxa"/><w:start w:w="200" w:type="dxa"/></w:tblCellMar></w:tblPr>
    </w:style>
</w:styles>`,
                    sections: [],
                }),
            ),
        );
        // docx's Normal Table, with the margins Word gives the tables it makes
        expect(styles.defaultTableStyle).to.equal("TableNormal");
        expect(styles.styles.get("TableNormal")?.cellMargins).to.deep.equal({ top: 0, bottom: 0, left: 5.4, right: 5.4 });
        expect(styles.styles.get("Padded")?.cellMargins).to.deep.equal({ top: 2.5, left: 10 });
        // Other styles have none
        expect(styles.styles.get("Normal")).not.to.have.property("cellMargins");
    });

    it("should read the size kerning starts at, in half-points or with its unit", () => {
        expect(readRunFormat([{ "w:kern": { _attr: { "w:val": 28 } } }], WORD_DEFAULT_STYLES.themeFonts)).to.deep.equal({ kerning: 14 });
        expect(readRunFormat([{ "w:kern": { _attr: { "w:val": "1.5pt" } } }], WORD_DEFAULT_STYLES.themeFonts)).to.deep.equal({
            kerning: 1.5,
        });
        expect(readRunFormat([{ "w:i": {} }], WORD_DEFAULT_STYLES.themeFonts)).to.deep.equal({ italic: true });
    });

    it("should read the fonts of the document's theme where styles and text use them", () => {
        const styles = getTextStyles(
            contextOf(
                new File({
                    theme: { fonts: { headings: "Arial", body: { latin: "Georgia", eastAsia: "Yu Mincho" } } },
                    styles: {
                        default: { document: { run: { font: { theme: "body" } } }, heading1: { run: { font: { theme: "headings" } } } },
                    },
                    sections: [],
                }),
            ),
        );
        expect(styles.themeFonts).to.deep.equal({ headings: "Arial", body: "Georgia" });
        expect(styles.run.font).to.equal("Georgia");
        expect(styles.styles.get("Heading1")?.run.font).to.equal("Arial");

        // Text in a theme font of its own
        expect(readRunFormat([{ "w:rFonts": { _attr: { "w:asciiTheme": "minorHAnsi" } } }], styles.themeFonts)).to.deep.equal({
            font: "Georgia",
        });
    });

    it("should read the theme's fonts for Latin text beside fonts named for it, and leave out theme fonts that aren't known", () => {
        const styles = getTextStyles(
            contextOf(
                new File({
                    externalStyles: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
    <w:style w:type="paragraph" w:styleId="Named"><w:name w:val="Named"/><w:rPr><w:rFonts w:ascii="Arial" w:hAnsiTheme="majorHAnsi"/></w:rPr></w:style>
    <w:style w:type="paragraph" w:styleId="HighAnsi"><w:name w:val="HighAnsi"/><w:rPr><w:rFonts w:hAnsiTheme="majorHAnsi"/></w:rPr></w:style>
    <w:style w:type="paragraph" w:styleId="Unknown"><w:name w:val="Unknown"/><w:rPr><w:rFonts w:asciiTheme="other" w:hAnsi="Tahoma"/></w:rPr></w:style>
</w:styles>`,
                    sections: [],
                }),
            ),
        );
        // Each of a run's fonts on its own: a style with a high ANSI font alone leaves the font for ASCII to its base
        expect(styles.styles.get("Named")?.run).to.deep.equal({ font: "Arial", highAnsiFont: "Calibri Light" });
        expect(styles.styles.get("HighAnsi")?.run).to.deep.equal({ highAnsiFont: "Calibri Light" });
        expect(styles.styles.get("Unknown")?.run).to.deep.equal({ highAnsiFont: "Tahoma" });
    });
});

describe("readRunFormat", () => {
    it("should read italic text, which a measurer that measures with the fonts themselves measures in their italics", () => {
        const themeFonts = { headings: "Calibri Light", body: "Calibri" };
        expect(readRunFormat([{ "w:i": {} }], themeFonts)).to.deep.equal({ italic: true });
        expect(readRunFormat([{ "w:i": { _attr: { "w:val": false } } }], themeFonts)).to.deep.equal({ italic: false });
        expect(fontOf({ font: "Arial", size: 12, italic: true, allCaps: true })).to.deep.equal({ font: "Arial", size: 12, italic: true });
    });

    it("should read a size and character spacing written with units, as docx writes them from strings", () => {
        const themeFonts = { headings: "Calibri Light", body: "Calibri" };
        expect(
            readRunFormat([{ "w:sz": { _attr: { "w:val": "12pt" } } }, { "w:spacing": { _attr: { "w:val": "-1pt" } } }], themeFonts),
        ).to.deep.equal({ size: 12, characterSpacing: -1 });
        // Word rounds a size down to a half-point in any unit, reading centimeters and millimeters to the nearest twip
        // first (word-units2 V3, stops2/word-stops-text.ts RF27a to RF27c, word-stops-text2.ts RF27d to RF27g)
        const sizes = ["11.75pt", "0.4in", "0.25in", "2pc", "0.95pi", "1cm", "10mm", "0.3cm"].map(
            (size) =>
                readRunFormat([{ "w:sz": { _attr: { "w:val": size } } }, { "w:kern": { _attr: { "w:val": size } } }], themeFonts).size,
        );
        expect(sizes).to.deep.equal([11.5, 28.5, 18, 24, 11, 28, 28, 8.5]);
        // 0.35277cm is 199.9986 twips, which rounds to 200 before it is 20 half-points
        expect(readRunFormat([{ "w:szCs": { _attr: { "w:val": "0.35277cm" } } }], themeFonts)).to.deep.equal({ complexScriptSize: 10 });
        expect(readRunFormat([{ "w:kern": { _attr: { "w:val": "1cm" } } }], themeFonts)).to.deep.equal({ kerning: 28 });
    });
});

describe("run formatting", () => {
    const themeFonts = { headings: "Calibri Light", body: "Calibri" };
    const border = (attributes: object): object => ({ "w:bdr": { _attr: attributes } });

    it("should read superscript and subscript, raised and lowered text, emphasis marks and a border", () => {
        expect(
            readRunFormat(
                [
                    { "w:vertAlign": { _attr: { "w:val": "superscript" } } },
                    { "w:position": { _attr: { "w:val": -12 } } },
                    { "w:em": { _attr: { "w:val": "dot" } } },
                    border({ "w:val": "single", "w:sz": 4, "w:space": 4, "w:color": "auto" }),
                ],
                themeFonts,
            ),
        ).to.deep.equal({
            verticalAlign: "superscript",
            position: -6,
            emphasisMark: "dot",
            // Read as a paragraph's border is
            border: {
                style: "single",
                size: 4,
                space: 4,
                shadow: false,
                frame: false,
                key: '[["w:color","auto"],["w:space","4"],["w:sz","4"],["w:val","single"]]',
            },
        });
        // "baseline" turns a style's superscript off
        expect(readRunFormat([{ "w:vertAlign": { _attr: { "w:val": "baseline" } } }], themeFonts)).to.deep.equal({
            verticalAlign: "baseline",
        });
    });

    it("should read a position written with a unit as Word does, as docx writes it: rounded down to a half-point", () => {
        // word-run-formatting.ts RF5f to RF5k: 6 points, 2.75 as 2.5, 0.1 inches as 7 points, 3 millimeters as 8.5, a pica
        const positions = ["6pt", "-6pt", "2.75pt", "0.1in", "3mm", "1pc"].map(
            (value) => readRunFormat([{ "w:position": { _attr: { "w:val": value } } }], themeFonts).position,
        );
        expect(positions).to.deep.equal([6, -6, 2.5, 7, 8.5, 12]);
    });

    it("should draw superscript and subscript at 65% of the size, to the nearest half-point and down from a quarter, in a line of the size", () => {
        // word-run-formatting.ts RF1: 10 points are 6.5, 9 are 6, 7.5 are 5, 12 are 8, 13 are 8.5, 11 are 7, and 5, 15 and
        // 25 points are 3, 9.5 and 16, where 65% is a quarter point
        const drawn = [10, 9, 7.5, 12, 13, 11, 5, 15, 25].map((size) => fontOf({ size, verticalAlign: "superscript" }).size);
        expect(drawn).to.deep.equal([6.5, 6, 5, 8, 8.5, 7, 3, 9.5, 16]);
        expect(fontOf({ font: "Arial", size: 15, verticalAlign: "subscript" })).to.deep.equal({ font: "Arial", size: 9.5, lineSize: 15 });
        // Word's default size, 10 points, without one
        expect(fontOf({ verticalAlign: "superscript" })).to.deep.equal({ size: 6.5, lineSize: 10 });
        expect(fontOf({ size: 11, verticalAlign: "baseline" })).to.deep.equal({ size: 11 });
        // In each of a run's fonts
        expect(spansOf("a永", { size: 20, verticalAlign: "superscript" })).to.deep.equal([
            { size: 13, lineSize: 20, text: "a" },
            { font: "MS Mincho", size: 13, lineSize: 20, text: "永" },
        ]);
    });

    it("should draw small capitals at 80% of the size, to the nearest half-point, and at 80% of superscript's", () => {
        // word-run-formatting.ts RF4: 12 points are 9.5, 13 are 10.5, 7 are 5.5 and 11 are 9; in superscript at 12 points, 6.5
        const small = (format: Parameters<typeof spansOf>[1]): unknown =>
            spansOf("a", format).map(({ size, lineSize }) => [size, lineSize]);
        expect([12, 13, 7, 11].map((size) => small({ size, smallCaps: true }))).to.deep.equal([
            [[9.5, 12]],
            [[10.5, 13]],
            [[5.5, 7]],
            [[9, 11]],
        ]);
        expect(small({ size: 12, smallCaps: true, verticalAlign: "superscript" })).to.deep.equal([[6.5, 12]]);
    });

    it("should carry how far text is raised, its border's room and its emphasis marks into the font it is laid out in", () => {
        const single = { style: "single", size: 4, space: 4, shadow: false, frame: false, key: "single" };
        expect(fontOf({ position: 3, border: single, emphasisMark: "dot" })).to.deep.equal({
            raise: 3,
            border: { room: 4.5, key: "single" },
            emphasis: "above",
        });
        // A double border is three times its width and a triple five, and one of no style takes its space (RF7d, RF7e, RF7h)
        expect(fontOf({ border: { ...single, style: "double", size: 6, space: 0 } }).border?.room).to.equal(2.25);
        expect(fontOf({ border: { ...single, style: "triple", size: 4, space: 0 } }).border?.room).to.equal(2.5);
        expect(fontOf({ border: { ...single, style: "none", size: 200 } }).border?.room).to.equal(4);
        // A shadow doubles the line as Word draws it, and a frame leaves it as it is: a double line of half a point, 1.5 wide,
        // takes twice that and its space with a shadow, and a dotted one of 1.5 as a frame 1.5 (word-stops-text3.ts RF24e, RF24f)
        expect(fontOf({ border: { ...single, style: "double", size: 4, space: 2, shadow: true } }).border?.room).to.equal(5);
        expect(fontOf({ border: { ...single, style: "dotted", size: 12, space: 2, frame: true } }).border?.room).to.equal(3.5);

        // No room, no raise and no marks
        expect(fontOf({ position: 0, border: { ...single, style: "none", space: 0 }, emphasisMark: "none" })).to.deep.equal({});
        expect(fontOf({ emphasisMark: "underDot" })).to.deep.equal({ emphasis: "below" });
        expect(fontOf({ emphasisMark: "comma" }).emphasis).to.equal("above");
    });

    it("should give a border round a run the room of a paragraph's border of its style", () => {
        // word-run-formatting2.ts RF12, in twips: dots, dashes, thick, outset and inset of half a point take 10, as single
        // does; waves of 3/4 of a point 60 and 105, whatever their width; thin and thick lines of half a point 40, 40, 40, 40
        // and 70, as `word-paragraph-formats.docx` B6 has them for paragraphs; and one of "nil" with a space nothing
        const twips = (style: string, size = 4, space = 0): number | undefined => {
            const room = fontOf({ border: { style, size, space, shadow: false, frame: false, key: style } }).border?.room;
            return room === undefined ? undefined : room * 20;
        };
        expect(
            ["dotted", "dashed", "dashSmallGap", "dotDash", "dotDotDash", "thick", "outset", "inset"].map((style) => twips(style)),
        ).to.deep.equal([10, 10, 10, 10, 10, 10, 10, 10]);
        expect([twips("wave", 6), twips("doubleWave", 6)]).to.deep.equal([60, 105]);
        expect(
            ["thinThickSmallGap", "thickThinSmallGap", "threeDEmboss", "threeDEngrave", "thinThickThinSmallGap"].map((style) =>
                twips(style),
            ),
        ).to.deep.equal([40, 40, 40, 40, 70]);
        expect(twips("nil", 4, 4)).to.equal(undefined);
        // An art border's size in points: apples of 12 a point from the text take 13 points (word-stops-text.ts RF25c); a
        // space past 31 points kept in five bits, so 40 is 8 (RF25d); a single border of an eighth of a point and a double
        // of none as given (RF25f, RF25e); and thin, thick and thin lines with a medium gap and thick and thin ones with a large
        // gap as wide as beside a table's cells, past the widths seen there too (RF25a, RF25b)
        expect(twips("apples", 12, 1)).to.equal(260);
        expect(twips("single", 4, 40)).to.equal(170);
        expect(twips("single", 1, 1)).to.equal(22.5);
        expect(twips("double", 0, 1)).to.equal(20);
        expect(twips("thinThickThinMediumGap", 24, 1)).to.equal(200);
        expect(twips("thickThinLargeGap", 36, 1)).to.equal(155);
        // A single border of 1.5 points 2 points from the text takes 100 twips with a shadow, which doubles its width, and 70
        // drawn as a frame (word-stops-text2.ts RF24c, RF24d), and with both, 100
        const drawn = (more: object): number | undefined =>
            (fontOf({ border: { style: "single", size: 12, space: 2, shadow: false, frame: false, key: "drawn", ...more } }).border?.room ??
                0) * 20;
        expect([drawn({ shadow: true }), drawn({ frame: true }), drawn({ shadow: true, frame: true })]).to.deep.equal([100, 70, 100]);
    });

    it("should stop at a border whose room isn't known, and at emphasis marks of a kind the schema doesn't have", () => {
        const single = { style: "single", size: 4, space: 4, shadow: false, frame: false, key: "single" };
        const unknown = "a run border of a style, width or space not yet followed";
        expect(unknownRunFormatting({ border: single, emphasisMark: "circle" })).to.equal(undefined);
        expect(unknownRunFormatting({ border: { ...single, style: "nil", shadow: true } })).to.equal(undefined);
        expect(unknownRunFormatting({ border: { ...single, shadow: true } })).to.equal(undefined);
        expect(unknownRunFormatting({ border: { ...single, frame: true } })).to.equal(undefined);
        // Other styles with a shadow or drawn as a frame are drawn as Word draws them (word-stops-text3.ts RF24e, RF24f), but
        // not a single one wider than Word draws, an art border or a line of no style with a shadow, or a line narrower than
        // Word draws as a frame
        expect(unknownRunFormatting({ border: { ...single, style: "double", shadow: true } })).to.equal(undefined);
        expect(unknownRunFormatting({ border: { ...single, style: "dotted", frame: true } })).to.equal(undefined);
        expect(unknownRunFormatting({ border: { ...single, size: 97, shadow: true } })).to.equal(unknown);
        expect(unknownRunFormatting({ border: { ...single, style: "apples", size: 12, shadow: true } })).to.equal(unknown);
        expect(unknownRunFormatting({ border: { ...single, style: "none", size: 12, shadow: true } })).to.equal(unknown);
        expect(unknownRunFormatting({ border: { ...single, size: 1, frame: true } })).to.equal(unknown);
        expect(unknownRunFormatting({ border: { ...single, size: undefined, frame: true } })).to.equal(unknown);
        // A style Word hasn't been seen to draw, thin and thick lines wider than 2¼ points, others at sizes not seen, and a
        // border without a width, narrower or wider than Word draws, or an art border wider than it draws
        expect(unknownRunFormatting({ border: { ...single, style: "thinThickMediumGap", size: 2 } })).to.equal(unknown);
        expect(unknownRunFormatting({ border: { ...single, style: "thinThickSmallGap", size: 24 } })).to.equal(unknown);
        expect(unknownRunFormatting({ border: { ...single, style: "thickThinLargeGap", size: 30 } })).to.equal(unknown);
        expect(unknownRunFormatting({ border: { ...single, size: undefined } })).to.equal(unknown);
        expect(unknownRunFormatting({ border: { ...single, size: 1, style: "double" } })).to.equal(unknown);
        expect(unknownRunFormatting({ border: { ...single, size: 97 } })).to.equal(unknown);
        expect(unknownRunFormatting({ border: { ...single, style: "apples", size: 32 } })).to.equal(unknown);
        expect(unknownRunFormatting({ border: { ...single, style: "custom" } })).to.equal(unknown);
        expect(unknownRunFormatting({ border: { ...single, style: "none", size: undefined } })).to.equal(undefined);
        expect(unknownRunFormatting({ emphasisMark: "star" })).to.equal("emphasis marks of a kind that isn't known");
        expect(fontOf({ border: { ...single, style: "custom" } })).to.deep.equal({});
    });
});

describe("OpenType features", () => {
    const themeFonts = { headings: "Calibri Light", body: "Calibri" };
    const w14 = (name: string, value?: string): object => ({ [`w14:${name}`]: value === undefined ? {} : { _attr: { "w14:val": value } } });

    it("should keep the language of kerned text, and text with ligatures, in its font, as Word kerns only within one", () => {
        const format = readRunFormat([{ "w:lang": { _attr: { "w:val": "fr-FR" } } }], themeFonts);
        expect(format).to.deep.equal({ language: "fr-FR" });
        expect(fontOf(format)).to.deep.equal({});
        expect(fontOf({ ...format, kerning: 1 })).to.deep.equal({ kerning: 1, language: "fr-FR" });
        expect(fontOf({ ...format, ligatures: "standard" })).to.deep.equal({ ligatures: "standard", language: "fr-FR" });
    });

    it("should read the ligatures text has, as Word's Normal template has them, into the font it is measured in", () => {
        const format = readRunFormat([w14("ligatures", "standardContextual")], themeFonts);
        expect(format).to.deep.equal({ ligatures: "standardContextual" });
        expect(fontOf({ ...format, size: 11 })).to.deep.equal({ size: 11, ligatures: "standardContextual" });
        // None, as without them
        expect(fontOf(readRunFormat([w14("ligatures", "none")], themeFonts))).to.deep.equal({});
    });

    it("should read the other OpenType features Word draws text with, and stop at them, as their widths aren't known", () => {
        const format = readRunFormat(
            [
                w14("numForm", "oldStyle"),
                w14("numSpacing", "proportional"),
                { "w14:stylisticSets": [{ "w14:styleSet": {} }] },
                w14("cntxtAlts"),
            ],
            themeFonts,
        );
        expect(format).to.deep.equal({
            numberForm: "oldStyle",
            numberSpacing: "proportional",
            stylisticSets: true,
            contextualAlternates: true,
        });
        expect(unknownRunFormatting(format)).to.equal("OpenType number forms or spacing");
        expect(unknownRunFormatting({ numberSpacing: "tabular" })).to.equal("OpenType number forms or spacing");
        // Figures as wide as the font's own: lining tabular ones in Calibri and Cambria, and old-style tabular ones in
        // Calibri, in their regular faces (word-stops-kerning.ts KE7b, KE7d, KE7f)
        expect(unknownRunFormatting({ font: "Calibri", numberForm: "lining", numberSpacing: "tabular" })).to.equal(undefined);
        expect(unknownRunFormatting({ font: "Calibri", numberForm: "oldStyle", numberSpacing: "tabular" })).to.equal(undefined);
        expect(unknownRunFormatting({ font: "Cambria", numberForm: "lining", numberSpacing: "tabular" })).to.equal(undefined);
        expect(unknownRunFormatting({ font: "Cambria", numberForm: "oldStyle", numberSpacing: "tabular" })).to.equal(
            "OpenType number forms or spacing",
        );
        expect(unknownRunFormatting({ font: "Calibri", numberForm: "lining", numberSpacing: "proportional" })).to.equal(
            "OpenType number forms or spacing",
        );
        expect(unknownRunFormatting({ font: "Calibri", bold: true, numberForm: "lining", numberSpacing: "tabular" })).to.equal(
            "OpenType number forms or spacing",
        );
        expect(unknownRunFormatting({ font: "Calibri", italic: true, numberForm: "lining", numberSpacing: "tabular" })).to.equal(
            "OpenType number forms or spacing",
        );
        expect(unknownRunFormatting({ stylisticSets: true })).to.equal("OpenType stylistic sets or contextual alternates");
        expect(unknownRunFormatting({ contextualAlternates: true })).to.equal("OpenType stylistic sets or contextual alternates");
        // The font's own forms, no sets and contextual alternates turned off are as without them
        const off = readRunFormat(
            [w14("numForm", "default"), w14("numSpacing", "default"), { "w14:stylisticSets": {} }, w14("cntxtAlts", "0")],
            themeFonts,
        );
        expect(off).to.deep.equal({ numberForm: "default", numberSpacing: "default", stylisticSets: false, contextualAlternates: false });
        expect(unknownRunFormatting(off)).to.equal(undefined);
    });
});

describe("hasDefaultParagraphSpacing", () => {
    it("should be whether a paragraph without formatting has space before or after it", () => {
        expect(hasDefaultParagraphSpacing(WORD_DEFAULT_STYLES)).to.equal(false);
        expect(hasDefaultParagraphSpacing(stylesOf({ default: { document: { paragraph: { spacing: { after: 160 } } } } }))).to.equal(true);
        expect(
            hasDefaultParagraphSpacing(
                stylesOf({ paragraphStyles: [{ id: "Normal", name: "Normal", paragraph: { spacing: { before: 60 } } }] }),
            ),
        ).to.equal(true);
        expect(hasDefaultParagraphSpacing(stylesOf({ default: { document: { paragraph: { spacing: { line: 276 } } } } }))).to.equal(false);
    });
});

describe("readParagraphFormat", () => {
    it("should read mirrored indents when present and preserve an explicit off value", () => {
        expect(readParagraphFormat([{ "w:mirrorIndents": {} }])).to.deep.equal({ mirrorIndents: true });
        expect(readParagraphFormat([{ "w:mirrorIndents": { _attr: { "w:val": "false" } } }])).to.deep.equal({ mirrorIndents: false });
        expect(readParagraphFormat([])).to.deep.equal({});
    });

    it("should read the settings that keep lines together or break pages, and the tab stops", () => {
        const tab = (attributes: Record<string, unknown>): object => ({ "w:tab": { _attr: attributes } });
        expect(
            readParagraphFormat([
                { "w:keepNext": {} },
                { "w:keepLines": { _attr: { "w:val": false } } },
                { "w:pageBreakBefore": {} },
                { "w:widowControl": { _attr: { "w:val": "0" } } },
                { "w:tabs": [tab({ "w:val": "end", "w:pos": 200 }), tab({ "w:val": "num", "w:pos": "400" }), tab({ "w:val": "unknown" })] },
            ]),
        ).to.deep.equal({
            keepNext: true,
            keepLines: false,
            pageBreakBefore: true,
            widowControl: false,
            tabs: [
                { position: 10, alignment: "right" },
                { position: 20, alignment: "left" },
                { position: 0, alignment: "left" },
            ],
        });
    });

    it("should read how its lines line up, which decides whether Word squeezes their spaces", () => {
        const alignment = (value: string): unknown => readParagraphFormat([{ "w:jc": { _attr: { "w:val": value } } }]).alignment;
        expect(["start", "left", "numTab"].map(alignment)).to.deep.equal(["left", "left", "left"]);
        expect(["center", "end", "right"].map(alignment)).to.deep.equal(["center", "right", "right"]);
        expect(["both", "distribute"].map(alignment)).to.deep.equal(["justified", "distributed"]);
        expect(["lowKashida", "mediumKashida", "highKashida", "thaiDistribute"].map(alignment)).to.deep.equal([
            "lowKashida",
            "mediumKashida",
            "highKashida",
            "thaiDistributed",
        ]);
        expect(alignment("unknown")).to.equal(undefined);
        expect(readParagraphFormat([])).to.deep.equal({});
    });

    it("should read lengths written with units, such as an imported document may have where docx's options take only numbers", () => {
        expect(
            readParagraphFormat([
                { "w:spacing": { _attr: { "w:before": "6pt", "w:after": "0.25in", "w:line": "14pt", "w:lineRule": "exact" } } },
                { "w:ind": { _attr: { "w:left": "1in", "w:right": "-1in", "w:hanging": "18pt" } } },
                { "w:tabs": [{ "w:tab": { _attr: { "w:val": "left", "w:pos": "3in" } } }] },
            ]),
        ).to.deep.equal({
            spaceBefore: 6,
            spaceAfter: 18,
            lineSpacing: { rule: "exact", height: 14 },
            indentLeft: 72,
            indentRight: -72,
            firstLineIndent: -18,
            tabs: [{ position: 216, alignment: "left" }],
        });
        // A line spacing in lines is in 240ths of a line, as twips are: 12 points is a single line
        expect(readParagraphFormat([{ "w:spacing": { _attr: { "w:line": "18pt", "w:lineRule": "auto" } } }])).to.deep.equal({
            lineSpacing: { rule: "multiple", multiple: 1.5 },
        });
        expect(readCellMargins([{ "w:top": { _attr: { "w:w": "0.1in", "w:type": "dxa" } } }])).to.deep.equal({ top: 7.2 });
    });

    it("should read automatic spacing, spacing in lines and indents in characters beside those in twips", () => {
        expect(
            readParagraphFormat([
                {
                    "w:spacing": {
                        _attr: {
                            "w:before": 100,
                            "w:beforeLines": "50",
                            "w:afterLines": 100,
                            "w:beforeAutospacing": "1",
                            "w:afterAutospacing": "off",
                        },
                    },
                },
                { "w:ind": { _attr: { "w:left": 720, "w:leftChars": "400", "w:endChars": 100, "w:hanging": 360, "w:hangingChars": 200 } } },
            ]),
        ).to.deep.equal({
            spaceBefore: 5,
            spaceBeforeLines: 50,
            spaceAfterLines: 100,
            autoSpaceBefore: true,
            autoSpaceAfter: false,
            indentLeft: 36,
            firstLineIndent: -18,
            indentLeftChars: 400,
            indentRightChars: 100,
            // A hanging indent in characters is a negative first line indent in characters
            firstLineChars: -200,
        });
        expect(readParagraphFormat([{ "w:ind": { _attr: { "w:firstLineChars": 200 } } }])).to.deep.equal({ firstLineChars: 200 });
    });

    it("should read each border of a paragraph with all it says, which tells paragraphs with the same borders", () => {
        const border = (attributes: Record<string, unknown>): object => ({ _attr: attributes });
        const format = readParagraphFormat([
            {
                "w:pBdr": [
                    { "w:top": border({ "w:val": "single", "w:sz": 6, "w:space": 1, "w:color": "auto" }) },
                    { "w:start": border({ "w:val": "double", "w:sz": "4", "w:shadow": "1", "w:frame": "false" }) },
                    { "w:bottom": border({ "w:val": "nil" }) },
                    { "w:between": border({ "w:val": "single", "w:sz": 6, "w:space": 1, "w:color": "auto" }) },
                    { "w:bar": border({}) },
                ],
            },
        ]);
        expect(format.borderTop).to.deep.equal({
            style: "single",
            size: 6,
            space: 1,
            shadow: false,
            frame: false,
            key: '[["w:color","auto"],["w:space","1"],["w:sz","6"],["w:val","single"]]',
        });
        expect(format.borderLeft).to.deep.include({ style: "double", size: 4, space: 0, shadow: true, frame: false });
        expect(format.borderBottom).to.deep.include({ style: "nil", space: 0 });
        expect(format.borderBetween!.key).to.equal(format.borderTop!.key);
        expect(format.borderBar).to.deep.include({ style: "none" });
        expect(format).to.not.have.any.keys("borderRight");
    });
});

describe("pointsOf", () => {
    it("should read a length in its attribute's own unit, as a number or as a string from an imported document", () => {
        expect(pointsOf(1440, 20)).to.equal(72);
        expect(pointsOf("-360", 20)).to.equal(-18);
        expect(pointsOf(24, 2)).to.equal(12);
        expect(pointsOf(undefined, 20)).to.equal(undefined);
        expect(pointsOf("auto", 20)).to.equal(undefined);
    });

    it("should read a length in a unit of OOXML's universal measure, as docx writes a length given as a string", () => {
        expect(pointsOf("1in", 20)).to.equal(72);
        expect(pointsOf("12pt", 2)).to.equal(12);
        expect(pointsOf("-6pt", 20)).to.equal(-6);
        expect(pointsOf("1pc", 20)).to.equal(12);
        expect(pointsOf("2pi", 20)).to.equal(24);
        expect(pointsOf("2.54cm", 20)).to.be.closeTo(72, 1e-9);
        expect(pointsOf("25.4mm", 20)).to.be.closeTo(72, 1e-9);
        expect(pointsOf("0.5in", 2)).to.equal(36);
    });

    it("should read a length that isn't a whole number of twips as Word does: rounded down from inches, points and picas", () => {
        // word-units2 V1 and V4, in twips
        expect(pointsOf("240.7pt", 20)! * 20).to.equal(4814);
        expect(pointsOf("240.04pt", 20)! * 20).to.equal(4800);
        expect(pointsOf("3.33375in", 20)! * 20).to.equal(4800);
        expect(pointsOf("20.0025pc", 20)! * 20).to.equal(4800);
        expect(pointsOf("0.0305in", 20)! * 20).to.equal(43);
        // Lengths that come to whole twips, which floating point makes a little less
        expect(pointsOf("0.7in", 20)! * 20).to.equal(1008);
        expect(pointsOf("0.35pt", 20)! * 20).to.equal(7);
    });

    it("should read a length that isn't a whole number of twips as Word does: to the nearest from centimeters and millimeters", () => {
        // word-units U7 and word-units2 V1: 4800.4 and 4800.6 twips
        expect(pointsOf("8.46737cm", 20)! * 20).to.equal(4800);
        expect(pointsOf("8.46772cm", 20)! * 20).to.equal(4801);
        expect(pointsOf("84.67724mm", 20)! * 20).to.equal(4801);
        expect(pointsOf("2.5cm", 20)! * 20).to.equal(1417);
    });

    it("should read a negative length's minus sign as Word does, as its whole number's only, with the fraction added", () => {
        // word-units2 V1: -10 points and 0.7 more, and 0 inches and 0.16708 more
        expect(pointsOf("-10.7pt", 20)! * 20).to.equal(-186);
        expect(pointsOf("-0.16708in", 20)! * 20).to.equal(240);
        expect(pointsOf("-6pt", 20)).to.equal(-6);
    });

    it("should read nothing from a unit without a number", () => {
        expect(pointsOf("xpt", 20)).to.equal(undefined);
        expect(pointsOf("in", 20)).to.equal(undefined);
    });
});

describe("readParagraphFormat with East Asian typography", () => {
    it("should read whether characters are kept from starting or ending lines, and whether lines break between words", () => {
        expect(
            readParagraphFormat([{ "w:kinsoku": { _attr: { "w:val": "0" } } }, { "w:wordWrap": { _attr: { "w:val": 0 } } }]),
        ).to.deep.equal({
            kinsoku: false,
            wordWrap: false,
        });
    });
});

describe("readParagraphFormat with right-to-left text", () => {
    it("should read whether the paragraph is right to left", () => {
        expect(readParagraphFormat([{ "w:bidi": {} }])).to.deep.equal({ rightToLeft: true });
        expect(readParagraphFormat([{ "w:bidi": { _attr: { "w:val": "0" } } }])).to.deep.equal({ rightToLeft: false });
    });
});

describe("readParagraphFormat with hyphenation", () => {
    it("should read whether the paragraph's words are left whole by automatic hyphenation", () => {
        expect(readParagraphFormat([{ "w:suppressAutoHyphens": {} }])).to.deep.equal({ suppressAutoHyphens: true });
        expect(readParagraphFormat([{ "w:suppressAutoHyphens": { _attr: { "w:val": "false" } } }])).to.deep.equal({
            suppressAutoHyphens: false,
        });
        expect(readParagraphFormat([])).to.deep.equal({});
    });
});

describe("readRunFormat with East Asian text and complex scripts", () => {
    const THEME = { headings: "Cambria", body: "Calibri" };

    it("should read the fonts, size, boldness and italics of East Asian text and complex scripts, and the run's direction and language", () => {
        expect(
            readRunFormat(
                [
                    { "w:rFonts": { _attr: { "w:ascii": "Arial", "w:eastAsia": "MS Mincho", "w:cs": "Times New Roman" } } },
                    { "w:b": {} },
                    { "w:bCs": { _attr: { "w:val": "0" } } },
                    { "w:iCs": {} },
                    { "w:sz": { _attr: { "w:val": 22 } } },
                    { "w:szCs": { _attr: { "w:val": "28" } } },
                    { "w:rtl": {} },
                    { "w:cs": {} },
                    { "w:lang": { _attr: { "w:val": "en-US", "w:eastAsia": "ja-JP" } } },
                ],
                THEME,
            ),
        ).to.deep.equal({
            font: "Arial",
            size: 11,
            bold: true,
            eastAsiaFont: "MS Mincho",
            complexScriptFont: "Times New Roman",
            complexScriptSize: 14,
            complexScriptBold: false,
            complexScriptItalic: true,
            rightToLeft: true,
            complexScript: true,
            eastAsianLanguage: "ja-JP",
            language: "en-US",
        });
    });

    it("should read the language of the run's other text, and whether it is checked for spelling, which Word hyphenates by", () => {
        expect(readRunFormat([{ "w:lang": { _attr: { "w:val": "de-DE" } } }, { "w:noProof": {} }], THEME)).to.deep.equal({
            language: "de-DE",
            noProof: true,
        });
    });

    it("should read the high ANSI font and the hint on their own, as Word inherits each of a run's fonts on its own", () => {
        expect(readRunFormat([{ "w:rFonts": { _attr: { "w:ascii": "SimSun", "w:hint": "eastAsia" } } }], THEME)).to.deep.equal({
            font: "SimSun",
            fontHint: "eastAsia",
        });
        expect(readRunFormat([{ "w:rFonts": { _attr: { "w:hAnsi": "Arial", "w:hAnsiTheme": "majorHAnsi" } } }], THEME)).to.deep.equal({
            highAnsiFont: "Cambria",
        });
    });

    it("should read the theme's fonts for East Asian text and complex scripts", () => {
        expect(
            readRunFormat([{ "w:rFonts": { _attr: { "w:eastAsiaTheme": "minorEastAsia", "w:cstheme": "majorBidi" } } }], THEME),
        ).to.deep.equal({
            eastAsiaFont: "Calibri",
            complexScriptFont: "Cambria",
        });
    });
});

describe("isEastAsianRun", () => {
    it("should be whether a run has an East Asian font or language", () => {
        expect(isEastAsianRun({ eastAsiaFont: "SimSun" })).to.equal(true);
        expect(isEastAsianRun({ eastAsiaFont: "Calibri", eastAsianLanguage: "ko-KR" })).to.equal(true);
        expect(isEastAsianRun({ eastAsiaFont: "Calibri", eastAsianLanguage: "en-US" })).to.equal(false);
        expect(isEastAsianRun({})).to.equal(false);
    });
});

describe("isArtBorder", () => {
    it("should be whether a style of the schema's borders is an art border's, as every one after its lines but custom is", () => {
        const values = [
            .../<xsd:simpleType name="ST_Border">([\s\S]*?)<\/xsd:simpleType>/.exec(wmlSchema)![1].matchAll(/value="(\w+)"/g),
        ].map(([, value]) => value);
        // The schema lists its lines first, from nil to inset, then its art borders, from apples, and custom last
        const lines = values.slice(0, values.indexOf("apples"));
        expect(lines).to.have.length(27);
        expect(values.filter(isArtBorder)).to.deep.equal(values.filter((value) => !lines.includes(value) && value !== "custom"));
        // Each of its lines but nil and none has a width
        expect(Object.keys(BORDER_WIDTHS).sort()).to.deep.equal(lines.filter((value) => value !== "nil" && value !== "none").sort());
    });
});

describe("spansOf", () => {
    // cspell:disable
    it("should put characters past ASCII that aren't East Asian in the run's high ANSI font where it has one of its own, as Word drew curly quotes in Calibri beside SimSun (word-stops-fe-layout2.docx FE2c, word-stops-compat2-15.docx CN10c)", () => {
        const format = { font: "SimSun", highAnsiFont: "Calibri", eastAsiaFont: "SimSun", size: 10.5 };
        expect(spansOf("a\u201c\u4e2d\u201d\u00e9", format)).to.deep.equal([
            { font: "SimSun", size: 10.5, text: "a" },
            { font: "Calibri", size: 10.5, text: "\u201c" },
            { font: "SimSun", size: 10.5, text: "\u4e2d" },
            { font: "Calibri", size: 10.5, text: "\u201d\u00e9" },
        ]);
        // Hebrew and Arabic are in the font for ASCII (word-stops-run-fonts.docx HA3b); Thai, which the rules leave out, is
        // in the high ANSI font, as Word drew Greek symbols, Cyrillic Supplement letters and a dash the rules leave out in
        // Arial beside Courier New (HA3a); and a mark is in the font of the character it is on
        expect(spansOf("\u05d0\u0627\u0e01\u00e9\u0301", format)).to.deep.equal([
            { font: "SimSun", size: 10.5, text: "\u05d0\u0627" },
            { font: "Calibri", size: 10.5, text: "\u0e01\u00e9\u0301" },
        ]);
        // The same font for both, or none for high ANSI, is one span, as before
        expect(spansOf("a\u201c", { font: "Calibri", highAnsiFont: "calibri" })).to.deep.equal([{ font: "Calibri", text: "a\u201c" }]);
        expect(spansOf("a\u201c", { font: "Calibri" })).to.deep.equal([{ font: "Calibri", text: "a\u201c" }]);
        // All of a right-to-left run is in the font for complex scripts
        expect(spansOf("a\u201c", { ...format, rightToLeft: true, complexScriptFont: "Arial" })).to.deep.equal([
            { font: "Arial", rightToLeft: true, text: "a\u201c" },
        ]);
    });

    it("should put the characters the run's hint for East Asian text moves to the East Asian font in it, as Word drew curly quotes and dashes (word-stops-run-fonts.docx HA1a to HA1c)", () => {
        // With the hint, curly quotes join the East Asian font's span, and an accented letter stays in the high ANSI font
        // but in Chinese; without it, as before
        const hinted = { font: "SimSun", highAnsiFont: "Calibri", eastAsiaFont: "SimSun", fontHint: "eastAsia" };
        expect(spansOf("a\u201c\u4e2d\u201d\u00e9", hinted)).to.deep.equal([
            { font: "SimSun", text: "a" },
            { font: "SimSun", text: "\u201c\u4e2d\u201d" },
            { font: "Calibri", text: "\u00e9" },
        ]);
        expect(spansOf("\u201d\u00e9", { ...hinted, eastAsianLanguage: "zh-CN" })).to.deep.equal([
            { font: "SimSun", text: "\u201d\u00e9" },
        ]);
        expect(spansOf("a\u201c\u4e2d\u201d\u00e9", { ...hinted, fontHint: "default" })).to.deep.equal([
            { font: "SimSun", text: "a" },
            { font: "Calibri", text: "\u201c" },
            { font: "SimSun", text: "\u4e2d" },
            { font: "Calibri", text: "\u201d\u00e9" },
        ]);
        // In English with MS Mincho for East Asian text and the hint, the quotes and dashes alone are in MS Mincho (HA1c),
        // and a mark on a quote goes with it
        const english = { font: "Calibri", highAnsiFont: "Calibri", eastAsiaFont: "MS Mincho", fontHint: "eastAsia" };
        expect(spansOf("\u201cQuoted\u201d \u2014 and \u00e9\u0301", english)).to.deep.equal([
            { font: "MS Mincho", text: "\u201c" },
            { font: "Calibri", text: "Quoted" },
            { font: "MS Mincho", text: "\u201d" },
            { font: "Calibri", text: " " },
            { font: "MS Mincho", text: "\u2014" },
            { font: "Calibri", text: " and \u00e9\u0301" },
        ]);
        expect(spansOf("\u201c\u0301", english)).to.deep.equal([{ font: "MS Mincho", text: "\u201c\u0301" }]);
        // All of a right-to-left run is in the font for complex scripts, hint or not
        expect(spansOf("\u201c\u4e2d", { ...hinted, rightToLeft: true, complexScriptFont: "Arial" })).to.deep.equal([
            { font: "Arial", rightToLeft: true, text: "\u201c\u4e2d" },
        ]);
    });

    it("should put Chinese, Japanese and Korean in the run's East Asian font, or in MS Mincho where that has none, as Word does", () => {
        expect(spansOf("ab永永", { font: "Calibri", size: 12, eastAsiaFont: "Yu Mincho" })).to.deep.equal([
            { font: "Calibri", size: 12, text: "ab" },
            { font: "Yu Mincho", size: 12, text: "永永" },
        ]);
        expect(spansOf("永a", { font: "Calibri", eastAsiaFont: "Calibri" })).to.deep.equal([
            { font: "MS Mincho", text: "永" },
            { font: "Calibri", text: "a" },
        ]);
    });

    it("should put all of a right-to-left run in the font, size, boldness and italics of complex scripts, and Hebrew in other runs in the run's", () => {
        const format = { font: "Calibri", size: 11, bold: true, italic: true, complexScriptFont: "Arial", complexScriptSize: 14 };
        // Marked as right to left, for where its lines break
        expect(spansOf("ab שלום", { ...format, rightToLeft: true })).to.deep.equal([
            { font: "Arial", size: 14, rightToLeft: true, text: "ab שלום" },
        ]);
        expect(spansOf("ab", { ...format, complexScript: true, complexScriptBold: true, complexScriptItalic: true })).to.deep.equal([
            { font: "Arial", size: 14, bold: true, italic: true, text: "ab" },
        ]);
        expect(spansOf("שלום", format)).to.deep.equal([{ font: "Calibri", size: 11, bold: true, italic: true, text: "שלום" }]);
    });

    it("should keep marks in the font of the character they are on, and write capitals and small capitals in each font", () => {
        expect(spansOf("\u0301か\u3099a", {})).to.deep.equal([{ text: "\u0301" }, { font: "MS Mincho", text: "か\u3099" }, { text: "a" }]);
        expect(spansOf("ab永", { allCaps: true, size: 10 })).to.deep.equal([
            { size: 10, text: "AB" },
            { font: "MS Mincho", size: 10, text: "永" },
        ]);
        expect(spansOf("aB永", { smallCaps: true })).to.deep.equal([
            { size: 8, lineSize: 10, text: "A" },
            { text: "B" },
            { font: "MS Mincho", text: "永" },
        ]);
        expect(spansOf("a", { hidden: true })).to.deep.equal([]);
    });
    // cspell:enable
});

describe("unknownRunFont", () => {
    it("should stop in a run with the hint for East Asian text where which font Word draws a character in hasn't been seen", () => {
        // A character the hint moves to the East Asian font is laid out where that font is East Asian (HA1a to HA1c), and
        // stops where it isn't one, or the run has none
        const simSun = { font: "SimSun", highAnsiFont: "Calibri", eastAsiaFont: "SimSun", fontHint: "eastAsia" };
        const notEastAsian =
            "a character Word draws in the East Asian font of a run with the hint for East Asian text (w:hint), such as a curly quote, in a run whose East Asian font isn't one, such as Calibri";
        expect(unknownRunFont("\u4e2d\u6587\u201c\u5f15\u53f7\u201d", simSun)).to.equal(undefined);
        expect(unknownRunFont("\u201c", { ...simSun, eastAsiaFont: "Calibri" })).to.equal(notEastAsian);
        expect(unknownRunFont("\u201c", { fontHint: "eastAsia" })).to.equal(notEastAsian);
        expect(unknownRunFont("\u4e2d\u6587 abc \u00e9", { fontHint: "eastAsia" })).to.equal(undefined);
        // In Chinese, some accented letters too
        expect(unknownRunFont("\u00e9", { fontHint: "eastAsia", eastAsianLanguage: "zh-CN" })).to.equal(notEastAsian);
        expect(unknownRunFont("\u00e9", { ...simSun, eastAsianLanguage: "zh-CN" })).to.equal(undefined);
        expect(unknownRunFont("\u00e9", { fontHint: "eastAsia", eastAsianLanguage: "ja-JP" })).to.equal(undefined);
        expect(unknownRunFont("\u201c", { fontHint: "default" })).to.equal(undefined);
        expect(unknownRunFont("\u201c", { font: "Calibri" })).to.equal(undefined);
        // A letter of Latin Extended-A to IPA Extensions with the hint is in the East Asian font in Chinese, and with an
        // East Asian font of a Chinese character set otherwise, which isn't known
        const characterSet =
            "a letter of the Latin Extended-A to IPA Extensions blocks in a run with the hint for East Asian text (w:hint), which Word draws in the East Asian font where that font's character set is Chinese";
        expect(unknownRunFont("\u0141", simSun)).to.equal(characterSet);
        expect(unknownRunFont("\u0141", { ...simSun, eastAsianLanguage: "zh-TW" })).to.equal(undefined);
        expect(unknownRunFont("\u0141", { ...simSun, fontHint: undefined })).to.equal(undefined);
        // A combining mark with the hint, which the rules put in the East Asian font on its own
        expect(unknownRunFont("e\u0301", simSun)).to.equal(
            "a combining mark in a run with the hint for East Asian text (w:hint), which the rules draw in the East Asian font on its own",
        );
        expect(unknownRunFont("e\u0301", { ...simSun, fontHint: undefined })).to.equal(undefined);
        // East Asian text in a right-to-left run with the hint is in the East Asian font rather than the complex script font
        expect(unknownRunFont("\u4e2d\u6587\u201c", { ...simSun, rightToLeft: true })).to.equal(
            "East Asian text in a run that is right to left or of a complex script, with the hint for East Asian text (w:hint)",
        );
        expect(unknownRunFont("abc\u201c", { ...simSun, rightToLeft: true })).to.equal(undefined);
        // Thai, which the rules leave out, in a run with the hint whose two fonts differ; not in one without the hint, which
        // Word drew in the high ANSI font (HA3a), nor one whose fonts are the same, nor a complex script run
        const leftOut =
            "a character of a block Word's run-font rules leave out, such as Thai, in a run with the hint for East Asian text (w:hint) and a high ANSI font other than its font for ASCII";
        expect(unknownRunFont("\u0e01", simSun)).to.equal(leftOut);
        expect(unknownRunFont("\u{1f600}", simSun)).to.equal(leftOut);
        expect(unknownRunFont("\u0e01", { ...simSun, fontHint: undefined })).to.equal(undefined);
        expect(unknownRunFont("\u0e01", { ...simSun, highAnsiFont: "SimSun" })).to.equal(undefined);
        expect(unknownRunFont("\u0e01", { ...simSun, complexScript: true })).to.equal(undefined);
        expect(unknownRunFont("a\u05d0\u4e2d\u201c\ufe00", simSun)).to.equal(undefined);
    });
});

describe("singleFontOf", () => {
    it("should give the one font of a text, such as a list number: the high ANSI font for a bullet where the run has one of its own", () => {
        const differ = { font: "Symbol", highAnsiFont: "Calibri", size: 11 };
        expect(singleFontOf("\u2022", differ)).to.deep.equal({ font: "Calibri", size: 11 });
        expect(singleFontOf("1.", differ)).to.deep.equal({ font: "Symbol", size: 11 });
        expect(singleFontOf("\u2022 1.", differ)).to.equal(undefined);
        expect(singleFontOf("\u2022 1.", { font: "Symbol", size: 11 })).to.deep.equal({ font: "Symbol", size: 11 });
        expect(singleFontOf("\u2022", { ...differ, rightToLeft: true })).to.deep.equal({ font: "Symbol", size: 11 });
        expect(singleFontOf("", differ)).to.deep.equal({ font: "Symbol", size: 11 });
        // A mark is in the font of the character it is on, as in `spansOf`
        expect(singleFontOf("1\u0301.", differ)).to.deep.equal({ font: "Symbol", size: 11 });
        expect(singleFontOf("\u00e9\u0301", differ)).to.deep.equal({ font: "Calibri", size: 11 });
        // With the hint for East Asian text, a bullet is in the East Asian font (HA1a to HA1c), and a number of it and
        // digits is of both fonts
        const hinted = { font: "Symbol", eastAsiaFont: "SimSun", fontHint: "eastAsia", size: 11 };
        expect(singleFontOf("\u2022", hinted)).to.deep.equal({ font: "SimSun", size: 11 });
        expect(singleFontOf("\u2022", { ...hinted, highAnsiFont: "Calibri" })).to.deep.equal({ font: "SimSun", size: 11 });
        expect(singleFontOf("1.", hinted)).to.deep.equal({ font: "Symbol", size: 11 });
        expect(singleFontOf("\u2022 1.", hinted)).to.equal(undefined);
        expect(singleFontOf("\u4e00.", hinted)).to.deep.equal({ font: "Symbol", size: 11 });
    });
});
