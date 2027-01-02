import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { BorderStyle } from "@file/border";
import { FootnoteReferenceRun } from "@file/footnotes/footnote/run/reference-run";
import { Paragraph } from "@file/paragraph";
import { ShadingType } from "@file/shading";

import { TwoLinesInOneBrackets } from "./east-asian-layout";
import { EmphasisMarkType } from "./emphasis-mark";
import { Tab } from "./empty-children";
import { HighlightColor, TextEffect } from "./properties";
import { PageNumber, Run } from "./run";
import { UnderlineType } from "./underline";

describe("Run", () => {
    describe("#noProof()", () => {
        it("turns off spelling and grammar checkers for a run", () => {
            const run = new Run({
                noProof: true,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [
                    {
                        "w:rPr": [{ "w:noProof": {} }],
                    },
                ],
            });
        });
    });

    describe("#bold()", () => {
        it("it should add bold to the properties", () => {
            const run = new Run({
                bold: true,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [
                    {
                        "w:rPr": [
                            { "w:b": {} },
                            {
                                "w:bCs": {},
                            },
                        ],
                    },
                ],
            });
        });
    });

    describe("#italics()", () => {
        it("it should add italics to the properties", () => {
            const run = new Run({
                italics: true,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [
                    {
                        "w:rPr": [
                            { "w:i": {} },
                            {
                                "w:iCs": {},
                            },
                        ],
                    },
                ],
            });
        });
    });

    describe("complex script bold and italics", () => {
        const rPrOf = (options: ConstructorParameters<typeof Run>[0]) =>
            (new Formatter().format(new Run(options)) as { readonly "w:r": readonly [{ readonly "w:rPr": unknown }] })["w:r"][0]["w:rPr"];
        const off = { _attr: { "w:val": false } };

        it("should write w:bCs off when only boldComplexScript is false", () => {
            expect(rPrOf({ boldComplexScript: false })).to.deep.equal([{ "w:bCs": off }]);
        });

        it("should write w:bCs on when only boldComplexScript is true", () => {
            expect(rPrOf({ boldComplexScript: true })).to.deep.equal([{ "w:bCs": {} }]);
        });

        it("should write w:b on and w:bCs off when bold is true and boldComplexScript is false", () => {
            expect(rPrOf({ bold: true, boldComplexScript: false })).to.deep.equal([{ "w:b": {} }, { "w:bCs": off }]);
        });

        it("should write w:b off and w:bCs on when bold is false and boldComplexScript is true", () => {
            expect(rPrOf({ bold: false, boldComplexScript: true })).to.deep.equal([{ "w:b": off }, { "w:bCs": {} }]);
        });

        it("should mirror bold false into w:bCs when boldComplexScript is not given", () => {
            expect(rPrOf({ bold: false })).to.deep.equal([{ "w:b": off }, { "w:bCs": off }]);
        });

        it("should write w:iCs off when only italicsComplexScript is false", () => {
            expect(rPrOf({ italicsComplexScript: false })).to.deep.equal([{ "w:iCs": off }]);
        });

        it("should write w:iCs on when only italicsComplexScript is true", () => {
            expect(rPrOf({ italicsComplexScript: true })).to.deep.equal([{ "w:iCs": {} }]);
        });

        it("should write w:i on and w:iCs off when italics is true and italicsComplexScript is false", () => {
            expect(rPrOf({ italics: true, italicsComplexScript: false })).to.deep.equal([{ "w:i": {} }, { "w:iCs": off }]);
        });

        it("should write w:i off and w:iCs on when italics is false and italicsComplexScript is true", () => {
            expect(rPrOf({ italics: false, italicsComplexScript: true })).to.deep.equal([{ "w:i": off }, { "w:iCs": {} }]);
        });

        it("should mirror italics false into w:iCs when italicsComplexScript is not given", () => {
            expect(rPrOf({ italics: false })).to.deep.equal([{ "w:i": off }, { "w:iCs": off }]);
        });

        it("should write nothing when neither bold nor italics options are given", () => {
            expect(new Formatter().format(new Run({}))).to.deep.equal({ "w:r": {} });
        });
    });

    describe("#underline()", () => {
        it("should default to 'single' and no color", () => {
            const run = new Run({
                underline: {},
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:u": { _attr: { "w:val": "single" } } }] }],
            });
        });

        it("should set the style type and color if given", () => {
            const run = new Run({
                underline: {
                    type: UnderlineType.DOUBLE,
                    color: "990011",
                },
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:u": { _attr: { "w:val": "double", "w:color": "990011" } } }] }],
            });
        });
    });

    describe("#emphasisMark()", () => {
        it("should default to 'dot'", () => {
            const run = new Run({
                emphasisMark: {},
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:em": { _attr: { "w:val": "dot" } } }] }],
            });
        });

        it("should set the style type if given", () => {
            const run = new Run({
                emphasisMark: {
                    type: EmphasisMarkType.DOT,
                },
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:em": { _attr: { "w:val": "dot" } } }] }],
            });
        });
    });

    describe("#eastAsianLayout()", () => {
        it("should set the text as two lines in one in brackets", () => {
            const run = new Run({
                eastAsianLayout: { twoLinesInOne: true, brackets: TwoLinesInOneBrackets.ROUND },
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:eastAsianLayout": { _attr: { "w:combine": true, "w:combineBrackets": "round" } } }] }],
            });
        });

        it("should write w:eastAsianLayout after w:lang, as the schema orders them", () => {
            const run = new Run({
                eastAsianLayout: { horizontalInVertical: true },
                language: { eastAsia: "ja-JP" },
                specVanish: true,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [
                    {
                        "w:rPr": [
                            { "w:lang": { _attr: { "w:eastAsia": "ja-JP" } } },
                            { "w:eastAsianLayout": { _attr: { "w:vert": true } } },
                            { "w:specVanish": {} },
                        ],
                    },
                ],
            });
        });
    });

    describe("#smallCaps()", () => {
        it("it should add smallCaps to the properties", () => {
            const run = new Run({
                smallCaps: true,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:smallCaps": {} }] }],
            });
        });
    });

    describe("#caps()", () => {
        it("it should add caps to the properties", () => {
            const run = new Run({
                allCaps: true,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:caps": {} }] }],
            });
        });

        it("should write all caps when small caps are off", () => {
            const run = new Run({
                allCaps: true,
                smallCaps: false,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:caps": {} }, { "w:smallCaps": { _attr: { "w:val": false } } }] }],
            });
        });

        it("should turn off a style's all caps when small caps are on", () => {
            const run = new Run({
                allCaps: false,
                smallCaps: true,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:caps": { _attr: { "w:val": false } } }, { "w:smallCaps": {} }] }],
            });
        });

        it("should turn off both", () => {
            const run = new Run({
                allCaps: false,
                smallCaps: false,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:caps": { _attr: { "w:val": false } } }, { "w:smallCaps": { _attr: { "w:val": false } } }] }],
            });
        });

        it("should only write small caps when both are on", () => {
            const run = new Run({
                allCaps: true,
                smallCaps: true,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:smallCaps": {} }] }],
            });
        });
    });

    describe("#strike()", () => {
        it("it should add strike to the properties", () => {
            const run = new Run({
                strike: true,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:strike": {} }] }],
            });
        });
    });

    describe("#doubleStrike()", () => {
        it("it should add double strike to the properties", () => {
            const run = new Run({
                doubleStrike: true,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:dstrike": {} }] }],
            });
        });
    });

    describe("#emboss()", () => {
        it("it should add emboss to the properties", () => {
            const run = new Run({
                emboss: true,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:emboss": {} }] }],
            });
        });
    });

    describe("#imprint()", () => {
        it("it should add imprint to the properties", () => {
            const run = new Run({
                imprint: true,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:imprint": {} }] }],
            });
        });
    });

    describe("#subScript()", () => {
        it("it should add subScript to the properties", () => {
            const run = new Run({
                subScript: true,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:vertAlign": { _attr: { "w:val": "subscript" } } }] }],
            });
        });

        it("should write baseline when subScript is false, to turn off what its style sets", () => {
            const run = new Run({
                subScript: false,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:vertAlign": { _attr: { "w:val": "baseline" } } }] }],
            });
        });
    });

    describe("#superScript()", () => {
        it("it should add superScript to the properties", () => {
            const run = new Run({
                superScript: true,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:vertAlign": { _attr: { "w:val": "superscript" } } }] }],
            });
        });

        it("should write baseline when superScript is false, to turn off what its style sets", () => {
            const run = new Run({
                superScript: false,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:vertAlign": { _attr: { "w:val": "baseline" } } }] }],
            });
        });

        it("should write superScript alone when subScript is false", () => {
            const run = new Run({
                subScript: false,
                superScript: true,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:vertAlign": { _attr: { "w:val": "superscript" } } }] }],
            });
        });

        it("should write baseline once when both are false", () => {
            const run = new Run({
                subScript: false,
                superScript: false,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:vertAlign": { _attr: { "w:val": "baseline" } } }] }],
            });
        });
    });

    describe("#highlight()", () => {
        it("should add the highlight to the properties, without w:highlightCs, which is in no schema", () => {
            const run = new Run({
                highlight: HighlightColor.YELLOW,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [
                    {
                        "w:rPr": [{ "w:highlight": { _attr: { "w:val": "yellow" } } }],
                    },
                ],
            });
        });
    });

    describe("#shadow()", () => {
        it("it should add shadow to the properties", () => {
            const run = new Run({
                shading: {
                    type: ShadingType.PERCENT_10,
                    fill: "00FFFF",
                    color: "FF0000",
                },
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [
                    {
                        "w:rPr": [{ "w:shd": { _attr: { "w:val": "pct10", "w:fill": "00FFFF", "w:color": "FF0000" } } }],
                    },
                ],
            });
        });
    });

    describe("#fitText()", () => {
        it("should write w:fitText after w:shd and before w:vertAlign, as Word orders them", () => {
            const run = new Run({
                superScript: true,
                fitText: { width: 2880, group: 4 },
                shading: { type: ShadingType.CLEAR, fill: "FFFF00" },
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [
                    {
                        "w:rPr": [
                            { "w:shd": { _attr: { "w:val": "clear", "w:fill": "FFFF00" } } },
                            { "w:fitText": { _attr: { "w:val": 2880, "w:id": 4 } } },
                            { "w:vertAlign": { _attr: { "w:val": "superscript" } } },
                        ],
                    },
                ],
            });
        });
    });

    describe("#break()", () => {
        it("it should add break to the run", () => {
            const run = new Run({
                break: 1,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:br": {} }],
            });
        });

        it("it should add two breaks to the run", () => {
            const run = new Run({
                break: 2,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [
                    { "w:br": {} },
                    {
                        "w:br": {},
                    },
                ],
            });
        });
    });

    describe("line endings in the text", () => {
        const t = (text: string): Record<string, unknown> => ({ "w:t": [{ _attr: { "xml:space": "preserve" } }, text] });

        it("should write a break at each line ending in the text, as Word shows a line ending in w:t as a space", () => {
            const tree = new Formatter().format(new Run({ text: "Packing list\r\n  Paper\n\nReady" }));
            expect(tree).to.deep.equal({
                "w:r": [t("Packing list"), { "w:br": {} }, t("  Paper"), { "w:br": {} }, { "w:br": {} }, t("Ready")],
            });
        });

        it("should write a break at each line ending in a string in the children, and keep the other children", () => {
            const tree = new Formatter().format(new Run({ children: ["a\nb", new Tab(), "c"] }));
            expect(tree).to.deep.equal({
                "w:r": [t("a"), { "w:br": {} }, t("b"), { "w:tab": {} }, t("c")],
            });
        });

        it("should write the breaks of the break option before the text and its own breaks", () => {
            const tree = new Formatter().format(new Run({ text: "a\nb", break: 1 }));
            expect(tree).to.deep.equal({
                "w:r": [{ "w:br": {} }, t("a"), { "w:br": {} }, t("b")],
            });
        });

        it("should give the text after a line ending the run's properties, as it is in the same run", () => {
            const tree = new Formatter().format(new Run({ text: "a\nb", bold: true }));
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:b": {} }, { "w:bCs": {} }] }, t("a"), { "w:br": {} }, t("b")],
            });
        });

        it("should write a string of more lines than a call can take as arguments, in the text or the children", () => {
            // 100,000 lines give 200,000 texts and breaks, more than push(...) takes before it throws a RangeError
            const text = "a\n".repeat(100_000);
            for (const run of [new Run({ text }), new Run({ children: [text] })]) {
                const children = new Formatter().format(run)["w:r"] as readonly Record<string, unknown>[];
                expect(children).to.have.length(200_000);
                expect(children.at(-1)).to.deep.equal({ "w:br": {} });
            }
        });
    });

    describe("#font()", () => {
        it("should set the font as named", () => {
            const run = new Run({
                font: {
                    name: "Times",
                },
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [
                    {
                        "w:rPr": [
                            {
                                "w:rFonts": {
                                    _attr: {
                                        "w:ascii": "Times",
                                        "w:cs": "Times",
                                        "w:eastAsia": "Times",
                                        "w:hAnsi": "Times",
                                    },
                                },
                            },
                        ],
                    },
                ],
            });
        });

        it("should set the font for ascii and eastAsia", () => {
            const run = new Run({
                font: {
                    ascii: "Times",
                    eastAsia: "KaiTi",
                },
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [
                    {
                        "w:rPr": [
                            {
                                "w:rFonts": {
                                    _attr: {
                                        "w:ascii": "Times",
                                        "w:eastAsia": "KaiTi",
                                    },
                                },
                            },
                        ],
                    },
                ],
            });
        });

        it("should set the font to the theme's font for body text", () => {
            const tree = new Formatter().format(new Run({ font: { theme: "body" } }));
            expect(tree["w:r"][0]["w:rPr"][0]["w:rFonts"]._attr).to.deep.equal({
                "w:asciiTheme": "minorHAnsi",
                "w:eastAsiaTheme": "minorEastAsia",
                "w:hAnsiTheme": "minorHAnsi",
                "w:cstheme": "minorBidi",
            });
        });
    });

    describe("#color", () => {
        it("should set the run to the color given", () => {
            const run = new Run({
                color: "001122",
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:color": { _attr: { "w:val": "001122" } } }] }],
            });
        });
    });

    describe("#size", () => {
        it("should take a number given as a string as the number, as JavaScript callers can pass it", () => {
            const tree = new Formatter().format(new Run({ size: "24" as never }));
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:sz": { _attr: { "w:val": 24 } } }, { "w:szCs": { _attr: { "w:val": 24 } } }] }],
            });
        });

        it("should set the run to the given size", () => {
            const run = new Run({
                size: 24,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [
                    {
                        "w:rPr": [{ "w:sz": { _attr: { "w:val": 24 } } }, { "w:szCs": { _attr: { "w:val": 24 } } }],
                    },
                ],
            });
        });
    });

    describe("#rtl", () => {
        it("should set the run to the RTL mode", () => {
            const run = new Run({
                rightToLeft: true,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:rtl": {} }] }],
            });
        });
    });

    describe("#complexScript", () => {
        it("should write w:cs between w:rtl and w:em", () => {
            const run = new Run({ rightToLeft: false, complexScript: true, emphasisMark: {} });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [
                    { "w:rPr": [{ "w:rtl": { _attr: { "w:val": false } } }, { "w:cs": {} }, { "w:em": { _attr: { "w:val": "dot" } } }] },
                ],
            });
        });

        it("should turn off what a style turns on", () => {
            const tree = new Formatter().format(new Run({ complexScript: false }));
            expect(tree).to.deep.equal({ "w:r": [{ "w:rPr": [{ "w:cs": { _attr: { "w:val": false } } }] }] });
        });
    });

    describe("#page numbers", () => {
        const text = (value: string) => ({ "w:t": [{ _attr: { "xml:space": "preserve" } }, value] });
        const fieldChar = (type: string) => ({ "w:fldChar": { _attr: { "w:fldCharType": type } } });
        const instruction = (code: string) => ({ "w:instrText": [{ _attr: { "xml:space": "preserve" } }, code] });
        const font = { "w:rFonts": { _attr: { "w:ascii": "Arial", "w:cs": "Arial", "w:eastAsia": "Arial", "w:hAnsi": "Arial" } } };
        const properties = { "w:rPr": [font, { "w:b": {} }, { "w:bCs": {} }] };

        it.each([
            [PageNumber.TOTAL_PAGES, "NUMPAGES"],
            [PageNumber.TOTAL_PAGES_IN_SECTION, "SECTIONPAGES"],
            [PageNumber.CURRENT, "PAGE"],
            [PageNumber.CURRENT_SECTION, "SECTION"],
        ])("should write %s as a field whose characters and instruction are each in a run of their own", (pageNumber, code) => {
            const paragraph = new Paragraph({ children: [new Run({ children: [pageNumber] })] });

            const tree = new Formatter().format(paragraph);
            expect(tree).to.deep.equal({
                "w:p": [
                    { "w:r": [fieldChar("begin")] },
                    { "w:r": [instruction(code)] },
                    { "w:r": [fieldChar("separate")] },
                    { "w:r": [fieldChar("end")] },
                ],
            });
        });

        it("should give each run of a field, and the text either side of it, the run's properties", () => {
            const paragraph = new Paragraph({
                children: [new Run({ font: "Arial", bold: true, children: ["Page ", PageNumber.CURRENT, " of ", PageNumber.TOTAL_PAGES] })],
            });

            const tree = new Formatter().format(paragraph);
            expect(tree).to.deep.equal({
                "w:p": [
                    { "w:r": [properties, text("Page ")] },
                    { "w:r": [properties, fieldChar("begin")] },
                    { "w:r": [properties, instruction("PAGE")] },
                    { "w:r": [properties, fieldChar("separate")] },
                    { "w:r": [properties, fieldChar("end")] },
                    { "w:r": [properties, text(" of ")] },
                    { "w:r": [properties, fieldChar("begin")] },
                    { "w:r": [properties, instruction("NUMPAGES")] },
                    { "w:r": [properties, fieldChar("separate")] },
                    { "w:r": [properties, fieldChar("end")] },
                ],
            });
        });

        it("should break only before the field when it comes first", () => {
            const paragraph = new Paragraph({ children: [new Run({ break: 1, children: [PageNumber.CURRENT] })] });

            const tree = new Formatter().format(paragraph);
            expect(tree).to.deep.equal({
                "w:p": [
                    { "w:r": [{ "w:br": {} }] },
                    { "w:r": [fieldChar("begin")] },
                    { "w:r": [instruction("PAGE")] },
                    { "w:r": [fieldChar("separate")] },
                    { "w:r": [fieldChar("end")] },
                ],
            });
        });
    });

    describe("#style", () => {
        it("should set the style to the given styleId", () => {
            const run = new Run({
                style: "myRunStyle",
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [{ "w:rPr": [{ "w:rStyle": { _attr: { "w:val": "myRunStyle" } } }] }],
            });
        });
    });

    describe("#revisions", () => {
        it("should add style revisions", () => {
            const run = new Run({
                bold: true,
                italics: true,
                revision: {
                    id: 0,
                    author: "Firstname Lastname",
                    date: "123",
                    bold: false,
                    italics: true,
                },
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [
                    {
                        "w:rPr": [
                            { "w:b": {} },
                            {
                                "w:bCs": {},
                            },
                            { "w:i": {} },
                            {
                                "w:iCs": {},
                            },
                            {
                                "w:rPrChange": [
                                    {
                                        _attr: {
                                            "w:author": "Firstname Lastname",
                                            "w:date": "123",
                                            "w:id": 0,
                                        },
                                    },
                                    {
                                        "w:rPr": [
                                            { "w:b": { _attr: { "w:val": false } } },
                                            {
                                                "w:bCs": {
                                                    _attr: {
                                                        "w:val": false,
                                                    },
                                                },
                                            },
                                            { "w:i": {} },
                                            {
                                                "w:iCs": {},
                                            },
                                        ],
                                    },
                                ],
                            },
                        ],
                    },
                ],
            });
        });

        it("should leave out the revision of the earlier formatting, as CT_RPrOriginal has no rPrChange", () => {
            const previous = { italics: true, revision: { id: 1, author: "John Doe", date: "122" } };
            const run = new Run({
                bold: true,
                revision: { ...previous, id: 2, author: "Firstname Lastname", date: "123" },
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [
                    {
                        "w:rPr": [
                            { "w:b": {} },
                            { "w:bCs": {} },
                            {
                                "w:rPrChange": [
                                    { _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 2 } },
                                    { "w:rPr": [{ "w:i": {} }, { "w:iCs": {} }] },
                                ],
                            },
                        ],
                    },
                ],
            });
        });

        it("should write an empty w:rPr when the run had no formatting before", () => {
            const run = new Run({
                bold: true,
                revision: {
                    id: 0,
                    author: "Firstname Lastname",
                    date: "123",
                },
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [
                    {
                        "w:rPr": [
                            { "w:b": {} },
                            { "w:bCs": {} },
                            {
                                "w:rPrChange": [
                                    {
                                        _attr: {
                                            "w:author": "Firstname Lastname",
                                            "w:date": "123",
                                            "w:id": 0,
                                        },
                                    },
                                    { "w:rPr": {} },
                                ],
                            },
                        ],
                    },
                ],
            });
        });
    });

    describe("#border", () => {
        it("should correctly set the border", () => {
            const run = new Run({
                border: {
                    color: "auto",
                    space: 1,
                    style: BorderStyle.SINGLE,
                    size: 6,
                },
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [
                    {
                        "w:rPr": [
                            {
                                "w:bdr": {
                                    _attr: {
                                        "w:color": "auto",
                                        "w:space": 1,
                                        "w:sz": 6,
                                        "w:val": "single",
                                    },
                                },
                            },
                        ],
                    },
                ],
            });
        });
    });

    describe("#vanish and #specVanish", () => {
        it("should correctly set vanish", () => {
            const run = new Run({
                vanish: true,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [
                    {
                        "w:rPr": [
                            {
                                "w:vanish": {},
                            },
                        ],
                    },
                ],
            });
        });

        it("should correctly set specVanish", () => {
            const run = new Run({
                specVanish: true,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [
                    {
                        "w:rPr": [
                            {
                                "w:specVanish": {},
                            },
                        ],
                    },
                ],
            });
        });

        it("should set both vanish and specVanish", () => {
            const run = new Run({
                vanish: true,
                specVanish: true,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [
                    {
                        "w:rPr": [
                            {
                                "w:vanish": {},
                            },
                            {
                                "w:specVanish": {},
                            },
                        ],
                    },
                ],
            });
        });

        it("should set specVanish from its own option when vanish is false", () => {
            const run = new Run({
                vanish: false,
                specVanish: true,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [
                    {
                        "w:rPr": [
                            {
                                "w:vanish": {
                                    _attr: {
                                        "w:val": false,
                                    },
                                },
                            },
                            {
                                "w:specVanish": {},
                            },
                        ],
                    },
                ],
            });
        });

        it("should write vanish and specVanish when they are false, so a run can show text its style hides", () => {
            const run = new Run({
                vanish: false,
                specVanish: false,
            });
            const tree = new Formatter().format(run);
            expect(tree).to.deep.equal({
                "w:r": [
                    {
                        "w:rPr": [
                            {
                                "w:vanish": {
                                    _attr: {
                                        "w:val": false,
                                    },
                                },
                            },
                            {
                                "w:specVanish": {
                                    _attr: {
                                        "w:val": false,
                                    },
                                },
                            },
                        ],
                    },
                ],
            });
        });

        describe("#scale", () => {
            it("should write a whole number", () => {
                const tree = new Formatter().format(new Run({ scale: 66.6 }));
                expect(tree).to.deep.equal({ "w:r": [{ "w:rPr": [{ "w:w": { _attr: { "w:val": 66 } } }] }] });
            });

            it("should write a string as given, as JavaScript callers can pass a percentage", () => {
                const tree = new Formatter().format(new Run({ scale: "50%" as never }));
                expect(tree).to.deep.equal({ "w:r": [{ "w:rPr": [{ "w:w": { _attr: { "w:val": "50%" } } }] }] });
            });

            it("should correctly set the border", () => {
                const run = new Run({
                    scale: 200,
                });
                const tree = new Formatter().format(run);
                expect(tree).to.deep.equal({
                    "w:r": [
                        {
                            "w:rPr": [
                                {
                                    "w:w": {
                                        _attr: {
                                            "w:val": 200,
                                        },
                                    },
                                },
                            ],
                        },
                    ],
                });
            });
        });

        describe("#language", () => {
            it("should correctly set the language", () => {
                const run = new Run({
                    language: {
                        value: "en-US",
                        eastAsia: "zh-CN",
                        bidirectional: "ar-SA",
                    },
                });
                const tree = new Formatter().format(run);
                expect(tree).to.deep.equal({
                    "w:r": [
                        {
                            "w:rPr": [
                                {
                                    "w:lang": {
                                        _attr: {
                                            "w:val": "en-US",
                                            "w:eastAsia": "zh-CN",
                                            "w:bidi": "ar-SA",
                                        },
                                    },
                                },
                            ],
                        },
                    ],
                });
            });
        });

        describe("#position", () => {
            it("should correctly set the position", () => {
                const run = new Run({
                    position: "2mm",
                });
                const tree = new Formatter().format(run);
                expect(tree).to.deep.equal({
                    "w:r": [
                        {
                            "w:rPr": [
                                {
                                    "w:position": {
                                        _attr: {
                                            "w:val": "2mm",
                                        },
                                    },
                                },
                            ],
                        },
                    ],
                });
            });
        });

        describe("#effect", () => {
            it("should correctly set the effect", () => {
                const run = new Run({
                    effect: TextEffect.ANTS_BLACK,
                });
                const tree = new Formatter().format(run);
                expect(tree).to.deep.equal({
                    "w:r": [
                        {
                            "w:rPr": [
                                {
                                    "w:effect": {
                                        _attr: {
                                            "w:val": "antsBlack",
                                        },
                                    },
                                },
                            ],
                        },
                    ],
                });
            });
        });

        describe("#math", () => {
            it("should correctly set the math", () => {
                const run = new Run({
                    math: true,
                });
                const tree = new Formatter().format(run);
                expect(tree).to.deep.equal({
                    "w:r": [
                        {
                            "w:rPr": [
                                {
                                    "w:oMath": {},
                                },
                            ],
                        },
                    ],
                });
            });

            it("should write math when it is false, to turn off math its style sets", () => {
                const run = new Run({
                    math: false,
                });
                const tree = new Formatter().format(run);
                expect(tree).to.deep.equal({
                    "w:r": [
                        {
                            "w:rPr": [
                                {
                                    "w:oMath": {
                                        _attr: {
                                            "w:val": false,
                                        },
                                    },
                                },
                            ],
                        },
                    ],
                });
            });
        });

        describe("#kern", () => {
            it("should correctly set the kern", () => {
                const run = new Run({
                    kern: "2mm",
                });
                const tree = new Formatter().format(run);
                expect(tree).to.deep.equal({
                    "w:r": [
                        {
                            "w:rPr": [
                                {
                                    "w:kern": {
                                        _attr: {
                                            "w:val": "2mm",
                                        },
                                    },
                                },
                            ],
                        },
                    ],
                });
            });

            it("should write kern when it is 0, to turn off kerning its style sets", () => {
                const run = new Run({
                    kern: 0,
                });
                const tree = new Formatter().format(run);
                expect(tree).to.deep.equal({
                    "w:r": [{ "w:rPr": [{ "w:kern": { _attr: { "w:val": 0 } } }] }],
                });
            });
        });

        describe("#characterSpacing", () => {
            it("should write characterSpacing when it is 0, to turn off the spacing its style sets", () => {
                const run = new Run({
                    characterSpacing: 0,
                });
                const tree = new Formatter().format(run);
                expect(tree).to.deep.equal({
                    "w:r": [{ "w:rPr": [{ "w:spacing": { _attr: { "w:val": 0 } } }] }],
                });
            });
        });

        describe("#snapToGrid", () => {
            it("should correctly set the snapToGrid", () => {
                const run = new Run({
                    snapToGrid: true,
                });
                const tree = new Formatter().format(run);
                expect(tree).to.deep.equal({
                    "w:r": [
                        {
                            "w:rPr": [
                                {
                                    "w:snapToGrid": {},
                                },
                            ],
                        },
                    ],
                });
            });
        });
    });
    describe("#children with a run", () => {
        const text = (value: string) => ({ "w:t": [{ _attr: { "xml:space": "preserve" } }, value] });
        const bold = { "w:rPr": [{ "w:b": {} }, { "w:bCs": {} }] };
        const reference = (id: number) => ({
            "w:r": [
                { "w:rPr": [{ "w:rStyle": { _attr: { "w:val": "FootnoteReference" } } }] },
                { "w:footnoteReference": { _attr: { "w:id": id } } },
            ],
        });

        it("should end the run before a footnote reference, and write the children after it in a run with the same properties", () => {
            const paragraph = new Paragraph({
                children: [new Run({ bold: true, children: ["Before", new FootnoteReferenceRun(1), "After"] })],
            });

            const tree = new Formatter().format(paragraph);
            expect(tree).to.deep.equal({
                "w:p": [{ "w:r": [bold, text("Before")] }, reference(1), { "w:r": [bold, text("After")] }],
            });
        });

        it("should split the run at each run in its children", () => {
            const paragraph = new Paragraph({
                children: [new Run({ children: ["A", new FootnoteReferenceRun(1), "B", new FootnoteReferenceRun(2), "C"] })],
            });

            const tree = new Formatter().format(paragraph);
            expect(tree).to.deep.equal({
                "w:p": [{ "w:r": [text("A")] }, reference(1), { "w:r": [text("B")] }, reference(2), { "w:r": [text("C")] }],
            });
        });

        it("should not write an empty run after a run at the end of the children, and only break before the first", () => {
            const paragraph = new Paragraph({
                children: [new Run({ break: 1, children: ["A", new FootnoteReferenceRun(1)] })],
            });

            const tree = new Formatter().format(paragraph);
            expect(tree).to.deep.equal({
                "w:p": [{ "w:r": [{ "w:br": {} }, text("A")] }, reference(1)],
            });
        });

        it("should be written as itself when it has no run in its children", () => {
            expect(new Run({ children: ["A"] }).writtenAs).to.equal(undefined);
        });
    });
});
