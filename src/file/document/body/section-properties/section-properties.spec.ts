/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { FooterWrapper } from "@file/footer-wrapper";
import { HeaderWrapper } from "@file/header-wrapper";
import { Media } from "@file/media";
import { NumberFormat } from "@file/shared/number-format";
import { VerticalAlignSection } from "@file/vertical-align";
import { convertInchesToTwip } from "@util/convenience-functions";

import { Column, type IColumnsAttributes, PageOrientation } from "./properties";
import { DocumentGridType } from "./properties/doc-grid";
import { LineNumberRestartFormat } from "./properties/line-number";
import { PageBorderOffsetFrom } from "./properties/page-borders";
import { PageNumberSeparator } from "./properties/page-number";
import { PageTextDirectionType } from "./properties/page-text-direction";
import { SectionType } from "./properties/section-type";
import { SectionProperties, sectionMarginDefaults, sectionPageSizeDefaults } from "./section-properties";

const DEFAULT_MARGINS = {
    "w:bottom": sectionMarginDefaults.BOTTOM,
    "w:footer": sectionMarginDefaults.FOOTER,
    "w:top": sectionMarginDefaults.TOP,
    "w:right": sectionMarginDefaults.RIGHT,
    "w:left": sectionMarginDefaults.LEFT,
    "w:header": sectionMarginDefaults.HEADER,
    "w:gutter": sectionMarginDefaults.GUTTER,
};

const PAGE_SIZE_DEFAULTS = {
    "w:h": sectionPageSizeDefaults.HEIGHT,
    "w:orient": sectionPageSizeDefaults.ORIENTATION,
    "w:w": sectionPageSizeDefaults.WIDTH,
};

describe("SectionProperties", () => {
    describe("#AvailableTextWidth", () => {
        it("is the default page width minus the default margins", () => {
            expect(new SectionProperties().AvailableTextWidth).to.equal(
                sectionPageSizeDefaults.WIDTH - sectionMarginDefaults.LEFT - sectionMarginDefaults.RIGHT,
            );
        });

        it("subtracts the left and right margins and the gutter", () => {
            const properties = new SectionProperties({
                page: { size: { width: 12240, height: 15840 }, margin: { left: 1000, right: 500, gutter: 200 } },
            });

            expect(properties.AvailableTextWidth).to.equal(12240 - 1000 - 500 - 200);
        });

        it("uses the page height as the width in landscape orientation", () => {
            const properties = new SectionProperties({
                page: { size: { width: 12240, height: 15840, orientation: PageOrientation.LANDSCAPE } },
            });

            expect(properties.AvailableTextWidth).to.equal(15840 - 1440 - 1440);
        });

        it("converts universal measures to twips", () => {
            const properties = new SectionProperties({
                page: { size: { width: "8.5in", height: "11in" }, margin: { left: "1in", right: "0.5in" } },
            });

            expect(properties.AvailableTextWidth).to.equal(12240 - 1440 - 720);
        });

        it("is the width of a single column in a multi-column section", () => {
            const properties = new SectionProperties({
                page: { size: { width: 12240, height: 15840 } },
                column: { count: 2, space: 720 },
            });

            expect(properties.AvailableTextWidth).to.equal((12240 - 2880 - 720) / 2);
        });

        it("assumes Word's default column spacing when none is given", () => {
            const properties = new SectionProperties({
                page: { size: { width: 12240, height: 15840 } },
                column: { count: 3 },
            });

            expect(properties.AvailableTextWidth).to.be.closeTo((12240 - 2880 - 2 * 720) / 3, 1e-9);
        });

        it("counts the columns with widths of their own when count isn't given, as createColumns does", () => {
            const children = [new Column({ width: 2880, space: 720 }), new Column({ width: 5760 })];
            const widthWith = (column: IColumnsAttributes): number =>
                new SectionProperties({ page: { size: { width: 12240, height: 15840 } }, column }).AvailableTextWidth;

            expect(widthWith({ children })).to.equal((12240 - 2880 - 720) / 2);
            // They are left out of columns of equal width, which are then 1 without a count
            expect(widthWith({ equalWidth: true, children })).to.equal(12240 - 2880);
            expect(widthWith({ children: [] })).to.equal(12240 - 2880);
        });
    });

    describe("#constructor()", () => {
        it("should create section properties with options", () => {
            const media = new Media();

            const properties = new SectionProperties({
                page: {
                    size: {
                        width: 1190,
                        height: 1680,
                        orientation: PageOrientation.PORTRAIT,
                    },
                    margin: {
                        top: "2in",
                        right: "2in",
                        bottom: "2in",
                        left: "2in",
                        header: 808,
                        footer: 808,
                        gutter: 10,
                    },
                    pageNumbers: {
                        start: 10,
                        formatType: NumberFormat.CARDINAL_TEXT,
                    },
                },
                column: {
                    space: 208,
                    count: 2,
                    separate: true,
                },
                grid: {
                    linePitch: convertInchesToTwip(0.25),
                    type: DocumentGridType.LINES,
                },
                headerWrapperGroup: {
                    default: new HeaderWrapper(media, 100),
                },
                footerWrapperGroup: {
                    even: new FooterWrapper(media, 200),
                },
                titlePage: true,
                verticalAlign: VerticalAlignSection.TOP,
            });

            const tree = new Formatter().format(properties);

            expect(Object.keys(tree)).to.deep.equal(["w:sectPr"]);
            expect(tree["w:sectPr"]).to.be.an.instanceof(Array);
            expect(tree["w:sectPr"][0]).to.deep.equal({ "w:headerReference": { _attr: { "r:id": "rId100", "w:type": "default" } } });
            expect(tree["w:sectPr"][1]).to.deep.equal({ "w:footerReference": { _attr: { "r:id": "rId200", "w:type": "even" } } });
            expect(tree["w:sectPr"][2]).to.deep.equal({ "w:pgSz": { _attr: { "w:h": 1680, "w:w": 1190, "w:orient": "portrait" } } });
            expect(tree["w:sectPr"][3]).to.deep.equal({
                "w:pgMar": {
                    _attr: {
                        "w:bottom": "2in",
                        "w:footer": 808,
                        "w:top": "2in",
                        "w:right": "2in",
                        "w:left": "2in",
                        "w:header": 808,
                        "w:gutter": 10,
                    },
                },
            });

            expect(tree["w:sectPr"][4]).to.deep.equal({ "w:pgNumType": { _attr: { "w:fmt": "cardinalText", "w:start": 10 } } });
            expect(tree["w:sectPr"][5]).to.deep.equal({ "w:cols": { _attr: { "w:space": 208, "w:sep": true, "w:num": 2 } } });
            expect(tree["w:sectPr"][6]).to.deep.equal({ "w:vAlign": { _attr: { "w:val": "top" } } });
            expect(tree["w:sectPr"][7]).to.deep.equal({ "w:titlePg": {} });
            expect(tree["w:sectPr"][8]).to.deep.equal({ "w:docGrid": { _attr: { "w:linePitch": 360, "w:type": "lines" } } });
        });

        it("should create section properties with no options", () => {
            const properties = new SectionProperties();
            const tree = new Formatter().format(properties);
            expect(Object.keys(tree)).to.deep.equal(["w:sectPr"]);
            expect(tree["w:sectPr"]).to.be.an.instanceof(Array);
            expect(tree["w:sectPr"][0]).to.deep.equal({ "w:pgSz": { _attr: PAGE_SIZE_DEFAULTS } });
            expect(tree["w:sectPr"][1]).to.deep.equal({
                "w:pgMar": { _attr: DEFAULT_MARGINS },
            });
            // expect(tree["w:sectPr"][3]).to.deep.equal({ "w:cols": { _attr: { "w:space": 708, "w:sep": false, "w:num": 1 } } });
            expect(tree["w:sectPr"][3]).to.deep.equal({ "w:docGrid": { _attr: { "w:linePitch": 360 } } });
        });

        it("should create section properties with changed options", () => {
            const properties = new SectionProperties({
                page: {
                    margin: {
                        top: 0,
                    },
                },
            });
            const tree = new Formatter().format(properties);
            expect(Object.keys(tree)).to.deep.equal(["w:sectPr"]);
            expect(tree["w:sectPr"]).to.be.an.instanceof(Array);
            expect(tree["w:sectPr"][0]).to.deep.equal({ "w:pgSz": { _attr: PAGE_SIZE_DEFAULTS } });
            expect(tree["w:sectPr"][1]).to.deep.equal({
                "w:pgMar": {
                    _attr: {
                        ...DEFAULT_MARGINS,
                        "w:top": 0,
                    },
                },
            });
        });

        it("should create section properties with changed options", () => {
            const properties = new SectionProperties({
                page: {
                    margin: {
                        bottom: 0,
                    },
                },
            });
            const tree = new Formatter().format(properties);
            expect(Object.keys(tree)).to.deep.equal(["w:sectPr"]);
            expect(tree["w:sectPr"]).to.be.an.instanceof(Array);
            expect(tree["w:sectPr"][0]).to.deep.equal({ "w:pgSz": { _attr: PAGE_SIZE_DEFAULTS } });
            expect(tree["w:sectPr"][1]).to.deep.equal({
                "w:pgMar": {
                    _attr: {
                        ...DEFAULT_MARGINS,
                        "w:bottom": 0,
                    },
                },
            });
        });

        it("should create section properties with changed options", () => {
            const properties = new SectionProperties({
                page: {
                    size: {
                        width: 0,
                        height: 0,
                        orientation: PageOrientation.LANDSCAPE,
                    },
                },
            });
            const tree = new Formatter().format(properties);
            expect(Object.keys(tree)).to.deep.equal(["w:sectPr"]);
            expect(tree["w:sectPr"]).to.be.an.instanceof(Array);
            expect(tree["w:sectPr"][0]).to.deep.equal({
                "w:pgSz": {
                    _attr: {
                        "w:h": 0,
                        "w:orient": PageOrientation.LANDSCAPE,
                        "w:w": 0,
                    },
                },
            });
            expect(tree["w:sectPr"][1]).to.deep.equal({
                "w:pgMar": {
                    _attr: DEFAULT_MARGINS,
                },
            });
        });

        describe("paper source", () => {
            it.each([
                { name: "the first page only", paperSource: { first: 1 }, expected: { "w:paperSrc": { _attr: { "w:first": 1 } } } },
                { name: "the other pages only", paperSource: { other: 2 }, expected: { "w:paperSrc": { _attr: { "w:other": 2 } } } },
                {
                    name: "both trays",
                    paperSource: { first: 1, other: 2 },
                    expected: { "w:paperSrc": { _attr: { "w:first": 1, "w:other": 2 } } },
                },
                {
                    name: "zero tray codes",
                    paperSource: { first: 0, other: 0 },
                    expected: { "w:paperSrc": { _attr: { "w:first": 0, "w:other": 0 } } },
                },
                { name: "an empty option", paperSource: {}, expected: { "w:paperSrc": { _attr: {} } } },
            ])("writes $name", ({ paperSource, expected }) => {
                const tree = new Formatter().format(new SectionProperties({ page: { paperSource } }));
                expect(tree["w:sectPr"].find((item: any) => item["w:paperSrc"] !== undefined)).to.deep.equal(expected);
            });

            it("omits the element when no paper source is given", () => {
                const tree = new Formatter().format(new SectionProperties({ page: { margin: { top: 1440 } } }));

                expect(tree["w:sectPr"].map((item: any) => Object.keys(item)[0])).to.deep.equal([
                    "w:pgSz",
                    "w:pgMar",
                    "w:pgNumType",
                    "w:docGrid",
                ]);
            });

            it("writes the paper source between page margins and borders", () => {
                const properties = new SectionProperties({
                    page: {
                        paperSource: { first: 1 },
                        borders: { pageBorders: { offsetFrom: PageBorderOffsetFrom.PAGE } },
                    },
                });
                const tree = new Formatter().format(properties);

                expect(tree["w:sectPr"].slice(1, 4)).to.deep.equal([
                    { "w:pgMar": { _attr: DEFAULT_MARGINS } },
                    { "w:paperSrc": { _attr: { "w:first": 1 } } },
                    { "w:pgBorders": { _attr: { "w:offsetFrom": "page" } } },
                ]);
            });

            it("writes the previous paper source in a tracked section change", () => {
                const properties = new SectionProperties({
                    page: { paperSource: { first: 1 } },
                    revision: { id: 1, author: "Author", date: "2024-05-01T00:00:00Z", page: { paperSource: { other: 2 } } },
                });
                const tree = new Formatter().format(properties);
                const change = tree["w:sectPr"].find((item: any) => item["w:sectPrChange"] !== undefined);
                const previous = change["w:sectPrChange"].find((item: any) => item["w:sectPr"] !== undefined);

                expect(tree["w:sectPr"].find((item: any) => item["w:paperSrc"] !== undefined)).to.deep.equal({
                    "w:paperSrc": { _attr: { "w:first": 1 } },
                });
                expect(previous["w:sectPr"].find((item: any) => item["w:paperSrc"] !== undefined)).to.deep.equal({
                    "w:paperSrc": { _attr: { "w:other": 2 } },
                });
            });
        });

        it("should create section properties with page borders", () => {
            const properties = new SectionProperties({
                page: {
                    borders: {
                        pageBorders: {
                            offsetFrom: PageBorderOffsetFrom.PAGE,
                        },
                    },
                },
            });
            const tree = new Formatter().format(properties);
            expect(Object.keys(tree)).to.deep.equal(["w:sectPr"]);
            const pgBorders = tree["w:sectPr"].find((item: any) => item["w:pgBorders"] !== undefined);
            expect(pgBorders).to.deep.equal({
                "w:pgBorders": { _attr: { "w:offsetFrom": "page" } },
            });
        });

        it("should create section properties with page number type, but without start attribute", () => {
            const properties = new SectionProperties({
                page: {
                    pageNumbers: {
                        formatType: NumberFormat.UPPER_ROMAN,
                    },
                },
            });
            const tree = new Formatter().format(properties);
            expect(Object.keys(tree)).to.deep.equal(["w:sectPr"]);
            const pgNumType = tree["w:sectPr"].find((item: any) => item["w:pgNumType"] !== undefined);
            expect(pgNumType).to.deep.equal({
                "w:pgNumType": { _attr: { "w:fmt": "upperRoman" } },
            });
        });

        it("should write the heading level of chapter numbers, and an en dash between them and page numbers as enDash", () => {
            const properties = new SectionProperties({
                page: { pageNumbers: { chapterHeadingLevel: 2, separator: PageNumberSeparator.EN_DASH } },
            });
            const tree = new Formatter().format(properties);
            const pgNumType = tree["w:sectPr"].find((item: any) => item["w:pgNumType"] !== undefined);
            expect(pgNumType).to.deep.equal({ "w:pgNumType": { _attr: { "w:chapSep": "enDash", "w:chapStyle": 2 } } });
        });

        it("should create section properties with a page number type by default", () => {
            const properties = new SectionProperties({});
            const tree = new Formatter().format(properties);
            expect(Object.keys(tree)).to.deep.equal(["w:sectPr"]);
            const pgNumType = tree["w:sectPr"].find((item: any) => item["w:pgNumType"] !== undefined);
            expect(pgNumType).to.deep.equal({ "w:pgNumType": { _attr: {} } });
        });

        it("should create section properties with section type", () => {
            const properties = new SectionProperties({
                type: SectionType.CONTINUOUS,
            });
            const tree = new Formatter().format(properties);
            expect(Object.keys(tree)).to.deep.equal(["w:sectPr"]);
            const type = tree["w:sectPr"].find((item: any) => item["w:type"] !== undefined);
            expect(type).to.deep.equal({
                "w:type": { _attr: { "w:val": "continuous" } },
            });
        });

        it("should create section properties line number type", () => {
            const properties = new SectionProperties({
                lineNumbers: {
                    countBy: 2,
                    start: 2,
                    restart: LineNumberRestartFormat.CONTINUOUS,
                    distance: 4,
                },
            });
            const tree = new Formatter().format(properties);
            expect(Object.keys(tree)).to.deep.equal(["w:sectPr"]);
            const type = tree["w:sectPr"].find((item: any) => item["w:lnNumType"] !== undefined);
            expect(type).to.deep.equal({
                "w:lnNumType": { _attr: { "w:countBy": 2, "w:distance": 4, "w:restart": "continuous", "w:start": 2 } },
            });
        });

        it("should create section properties with text flow direction", () => {
            const properties = new SectionProperties({
                page: {
                    textDirection: PageTextDirectionType.TOP_TO_BOTTOM_RIGHT_TO_LEFT,
                },
            });
            const tree = new Formatter().format(properties);
            expect(Object.keys(tree)).to.deep.equal(["w:sectPr"]);
            const type = tree["w:sectPr"].find((item: any) => item["w:textDirection"] !== undefined);
            expect(type).to.deep.equal({
                "w:textDirection": { _attr: { "w:val": "tbRl" } },
            });
        });

        it("should create right-to-left section properties", () => {
            const tree = new Formatter().format(
                new SectionProperties({
                    page: { textDirection: PageTextDirectionType.LEFT_TO_RIGHT_TOP_TO_BOTTOM },
                    bidirectional: true,
                }),
            );
            expect(tree["w:sectPr"].slice(-3)).to.deep.equal([
                { "w:textDirection": { _attr: { "w:val": "lrTb" } } },
                { "w:bidi": {} },
                { "w:docGrid": { _attr: { "w:linePitch": 360 } } },
            ]);
        });

        it("should turn off right-to-left section properties", () => {
            const tree = new Formatter().format(new SectionProperties({ bidirectional: false }));
            expect(tree["w:sectPr"]).to.deep.include({ "w:bidi": { _attr: { "w:val": false } } });
        });

        it.each([1, 5, 9])("should create section properties with page size code %i", (code) => {
            const properties = new SectionProperties({
                page: {
                    size: {
                        code,
                    },
                },
            });
            const tree = new Formatter().format(properties);

            expect(Object.keys(tree)).to.deep.equal(["w:sectPr"]);
            const pageSize = tree["w:sectPr"].find((item: any) => item["w:pgSz"] !== undefined);
            expect(pageSize).to.deep.equal({
                "w:pgSz": {
                    _attr: {
                        ...PAGE_SIZE_DEFAULTS,
                        "w:code": code,
                    },
                },
            });
        });

        it("should create section properties with revision", () => {
            const properties = new SectionProperties({
                page: {
                    textDirection: PageTextDirectionType.TOP_TO_BOTTOM_RIGHT_TO_LEFT,
                },
                revision: {
                    id: 1,
                    author: "Firstname Lastname",
                    date: "123",
                    page: {
                        textDirection: PageTextDirectionType.LEFT_TO_RIGHT_TOP_TO_BOTTOM,
                    },
                },
            });
            const tree = new Formatter().format(properties);
            expect(Object.keys(tree)).to.deep.equal(["w:sectPr"]);
            const prChange = tree["w:sectPr"].find((item: any) => item["w:sectPrChange"] !== undefined);
            expect(prChange).toBeDefined();
            const sectPrInChange = prChange["w:sectPrChange"].find((item: any) => item["w:sectPr"] !== undefined);
            expect(sectPrInChange).toBeDefined();
            const textDirection = sectPrInChange["w:sectPr"].find((item: any) => item["w:textDirection"] !== undefined);
            expect(textDirection).to.deep.equal({
                "w:textDirection": { _attr: { "w:val": "lrTb" } },
            });
        });

        it("should leave out the revision of the earlier properties, as CT_SectPrBase has no sectPrChange", () => {
            const previous = { titlePage: true, revision: { id: 1, author: "John Doe", date: "122" } };
            const properties = new SectionProperties({
                revision: { ...previous, id: 2, author: "Firstname Lastname", date: "123" },
            });
            const tree = new Formatter().format(properties);
            const { "w:sectPr": expected } = new Formatter().format(new SectionProperties({ titlePage: true }));
            expect(tree["w:sectPr"].at(-1)).to.deep.equal({
                "w:sectPrChange": [{ _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 2 } }, { "w:sectPr": expected }],
            });
        });

        it("should leave out the headers and footers of the earlier properties, as CT_SectPrBase has no references to them", () => {
            const media = new Media();
            const previous = {
                titlePage: true,
                headerWrapperGroup: { default: new HeaderWrapper(media, 100) },
                footerWrapperGroup: { default: new FooterWrapper(media, 200) },
            };
            const properties = new SectionProperties({
                revision: { ...previous, id: 2, author: "Firstname Lastname", date: "123" },
            });
            const tree = new Formatter().format(properties);
            const { "w:sectPr": expected } = new Formatter().format(new SectionProperties({ titlePage: true }));
            expect(tree["w:sectPr"].at(-1)).to.deep.equal({
                "w:sectPrChange": [{ _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 2 } }, { "w:sectPr": expected }],
            });
        });

        it("should not write footnote or endnote properties when they are not set", () => {
            const tree = new Formatter().format(new SectionProperties());
            const elements = (tree["w:sectPr"] as readonly Record<string, unknown>[]).map((child) => Object.keys(child)[0]);

            expect(elements).not.toContain("w:footnotePr");
            expect(elements).not.toContain("w:endnotePr");
        });

        it("should write footnote and endnote properties after the header and footer references and before the section type and page size", () => {
            const media = new Media();
            const properties = new SectionProperties({
                headerWrapperGroup: { default: new HeaderWrapper(media, 100) },
                footerWrapperGroup: { default: new FooterWrapper(media, 200) },
                type: SectionType.CONTINUOUS,
                endnoteProperties: { position: "docEnd", start: 1 },
                footnoteProperties: {
                    position: "sectEnd",
                    numberFormat: { type: NumberFormat.CUSTOM, format: "001" },
                    restart: "eachSect",
                },
            });
            const tree = new Formatter().format(properties);
            const elements = (tree["w:sectPr"] as readonly Record<string, unknown>[]).map((child) => Object.keys(child)[0]);

            expect(elements.slice(0, 6)).to.deep.equal([
                "w:headerReference",
                "w:footerReference",
                "w:footnotePr",
                "w:endnotePr",
                "w:type",
                "w:pgSz",
            ]);
            expect(tree["w:sectPr"][2]).to.deep.equal({
                "w:footnotePr": [
                    { "w:pos": { _attr: { "w:val": "sectEnd" } } },
                    { "w:numFmt": { _attr: { "w:val": "custom", "w:format": "001" } } },
                    { "w:numRestart": { _attr: { "w:val": "eachSect" } } },
                ],
            });
            expect(tree["w:sectPr"][3]).to.deep.equal({
                "w:endnotePr": [{ "w:pos": { _attr: { "w:val": "docEnd" } } }, { "w:numStart": { _attr: { "w:val": 1 } } }],
            });
        });

        it("should write the previous section properties last, after the document grid, as the schema requires", () => {
            const properties = new SectionProperties({
                revision: {
                    id: 1,
                    author: "Firstname Lastname",
                    date: "123",
                },
            });
            const tree = new Formatter().format(properties);
            const elements = (tree["w:sectPr"] as readonly Record<string, unknown>[]).map((child) => Object.keys(child)[0]);
            expect(elements.slice(-2)).to.deep.equal(["w:docGrid", "w:sectPrChange"]);
        });
    });
});
