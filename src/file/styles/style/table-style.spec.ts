import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { BorderStyle } from "@file/border";
import { AlignmentType } from "@file/paragraph";
import { ShadingType } from "@file/shading";
import { TableBorders } from "@file/table/table-properties/table-borders";
import { WidthType } from "@file/table/table-width";
import { EMPTY_OBJECT } from "@file/xml-components";

import { StyleForTable } from "./table-style";

const BORDER = { style: BorderStyle.SINGLE, size: 4, color: "auto" } as const;
const BORDER_XML = { _attr: { "w:val": "single", "w:sz": 4, "w:color": "auto" } };

describe("StyleForTable", () => {
    describe("#constructor", () => {
        it("should set the style type to table and use the given style id", () => {
            const tree = new Formatter().format(new StyleForTable({ id: "myStyleId" }));
            expect(tree).to.deep.equal({
                "w:style": { _attr: { "w:type": "table", "w:styleId": "myStyleId" } },
            });
        });

        it("should write the style's attributes, such as its name, the style it is based on and its priority", () => {
            const tree = new Formatter().format(
                new StyleForTable({ id: "TableGrid", name: "Table Grid", basedOn: "TableNormal", uiPriority: 39, quickFormat: true }),
            );
            expect(tree).to.deep.equal({
                "w:style": [
                    { _attr: { "w:type": "table", "w:styleId": "TableGrid" } },
                    { "w:name": { _attr: { "w:val": "Table Grid" } } },
                    { "w:basedOn": { _attr: { "w:val": "TableNormal" } } },
                    { "w:uiPriority": { _attr: { "w:val": 39 } } },
                    { "w:qFormat": EMPTY_OBJECT },
                ],
            });
        });

        it("should write the formatting of the paragraphs and text in the table before the table's, as the schema orders them", () => {
            const tree = new Formatter().format(
                new StyleForTable({
                    id: "TableGrid",
                    paragraph: { spacing: { after: 0 } },
                    run: { color: "C00000" },
                    table: { alignment: AlignmentType.CENTER },
                }),
            );
            expect(tree).to.deep.equal({
                "w:style": [
                    { _attr: { "w:type": "table", "w:styleId": "TableGrid" } },
                    { "w:pPr": [{ "w:spacing": { _attr: { "w:after": 0 } } }] },
                    { "w:rPr": [{ "w:color": { _attr: { "w:val": "C00000" } } }] },
                    { "w:tblPr": [{ "w:jc": { _attr: { "w:val": "center" } } }] },
                ],
            });
        });

        it("should write the table formatting Word allows in a style, in the schema's order", () => {
            const tree = new Formatter().format(
                new StyleForTable({
                    id: "Boxed",
                    table: {
                        margins: { left: 400, right: 400 },
                        shading: { fill: "FFF2CC", type: ShadingType.CLEAR, color: "auto" },
                        borders: { top: BORDER },
                        indent: { size: 720, type: WidthType.DXA },
                        cellSpacing: { value: 60 },
                        alignment: AlignmentType.RIGHT,
                    },
                }),
            );
            expect(tree).to.deep.equal({
                "w:style": [
                    { _attr: { "w:type": "table", "w:styleId": "Boxed" } },
                    {
                        "w:tblPr": [
                            { "w:jc": { _attr: { "w:val": "right" } } },
                            { "w:tblCellSpacing": { _attr: { "w:type": "dxa", "w:w": 60 } } },
                            { "w:tblInd": { _attr: { "w:type": "dxa", "w:w": 720 } } },
                            { "w:tblBorders": [{ "w:top": BORDER_XML }] },
                            { "w:shd": { _attr: { "w:fill": "FFF2CC", "w:color": "auto", "w:val": "clear" } } },
                            {
                                "w:tblCellMar": [
                                    { "w:left": { _attr: { "w:type": "dxa", "w:w": 400 } } },
                                    { "w:right": { _attr: { "w:type": "dxa", "w:w": 400 } } },
                                ],
                            },
                        ],
                    },
                ],
            });
        });

        it("should write only the borders given, rather than a thin single line on the other sides, as a table has", () => {
            const tree = new Formatter().format(
                new StyleForTable({
                    id: "TableGrid",
                    table: {
                        borders: {
                            top: BORDER,
                            left: BORDER,
                            bottom: BORDER,
                            right: BORDER,
                            insideHorizontal: BORDER,
                            insideVertical: BORDER,
                        },
                    },
                }),
            );
            expect(tree["w:style"][1]).to.deep.equal({
                "w:tblPr": [
                    {
                        "w:tblBorders": [
                            { "w:top": BORDER_XML },
                            { "w:left": BORDER_XML },
                            { "w:bottom": BORDER_XML },
                            { "w:right": BORDER_XML },
                            { "w:insideH": BORDER_XML },
                            { "w:insideV": BORDER_XML },
                        ],
                    },
                ],
            });
            expect(
                new Formatter().format(new StyleForTable({ id: "Bottom", table: { borders: { bottom: BORDER } } }))["w:style"][1],
            ).to.deep.equal({
                "w:tblPr": [{ "w:tblBorders": [{ "w:bottom": BORDER_XML }] }],
            });
        });

        it("should write every side as none with TableBorders.NONE, which takes away the borders of the style it is based on", () => {
            const none = { _attr: { "w:val": "none", "w:sz": 0, "w:color": "auto" } };
            const tree = new Formatter().format(
                new StyleForTable({ id: "Borderless", basedOn: "TableGrid", table: { borders: TableBorders.NONE } }),
            );
            expect(tree["w:style"][2]).to.deep.equal({
                "w:tblPr": [
                    {
                        "w:tblBorders": [
                            { "w:top": none },
                            { "w:left": none },
                            { "w:bottom": none },
                            { "w:right": none },
                            { "w:insideH": none },
                            { "w:insideV": none },
                        ],
                    },
                ],
            });
        });

        it("should leave out the table's properties when they give nothing, such as margins without a side", () => {
            const tree = new Formatter().format(new StyleForTable({ id: "Plain", table: { margins: {}, borders: {} } }));
            expect(tree).to.deep.equal({
                "w:style": { _attr: { "w:type": "table", "w:styleId": "Plain" } },
            });
        });

        it("should only take the alignments a table can have, as a paragraph's such as JUSTIFIED aren't valid for a table", () => {
            const alignments = [AlignmentType.START, AlignmentType.CENTER, AlignmentType.END, AlignmentType.LEFT, AlignmentType.RIGHT];
            for (const alignment of alignments) {
                const tree = new Formatter().format(new StyleForTable({ id: "Aligned", table: { alignment } }));
                expect(tree["w:style"][1], alignment).to.deep.equal({ "w:tblPr": [{ "w:jc": { _attr: { "w:val": alignment } } }] });
            }
            // @ts-expect-error a table's w:jc is an ST_JcTable, which has no "both"
            expect(() => new StyleForTable({ id: "Justified", table: { alignment: AlignmentType.JUSTIFIED } })).not.to.throw();
        });

        it("should leave out basedOn when it is the style's own id, as a style can't be based on itself", () => {
            const tree = new Formatter().format(new StyleForTable({ id: "TableGrid", basedOn: "TableGrid" }));
            expect(tree).to.deep.equal({
                "w:style": { _attr: { "w:type": "table", "w:styleId": "TableGrid" } },
            });
        });

        it("should write the borders around a part of the table and the lines inside it", () => {
            const style = new StyleForTable({
                id: "Lined",
                conditionalFormats: {
                    firstRow: {
                        cell: {
                            borders: {
                                insideVertical: { style: BorderStyle.NIL },
                                insideHorizontal: { style: BorderStyle.NIL },
                                bottom: { style: BorderStyle.DOUBLE },
                            },
                        },
                    },
                },
            });
            expect(new Formatter().format(style)["w:style"][1]).to.deep.equal({
                "w:tblStylePr": [
                    { _attr: { "w:type": "firstRow" } },
                    {
                        "w:tcPr": [
                            {
                                "w:tcBorders": [
                                    { "w:bottom": { _attr: { "w:val": "double" } } },
                                    { "w:insideH": { _attr: { "w:val": "nil" } } },
                                    { "w:insideV": { _attr: { "w:val": "nil" } } },
                                ],
                            },
                        ],
                    },
                ],
            });
        });

        it("should write each part of the table by its name in the schema, and the band size of those that need one", () => {
            const rowBand = { "w:tblPr": [{ "w:tblStyleRowBandSize": { _attr: { "w:val": 1 } } }] };
            const columnBand = { "w:tblPr": [{ "w:tblStyleColBandSize": { _attr: { "w:val": 1 } } }] };
            const parts = [
                ["firstRow", "firstRow"],
                ["lastRow", "lastRow"],
                ["firstColumn", "firstCol"],
                ["lastColumn", "lastCol"],
                ["oddRows", "band1Horz", rowBand],
                ["evenRows", "band2Horz", rowBand],
                ["oddColumns", "band1Vert", columnBand],
                ["evenColumns", "band2Vert", columnBand],
                ["topLeftCell", "nwCell"],
                ["topRightCell", "neCell"],
                ["bottomLeftCell", "swCell"],
                ["bottomRightCell", "seCell"],
            ] as const;

            for (const [part, type, ...bandSize] of parts) {
                const style = new StyleForTable({ id: "Part", conditionalFormats: { [part]: { paragraph: { keepNext: true } } } });
                expect(new Formatter().format(style)["w:style"].slice(1), part).to.deep.equal([
                    ...bandSize,
                    { "w:tblStylePr": [{ _attr: { "w:type": type } }, { "w:pPr": [{ "w:keepNext": {} }] }] },
                ]);
            }
        });

        it("should write the formatting of parts of the table after the table's", () => {
            const style = new StyleForTable({
                id: "Banded",
                table: { alignment: AlignmentType.CENTER },
                conditionalFormats: {
                    firstRow: { paragraph: { keepNext: true }, run: { bold: true }, cell: { shading: { fill: "1F4E79" } } },
                    evenRows: { cell: { verticalAlign: "center" } },
                    evenColumns: { run: { bold: true } },
                },
            });
            const bold = { "w:rPr": [{ "w:b": {} }, { "w:bCs": {} }] };
            expect(new Formatter().format(style)["w:style"].slice(1)).to.deep.equal([
                {
                    "w:tblPr": [
                        { "w:tblStyleRowBandSize": { _attr: { "w:val": 1 } } },
                        { "w:tblStyleColBandSize": { _attr: { "w:val": 1 } } },
                        { "w:jc": { _attr: { "w:val": "center" } } },
                    ],
                },
                {
                    "w:tblStylePr": [
                        { _attr: { "w:type": "firstRow" } },
                        { "w:pPr": [{ "w:keepNext": {} }] },
                        bold,
                        { "w:tcPr": [{ "w:shd": { _attr: { "w:val": "clear", "w:fill": "1F4E79" } } }] },
                    ],
                },
                {
                    "w:tblStylePr": [
                        { _attr: { "w:type": "band2Horz" } },
                        { "w:tcPr": [{ "w:vAlign": { _attr: { "w:val": "center" } } }] },
                    ],
                },
                { "w:tblStylePr": [{ _attr: { "w:type": "band2Vert" } }, bold] },
            ]);
        });
    });
});
