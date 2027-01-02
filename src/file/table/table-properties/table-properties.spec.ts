import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { AlignmentType } from "@file/paragraph";
import { ShadingType } from "@file/shading";

import { CellSpacingType } from "../table-cell-spacing";
import { WidthType } from "../table-width";
import { OverlapType, RelativeHorizontalPosition, RelativeVerticalPosition, TableAnchorType } from "./table-float-properties";
import { TableLayoutType } from "./table-layout";
import { TableProperties } from "./table-properties";

describe("TableProperties", () => {
    describe("#constructor", () => {
        it("creates an initially empty property object", () => {
            const tp = new TableProperties({});
            // The TableProperties is ignorable if there are no attributes,
            // which results in prepForXml returning undefined, which causes
            // the formatter to throw an error if that is the only object it
            // has been asked to format.
            expect(() => new Formatter().format(tp)).to.throw("XMLComponent did not format correctly");
        });

        it("should add a table style property", () => {
            const tp = new TableProperties({
                style: "TableNormal",
            });
            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [{ "w:tblStyle": { _attr: { "w:val": "TableNormal" } } }],
            });
        });

        it("should add a table width property", () => {
            const tp = new TableProperties({
                width: {
                    size: 1234,
                    type: WidthType.DXA,
                },
            });
            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [{ "w:tblW": { _attr: { "w:type": "dxa", "w:w": 1234 } } }],
            });
        });

        it("should add a table width property with default of AUTO", () => {
            const tp = new TableProperties({
                width: {
                    size: 1234,
                },
            });

            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [{ "w:tblW": { _attr: { "w:type": "auto", "w:w": 1234 } } }],
            });
        });

        it("should add a table indent property", () => {
            const tp = new TableProperties({
                indent: {
                    size: 1234,
                    type: WidthType.DXA,
                },
            });
            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [{ "w:tblInd": { _attr: { "w:type": "dxa", "w:w": 1234 } } }],
            });
        });

        it("should add a table indent property with default of AUTO", () => {
            const tp = new TableProperties({
                indent: {
                    size: 1234,
                },
            });

            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [{ "w:tblInd": { _attr: { "w:type": "auto", "w:w": 1234 } } }],
            });
        });

        it("sets the table to fixed width layout", () => {
            const tp = new TableProperties({
                layout: TableLayoutType.FIXED,
            });

            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [{ "w:tblLayout": { _attr: { "w:type": "fixed" } } }],
            });
        });

        it("should add a table cell spacing property", () => {
            const tp = new TableProperties({
                cellSpacing: {
                    value: 1234,
                    type: CellSpacingType.DXA,
                },
            });
            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [{ "w:tblCellSpacing": { _attr: { "w:type": "dxa", "w:w": 1234 } } }],
            });
        });

        it("should write the cell spacing after the alignment and before the indent and borders, as the schema requires", () => {
            const tp = new TableProperties({
                cellSpacing: {
                    value: 1234,
                    type: CellSpacingType.DXA,
                },
                tableLook: { firstRow: true },
                borders: {},
                indent: { size: 100, type: WidthType.DXA },
                alignment: AlignmentType.CENTER,
                width: { size: 5000, type: WidthType.DXA },
            });
            const tree = new Formatter().format(tp);
            const elements = (tree["w:tblPr"] as readonly Record<string, unknown>[]).map((child) => Object.keys(child)[0]);
            expect(elements).to.deep.equal(["w:tblW", "w:jc", "w:tblCellSpacing", "w:tblInd", "w:tblBorders", "w:tblLook"]);
        });

        it("should write a floating table's overlap beside w:tblpPr, not inside it", () => {
            const tp = new TableProperties({
                style: "TableNormal",
                float: {
                    horizontalAnchor: TableAnchorType.MARGIN,
                    overlap: OverlapType.NEVER,
                },
                visuallyRightToLeft: true,
            });
            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [
                    { "w:tblStyle": { _attr: { "w:val": "TableNormal" } } },
                    { "w:tblpPr": { _attr: { "w:horzAnchor": "margin" } } },
                    { "w:tblOverlap": { _attr: { "w:val": "never" } } },
                    { "w:bidiVisual": {} },
                ],
            });
        });

        it("should write a table lined up inline down the page in line with the text, without w:tblpPr or w:tblOverlap, as Word places a floating one beside the text", () => {
            const tp = new TableProperties({
                float: {
                    horizontalAnchor: TableAnchorType.TEXT,
                    verticalAnchor: TableAnchorType.TEXT,
                    absoluteVerticalPosition: 200,
                    relativeVerticalPosition: RelativeVerticalPosition.INLINE,
                    leftFromText: 100,
                    overlap: OverlapType.NEVER,
                },
                width: { size: 3000, type: WidthType.DXA },
            });
            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [{ "w:tblW": { _attr: { "w:type": "dxa", "w:w": 3000 } } }],
            });
        });

        it.each([
            [RelativeHorizontalPosition.LEFT, "left"],
            [RelativeHorizontalPosition.CENTER, "center"],
            [RelativeHorizontalPosition.RIGHT, "right"],
        ])("should align a table lined up inline down the page and %s across it with w:jc %s", (position, alignment) => {
            const tp = new TableProperties({
                float: {
                    relativeHorizontalPosition: position,
                    relativeVerticalPosition: RelativeVerticalPosition.INLINE,
                },
            });
            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [{ "w:jc": { _attr: { "w:val": alignment } } }],
            });
        });

        it("should leave a table lined up inline down the page and inside or outside across it unaligned, as w:jc has no inside or outside", () => {
            for (const position of [RelativeHorizontalPosition.INSIDE, RelativeHorizontalPosition.OUTSIDE]) {
                const tp = new TableProperties({
                    float: {
                        relativeHorizontalPosition: position,
                        relativeVerticalPosition: RelativeVerticalPosition.INLINE,
                    },
                    width: { size: 3000, type: WidthType.DXA },
                });
                const tree = new Formatter().format(tp);
                expect(tree).to.deep.equal({
                    "w:tblPr": [{ "w:tblW": { _attr: { "w:type": "dxa", "w:w": 3000 } } }],
                });
            }
        });

        it("should align a table lined up inline down the page by its own alignment over its float's", () => {
            const tp = new TableProperties({
                float: {
                    relativeHorizontalPosition: RelativeHorizontalPosition.CENTER,
                    relativeVerticalPosition: RelativeVerticalPosition.INLINE,
                },
                alignment: AlignmentType.RIGHT,
            });
            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [{ "w:jc": { _attr: { "w:val": "right" } } }],
            });
        });

        it("should keep a floating table lined up across the page by w:tblpPr, not by w:jc", () => {
            const tp = new TableProperties({
                float: {
                    relativeHorizontalPosition: RelativeHorizontalPosition.CENTER,
                    relativeVerticalPosition: RelativeVerticalPosition.TOP,
                },
            });
            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [{ "w:tblpPr": { _attr: { "w:tblpXSpec": "center", "w:tblpYSpec": "top" } } }],
            });
        });

        it("should not write an overlap for a floating table without one", () => {
            const tp = new TableProperties({
                float: {
                    horizontalAnchor: TableAnchorType.MARGIN,
                },
            });
            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [{ "w:tblpPr": { _attr: { "w:horzAnchor": "margin" } } }],
            });
        });

        it("should add a revision property", () => {
            const tp = new TableProperties({
                revision: {
                    id: 1,
                    author: "Firstname Lastname",
                    date: "123",
                },
            });
            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [
                    {
                        "w:tblPrChange": [
                            {
                                _attr: {
                                    "w:author": "Firstname Lastname",
                                    "w:date": "123",
                                    "w:id": 1,
                                },
                            },
                            {
                                "w:tblPr": {},
                            },
                        ],
                    },
                ],
            });
        });

        it("should leave out the revision of the earlier properties, as CT_TblPrBase has no tblPrChange", () => {
            const previous = { style: "Previous", revision: { id: 1, author: "John Doe", date: "122" } };
            const tp = new TableProperties({
                revision: { ...previous, id: 2, author: "Firstname Lastname", date: "123" },
            });
            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [
                    {
                        "w:tblPrChange": [
                            { _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 2 } },
                            { "w:tblPr": [{ "w:tblStyle": { _attr: { "w:val": "Previous" } } }] },
                        ],
                    },
                ],
            });
        });
    });

    describe("#cellMargin", () => {
        it("should not add cellMargin when all margin values are undefined", () => {
            const tp = new TableProperties({
                cellMargin: {},
            });
            expect(() => new Formatter().format(tp)).to.throw("XMLComponent did not format correctly");
        });

        it("adds a table cell top margin", () => {
            const tp = new TableProperties({
                cellMargin: {
                    marginUnitType: WidthType.DXA,
                    top: 1234,
                },
            });

            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [{ "w:tblCellMar": [{ "w:top": { _attr: { "w:type": "dxa", "w:w": 1234 } } }] }],
            });
        });

        it("adds a table cell left margin", () => {
            const tp = new TableProperties({
                cellMargin: {
                    marginUnitType: WidthType.DXA,
                    left: 1234,
                },
            });

            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [{ "w:tblCellMar": [{ "w:left": { _attr: { "w:type": "dxa", "w:w": 1234 } } }] }],
            });
        });
    });

    describe("#setShading", () => {
        it("sets the shading of the table", () => {
            const tp = new TableProperties({
                shading: {
                    fill: "b79c2f",
                    type: ShadingType.REVERSE_DIAGONAL_STRIPE,
                    color: "auto",
                },
            });

            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [
                    {
                        "w:shd": {
                            _attr: {
                                "w:color": "auto",
                                "w:fill": "b79c2f",
                                "w:val": "reverseDiagStripe",
                            },
                        },
                    },
                ],
            });
        });
    });

    describe("#setAlignment", () => {
        it.each([
            [AlignmentType.START, "start"],
            [AlignmentType.CENTER, "center"],
            [AlignmentType.END, "end"],
            [AlignmentType.LEFT, "left"],
            [AlignmentType.RIGHT, "right"],
        ])("writes %s as the table alignment", (alignment, value) => {
            const properties = new TableProperties({ alignment });
            expect(new Formatter().format(properties)).to.deep.equal({
                "w:tblPr": [{ "w:jc": { _attr: { "w:val": value } } }],
            });
        });

        const paragraphAlignments = [
            AlignmentType.JUSTIFIED,
            AlignmentType.DISTRIBUTE,
            AlignmentType.NUM_TAB,
            AlignmentType.LOW_KASHIDA,
            AlignmentType.MEDIUM_KASHIDA,
            AlignmentType.HIGH_KASHIDA,
            AlignmentType.THAI_DISTRIBUTE,
        ];

        it.each(paragraphAlignments)("leaves out the paragraph alignment %s", (alignment) => {
            const properties = new TableProperties({ alignment, width: { size: 3000, type: WidthType.DXA } });
            expect(new Formatter().format(properties)).to.deep.equal({
                "w:tblPr": [{ "w:tblW": { _attr: { "w:type": "dxa", "w:w": 3000 } } }],
            });
        });

        it.each(paragraphAlignments)("leaves out the paragraph alignment %s inside a revision", (alignment) => {
            const properties = new TableProperties({
                revision: { id: 1, author: "Firstname Lastname", date: "2027-01-01T12:00:00Z", alignment },
            });
            expect(new Formatter().format(properties)).to.deep.equal({
                "w:tblPr": [
                    {
                        "w:tblPrChange": [
                            { _attr: { "w:author": "Firstname Lastname", "w:date": "2027-01-01T12:00:00Z", "w:id": 1 } },
                            { "w:tblPr": {} },
                        ],
                    },
                ],
            });
        });

        it("leaves the alignment to the table's style when the alignment is for paragraphs", () => {
            const properties = new TableProperties({ alignment: AlignmentType.JUSTIFIED, style: "CenteredTable" });
            expect(new Formatter().format(properties)).to.deep.equal({
                "w:tblPr": [{ "w:tblStyle": { _attr: { "w:val": "CenteredTable" } } }],
            });
        });

        it("uses an inline float's horizontal position when the alignment is for paragraphs", () => {
            const properties = new TableProperties({
                alignment: AlignmentType.JUSTIFIED,
                float: {
                    relativeHorizontalPosition: RelativeHorizontalPosition.CENTER,
                    relativeVerticalPosition: RelativeVerticalPosition.INLINE,
                },
            });
            expect(new Formatter().format(properties)).to.deep.equal({
                "w:tblPr": [{ "w:jc": { _attr: { "w:val": "center" } } }],
            });
        });
    });

    describe("#Set Virtual Right to Left", () => {
        it("sets the alignment of the table", () => {
            const tp = new TableProperties({
                visuallyRightToLeft: true,
            });
            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [
                    {
                        "w:bidiVisual": {},
                    },
                ],
            });
        });

        it("writes a table that isn't visually right to left as off, the only false value Office takes there", () => {
            const tp = new TableProperties({
                visuallyRightToLeft: false,
            });
            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [{ "w:bidiVisual": { _attr: { "w:val": "off" } } }],
            });
        });
    });

    describe("#tableLook", () => {
        it("adds table look with first row and first column enabled", () => {
            const tp = new TableProperties({
                tableLook: {
                    firstRow: true,
                    firstColumn: true,
                    noVBand: true,
                },
            });
            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [
                    {
                        "w:tblLook": {
                            _attr: {
                                "w:firstRow": true,
                                "w:firstColumn": true,
                                "w:noVBand": true,
                            },
                        },
                    },
                ],
            });
        });

        it("adds table look with all attributes", () => {
            const tp = new TableProperties({
                tableLook: {
                    firstRow: true,
                    lastRow: false,
                    firstColumn: true,
                    lastColumn: false,
                    noHBand: false,
                    noVBand: true,
                },
            });
            const tree = new Formatter().format(tp);
            expect(tree).to.deep.equal({
                "w:tblPr": [
                    {
                        "w:tblLook": {
                            _attr: {
                                "w:firstRow": true,
                                "w:lastRow": false,
                                "w:firstColumn": true,
                                "w:lastColumn": false,
                                "w:noHBand": false,
                                "w:noVBand": true,
                            },
                        },
                    },
                ],
            });
        });

        it("should add the alternative text after the table look", () => {
            const tp = new TableProperties({ altText: { title: "Sales", description: "Sales by quarter" }, tableLook: { firstRow: true } });
            expect(new Formatter().format(tp)["w:tblPr"].slice(1)).to.deep.equal([
                { "w:tblCaption": { _attr: { "w:val": "Sales" } } },
                { "w:tblDescription": { _attr: { "w:val": "Sales by quarter" } } },
            ]);
        });
    });
});
