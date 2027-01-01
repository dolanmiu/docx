/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { BorderStyle } from "@file/border";
import { PageOrientation } from "@file/document/body/section-properties/properties/page-size";
import { File } from "@file/file";
import { Header } from "@file/header";
import { ShadingType } from "@file/shading";
import { VerticalAlignTable } from "@file/vertical-align";
import type { IContext, IXmlableObject } from "@file/xml-components";

import { AlignmentType, Paragraph } from "../paragraph";
import { Table } from "./table";
import { TableCell, TextDirection } from "./table-cell";
import { RelativeHorizontalPosition, RelativeVerticalPosition, TableAnchorType } from "./table-properties";
import { TableLayoutType } from "./table-properties/table-layout";
import { TableRow } from "./table-row";
import { WidthType } from "./table-width";

const BORDERS = {
    "w:tblBorders": [
        { "w:top": { _attr: { "w:val": "single", "w:sz": 4, "w:color": "auto" } } },
        { "w:left": { _attr: { "w:val": "single", "w:sz": 4, "w:color": "auto" } } },
        { "w:bottom": { _attr: { "w:val": "single", "w:sz": 4, "w:color": "auto" } } },
        { "w:right": { _attr: { "w:val": "single", "w:sz": 4, "w:color": "auto" } } },
        { "w:insideH": { _attr: { "w:val": "single", "w:sz": 4, "w:color": "auto" } } },
        { "w:insideV": { _attr: { "w:val": "single", "w:sz": 4, "w:color": "auto" } } },
    ],
};

const WIDTHS = {
    "w:tblW": {
        _attr: {
            "w:type": "auto",
            "w:w": 100,
        },
    },
};

// const f = {
//     "w:tbl": [
//         {
//             "w:tblPr": [
//                 {
//                     "w:tblCellMar": [
//                         { "w:bottom": { _attr: { "w:type": "auto", "w:w": 0 } } },
//                         { "w:top": { _attr: { "w:type": "auto", "w:w": 0 } } },
//                         { "w:left": { _attr: { "w:type": "auto", "w:w": 0 } } },
//                         { "w:right": { _attr: { "w:type": "auto", "w:w": 0 } } },
//                     ],
//                 },
//                 {
//                     "w:tblBorders": [
//                         { "w:top": { _attr: { "w:val": "single", "w:sz": 4, "w:space": 0, "w:color": "auto" } } },
//                         { "w:left": { _attr: { "w:val": "single", "w:sz": 4, "w:space": 0, "w:color": "auto" } } },
//                         { "w:bottom": { _attr: { "w:val": "single", "w:sz": 4, "w:space": 0, "w:color": "auto" } } },
//                         { "w:right": { _attr: { "w:val": "single", "w:sz": 4, "w:space": 0, "w:color": "auto" } } },
//                         { "w:insideH": { _attr: { "w:val": "single", "w:sz": 4, "w:space": 0, "w:color": "auto" } } },
//                         { "w:insideV": { _attr: { "w:val": "single", "w:sz": 4, "w:space": 0, "w:color": "auto" } } },
//                     ],
//                 },
//                 { "w:tblW": { _attr: { "w:type": "auto", "w:w": 100 } } },
//                 {
//                     "w:tblpPr": {
//                         _attr: {
//                             "w:horzAnchor": "margin",
//                             "w:vertAnchor": "page",
//                             "w:tblpX": 10,
//                             "w:tblpXSpec": "center",
//                             "w:tblpY": 20,
//                             "w:tblpYSpec": "bottom",
//                             "w:bottomFromText": 30,
//                             "w:topFromText": 40,
//                             "w:leftFromText": 50,
//                             "w:rightFromText": 60,
//                         },
//                     },
//                 },
//             ],
//         },
//         { "w:tblGrid": [{ "w:gridCol": { _attr: { "w:w": 100 } } }] },
//         { "w:tr": [{ "w:tc": [{ "w:p": EMPTY_OBJECT }] }] },
//     ],
// };

describe("Table", () => {
    describe("#constructor", () => {
        it("creates a table with the correct number of rows and columns", () => {
            const table = new Table({
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({
                                children: [new Paragraph("hello")],
                            }),
                            new TableCell({
                                children: [new Paragraph("hello")],
                            }),
                        ],
                    }),
                    new TableRow({
                        children: [
                            new TableCell({
                                children: [new Paragraph("hello")],
                            }),
                            new TableCell({
                                children: [new Paragraph("hello")],
                            }),
                        ],
                    }),
                    new TableRow({
                        children: [
                            new TableCell({
                                children: [new Paragraph("hello")],
                            }),
                            new TableCell({
                                children: [new Paragraph("hello")],
                            }),
                        ],
                    }),
                ],
            });
            const tree = new Formatter().format(table);
            const cell = {
                "w:tc": [
                    {
                        "w:p": [
                            {
                                "w:r": [
                                    {
                                        "w:t": [
                                            {
                                                _attr: {
                                                    "xml:space": "preserve",
                                                },
                                            },
                                            "hello",
                                        ],
                                    },
                                ],
                            },
                        ],
                    },
                ],
            };
            expect(tree).to.deep.equal({
                "w:tbl": [
                    { "w:tblPr": [WIDTHS, BORDERS] },
                    {
                        // No widths given: the grid splits the default page's text width (9026 twips) equally
                        "w:tblGrid": [{ "w:gridCol": { _attr: { "w:w": 4513 } } }, { "w:gridCol": { _attr: { "w:w": 4513 } } }],
                    },
                    { "w:tr": [cell, cell] },
                    { "w:tr": [cell, cell] },
                    { "w:tr": [cell, cell] },
                ],
            });
        });

        it("creates a table with the correct columnSpan and rowSpan", () => {
            const table = new Table({
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({
                                children: [new Paragraph("hello")],
                                columnSpan: 2,
                            }),
                        ],
                    }),
                    new TableRow({
                        children: [
                            new TableCell({
                                children: [new Paragraph("hello")],
                                rowSpan: 2,
                            }),
                            new TableCell({
                                children: [new Paragraph("hello")],
                            }),
                        ],
                    }),
                    new TableRow({
                        children: [
                            new TableCell({
                                children: [new Paragraph("hello")],
                            }),
                        ],
                    }),
                ],
            });
            const tree = new Formatter().format(table);
            const cellP = { "w:p": [{ "w:r": [{ "w:t": [{ _attr: { "xml:space": "preserve" } }, "hello"] }] }] };
            expect(tree).to.deep.equal({
                "w:tbl": [
                    { "w:tblPr": [WIDTHS, BORDERS] },
                    {
                        // No widths given: the grid splits the default page's text width (9026 twips) equally
                        "w:tblGrid": [{ "w:gridCol": { _attr: { "w:w": 4513 } } }, { "w:gridCol": { _attr: { "w:w": 4513 } } }],
                    },
                    {
                        "w:tr": [
                            {
                                "w:tc": [{ "w:tcPr": [{ "w:gridSpan": { _attr: { "w:val": 2 } } }] }, cellP],
                            },
                        ],
                    },
                    {
                        "w:tr": [
                            {
                                "w:tc": [{ "w:tcPr": [{ "w:vMerge": { _attr: { "w:val": "restart" } } }] }, cellP],
                            },
                            { "w:tc": [cellP] },
                        ],
                    },
                    {
                        "w:tr": [
                            {
                                "w:tc": [{ "w:tcPr": [{ "w:vMerge": { _attr: { "w:val": "continue" } } }] }, { "w:p": {} }],
                            },
                            { "w:tc": [cellP] },
                        ],
                    },
                ],
            });
        });

        it("sets the table to fixed width layout", () => {
            const table = new Table({
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({
                                children: [new Paragraph("hello")],
                            }),
                        ],
                    }),
                ],
                layout: TableLayoutType.FIXED,
            });
            const tree = new Formatter().format(table);
            expect(tree).to.have.property("w:tbl").which.is.an("array").with.has.length.at.least(1);
            expect(tree["w:tbl"][0]).to.deep.equal({
                "w:tblPr": [WIDTHS, BORDERS, { "w:tblLayout": { _attr: { "w:type": "fixed" } } }],
            });
        });

        it("should center the table", () => {
            const table = new Table({
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({
                                children: [new Paragraph("hello")],
                            }),
                        ],
                    }),
                ],
                alignment: AlignmentType.CENTER,
            });
            const tree = new Formatter().format(table);
            expect(tree).to.have.property("w:tbl").which.is.an("array").with.has.length.at.least(1);
            expect(tree["w:tbl"][0]).to.deep.equal({
                "w:tblPr": [WIDTHS, { "w:jc": { _attr: { "w:val": "center" } } }, BORDERS],
            });
        });

        it("leaves justified alignment out of the table properties", () => {
            const table = new Table({
                rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("hello")] })] })],
                alignment: AlignmentType.JUSTIFIED,
            });
            const tree = new Formatter().format(table);
            expect(tree["w:tbl"][0]).to.deep.equal({ "w:tblPr": [WIDTHS, BORDERS] });
        });

        it("should leave the borders to the table's style when it has a style and no borders", () => {
            const table = new Table({
                rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("hello")] })] })],
                style: "MyCustomTableStyle",
            });
            const tree = new Formatter().format(table);
            expect(tree["w:tbl"][0]).to.deep.equal({
                "w:tblPr": [{ "w:tblStyle": { _attr: { "w:val": "MyCustomTableStyle" } } }, WIDTHS],
            });
        });

        it("should write only the borders it is given when it has a style, leaving the other sides to the style", () => {
            const table = new Table({
                rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("hello")] })] })],
                style: "MyCustomTableStyle",
                borders: {
                    top: { style: BorderStyle.DOUBLE, size: 8, color: "FF0000" },
                    insideVertical: { style: BorderStyle.NONE },
                },
            });
            const tree = new Formatter().format(table);
            expect(tree["w:tbl"][0]).to.deep.equal({
                "w:tblPr": [
                    { "w:tblStyle": { _attr: { "w:val": "MyCustomTableStyle" } } },
                    WIDTHS,
                    {
                        "w:tblBorders": [
                            { "w:top": { _attr: { "w:val": "double", "w:sz": 8, "w:color": "FF0000" } } },
                            { "w:insideV": { _attr: { "w:val": "none" } } },
                        ],
                    },
                ],
            });
        });

        it("should give a table without a style thin single lines on the sides its borders don't give", () => {
            const table = new Table({
                rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("hello")] })] })],
                borders: { top: { style: BorderStyle.DOUBLE, size: 8, color: "FF0000" } },
            });
            const tree = new Formatter().format(table);
            expect(tree["w:tbl"][0]).to.deep.equal({
                "w:tblPr": [
                    WIDTHS,
                    {
                        "w:tblBorders": [
                            { "w:top": { _attr: { "w:val": "double", "w:sz": 8, "w:color": "FF0000" } } },
                            ...BORDERS["w:tblBorders"].slice(1),
                        ],
                    },
                ],
            });
        });

        it("should set the table to provided 100% width", () => {
            const table = new Table({
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({
                                children: [new Paragraph("hello")],
                            }),
                        ],
                    }),
                ],
                width: {
                    size: 100,
                    type: WidthType.PERCENTAGE,
                },
                layout: TableLayoutType.FIXED,
            });
            const tree = new Formatter().format(table);
            expect(tree).to.have.property("w:tbl").which.is.an("array").with.has.length.at.least(1);
            expect(tree["w:tbl"][0]).to.deep.equal({
                "w:tblPr": [
                    {
                        "w:tblW": {
                            _attr: {
                                "w:type": "pct",
                                "w:w": 5000,
                            },
                        },
                    },
                    BORDERS,
                    { "w:tblLayout": { _attr: { "w:type": "fixed" } } },
                ],
            });
        });

        it("should set the table to provided 1000 DXA", () => {
            const table = new Table({
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({
                                children: [new Paragraph("hello")],
                            }),
                        ],
                    }),
                ],
                width: {
                    size: 1000,
                    type: WidthType.DXA,
                },
                layout: TableLayoutType.FIXED,
            });
            const tree = new Formatter().format(table);
            expect(tree).to.have.property("w:tbl").which.is.an("array").with.has.length.at.least(1);
            expect(tree["w:tbl"][0]).to.deep.equal({
                "w:tblPr": [
                    {
                        "w:tblW": {
                            _attr: {
                                "w:type": "dxa",
                                "w:w": 1000,
                            },
                        },
                    },
                    BORDERS,
                    { "w:tblLayout": { _attr: { "w:type": "fixed" } } },
                ],
            });
        });

        it("should give the table alternative text", () => {
            const table = new Table({
                rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("hello")] })] })],
                altText: { title: "Sales", description: "Sales by quarter" },
            });
            const properties = new Formatter().format(table)["w:tbl"][0]["w:tblPr"];
            expect(properties).to.deep.include({ "w:tblCaption": { _attr: { "w:val": "Sales" } } });
            expect(properties).to.deep.include({ "w:tblDescription": { _attr: { "w:val": "Sales by quarter" } } });
        });

        it("creates a table with properties revision", () => {
            const run = new Table({
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({
                                children: [new Paragraph("hello")],
                            }),
                        ],
                    }),
                ],
                alignment: AlignmentType.CENTER,
                revision: {
                    id: 1,
                    author: "Firstname Lastname",
                    date: "123",
                    alignment: AlignmentType.RIGHT,
                },
            });
            const tree = new Formatter().format(run);
            expect(tree["w:tbl"][0]).to.deep.equal({
                "w:tblPr": [
                    WIDTHS,
                    { "w:jc": { _attr: { "w:val": "center" } } },
                    BORDERS,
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
                                "w:tblPr": [
                                    {
                                        "w:jc": {
                                            _attr: {
                                                "w:val": "right",
                                            },
                                        },
                                    },
                                ],
                            },
                        ],
                    },
                ],
            });
        });

        it("creates a table with grid revision", () => {
            const run = new Table({
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({
                                children: [new Paragraph("hello")],
                            }),
                            new TableCell({
                                children: [new Paragraph("hello")],
                            }),
                            new TableCell({
                                children: [new Paragraph("hello")],
                            }),
                        ],
                    }),
                ],
                alignment: AlignmentType.CENTER,
                columnWidths: [1234, 321, 123],
                columnWidthsRevision: { id: 1, columnWidths: [1234, 123, 321] },
            });
            const tree = new Formatter().format(run);
            const tableGrid = tree["w:tbl"].find((x: any) => x["w:tblGrid"]);
            expect(tableGrid).to.deep.equal({
                "w:tblGrid": [
                    { "w:gridCol": { _attr: { "w:w": 1234 } } },
                    { "w:gridCol": { _attr: { "w:w": 321 } } },
                    { "w:gridCol": { _attr: { "w:w": 123 } } },
                    {
                        "w:tblGridChange": [
                            {
                                _attr: { "w:id": 1 },
                            },
                            {
                                "w:tblGrid": [
                                    { "w:gridCol": { _attr: { "w:w": 1234 } } },
                                    { "w:gridCol": { _attr: { "w:w": 123 } } },
                                    { "w:gridCol": { _attr: { "w:w": 321 } } },
                                ],
                            },
                        ],
                    },
                ],
            });
        });
    });

    describe("#rowSpan", () => {
        describe("with rows that are used again", () => {
            const cell = (text: string, rowSpan?: number): TableCell => new TableCell({ rowSpan, children: [new Paragraph(text)] });
            const mergedRows = (): readonly TableRow[] => [
                new TableRow({ children: [cell("a", 3), cell("b")] }),
                new TableRow({ children: [cell("c")] }),
                new TableRow({ cantSplit: true, children: [cell("d")] }),
            ];
            const cellCounts = (table: Table): readonly number[] => {
                const { "w:tbl": children } = new Formatter().format(table) as any;
                return children
                    .filter((child: any) => child["w:tr"])
                    .map((row: any) => row["w:tr"].filter((child: any) => child["w:tc"]).length);
            };

            it("writes the same table from the same rows each time", () => {
                const expected = new Formatter().format(new Table({ rows: mergedRows() }));
                const rows = mergedRows();
                const tables = [new Table({ rows }), new Table({ rows })];

                expect(tables.map(cellCounts)).to.deep.equal([
                    [2, 2, 2],
                    [2, 2, 2],
                ]);
                expect(tables.map((table) => new Formatter().format(table))).to.deep.equal([expected, expected]);
            });

            it("adds the cells below a merged cell once to a row that is in the table twice", () => {
                const rows = mergedRows();

                expect(cellCounts(new Table({ rows: [...rows, ...rows] }))).to.deep.equal([2, 2, 2, 2, 2, 2]);
            });

            it("writes a row of a class with private fields below a merged cell", () => {
                class CountedRow extends TableRow {
                    #timesWritten = 0;

                    public get timesWritten(): number {
                        return this.#timesWritten;
                    }

                    public prepForXml(context: IContext): IXmlableObject | undefined {
                        // eslint-disable-next-line functional/immutable-data
                        this.#timesWritten++;
                        return super.prepForXml(context);
                    }
                }
                const row = new CountedRow({ children: [cell("c")] });
                const rows = [new TableRow({ children: [cell("a", 2), cell("b")] }), row];

                expect(cellCounts(new Table({ rows }))).to.deep.equal([2, 2]);
                expect(cellCounts(new Table({ rows }))).to.deep.equal([2, 2]);
                expect(row.timesWritten).to.equal(2);
                expect(row.cells).to.have.length(1);
            });

            it("resolves a nested table against its cell in a row below a merged cell", () => {
                const nested = new Table({ rows: [new TableRow({ children: [cell("n")] })] });
                const rows = [
                    new TableRow({ children: [cell("a", 2), cell("b")] }),
                    new TableRow({ children: [new TableCell({ children: [nested, new Paragraph("")] })] }),
                ];
                const gridOf = (columnWidths: readonly number[]): string => {
                    const xml = JSON.stringify(new Formatter().format(new Table({ rows, columnWidths })));
                    return xml.slice(xml.lastIndexOf("w:tblGrid"));
                };

                expect(gridOf([1000, 3000])).to.contain('"w:w":3000');
                expect(gridOf([1000, 5000])).to.contain('"w:w":5000');
            });

            it("adds a cell to the row below for each merged cell in a row", () => {
                const rows = [new TableRow({ children: [cell("a", 2), cell("b"), cell("c", 2)] }), new TableRow({ children: [cell("d")] })];
                const tables = [new Table({ rows }), new Table({ rows })];
                const mergesOf = (table: Table): readonly (string | undefined)[] => {
                    const { "w:tbl": children } = new Formatter().format(table) as any;
                    return children[children.length - 1]["w:tr"].map(
                        (child: any) => JSON.stringify(child).match(/"w:vMerge":\{"_attr":\{"w:val":"(\w+)"/)?.[1],
                    );
                };

                expect(tables.map(mergesOf)).to.deep.equal([
                    ["continue", undefined, "continue"],
                    ["continue", undefined, "continue"],
                ]);
            });

            it("gives the width of a cell below a merged cell", () => {
                const below = cell("c");
                const row = new TableRow({ children: [below] });
                const rows = [new TableRow({ children: [cell("a", 2), cell("b")] }), row];

                expect(new Table({ rows, columnWidths: [1000, 3000] }).getCellWidth(row, below)).to.equal(3000);
                expect(new Table({ rows, columnWidths: [1000] }).getCellWidth(row, below)).to.equal(undefined);
                // A row that isn't in the table only has its own cells
                expect(new Table({ rows: [rows[0]], columnWidths: [1000, 3000] }).getCellWidth(row, below)).to.equal(1000);
            });

            it("gives the width of a cell added further down for a row that is in the table twice", () => {
                const widths: (number | undefined)[] = [];
                class MeasuringRow extends TableRow {
                    public prepForXml(context: IContext): IXmlableObject | undefined {
                        // eslint-disable-next-line functional/immutable-data
                        widths.push(...this.cells.map((written) => table.getCellWidth(this, written)));
                        return super.prepForXml(context);
                    }
                }
                const top = new TableRow({ children: [cell("a", 2), cell("b")] });
                const row = new MeasuringRow({ children: [cell("c")] });
                const table: Table = new Table({ rows: [top, row, top, row], columnWidths: [1000, 3000] });
                new Formatter().format(table);

                expect(widths).to.deep.equal([1000, 3000, 1000, 3000]);
            });

            it.each(["inserts a cell", "replaces its children"])("uses the cells a row has when it %s while being written", (change) => {
                const nested = (): Table => new Table({ rows: [new TableRow({ children: [cell("n")] })] });
                const first = nested();
                const last = nested();
                const added = new TableCell({ children: [first] });
                const original = new TableCell({ children: [last] });
                class AddingRow extends TableRow {
                    public prepForXml(context: IContext): IXmlableObject | undefined {
                        if (change === "inserts a cell") {
                            this.addCellToIndex(added, 0);
                        } else {
                            this.root = [this.root[0], added, ...this.root.slice(1)];
                        }
                        const written = super.prepForXml(context);
                        expect(table.getCellWidth(this, original)).to.equal(4000);
                        expect(table.getCellWidth(this, added)).to.equal(1000);
                        return written;
                    }
                }
                const top = new TableRow({ children: [cell("a", 2), cell("b"), cell("z")] });
                const row = new AddingRow({ children: [original] });
                const table: Table = new Table({ rows: [top, row], columnWidths: [1000, 2000, 4000] });

                new Formatter().format(table);

                expect(last.ColumnWidths).to.deep.equal([4000]);
                expect(first.ColumnWidths).to.deep.equal([1000]);
            });

            it("resolves a nested table against the width a class that extends Table gives its cell", () => {
                class WideTable extends Table {
                    public getCellWidth(): number {
                        return 5000;
                    }
                }
                const nested = new Table({ rows: [new TableRow({ children: [cell("n")] })] });
                const rows = [
                    new TableRow({ children: [cell("a", 2), cell("b")] }),
                    new TableRow({ children: [new TableCell({ children: [nested, new Paragraph("")] })] }),
                ];
                const xml = JSON.stringify(new Formatter().format(new WideTable({ rows, columnWidths: [1000, 3000] })));

                expect(xml.slice(xml.lastIndexOf("w:tblGrid"))).to.contain('"w:w":5000');
            });

            it("resolves a nested table against its cell at each place of its row, when getCellWidth is overridden with a row and a cell", () => {
                class ForwardingTable extends Table {
                    public getCellWidth(tableRow: TableRow, tableCell: TableCell): number | undefined {
                        return super.getCellWidth(tableRow, tableCell);
                    }
                }
                const nested = new Table({ rows: [new TableRow({ children: [cell("n")] })] });
                const row = new TableRow({ children: [new TableCell({ children: [nested, new Paragraph("")] })] });
                const left = new TableRow({ children: [cell("a", 2), cell("b")] });
                const right = new TableRow({ children: [cell("c"), cell("d", 2)] });
                const table = new ForwardingTable({ rows: [left, row, right, row], columnWidths: [1000, 3000] });
                const grids = JSON.stringify(new Formatter().format(table)).match(/"w:tblGrid":\[.*?\]/g);

                expect(grids?.slice(1).map((grid) => grid.match(/\d+/)?.[0])).to.deep.equal(["3000", "1000"]);
            });

            it("gives the cells of a row that is in the table twice the widths of their columns at each place", () => {
                const row = new TableRow({ children: [cell("e")] });
                const left = new TableRow({ children: [cell("a", 2), cell("b")] });
                const right = new TableRow({ children: [cell("c"), cell("d", 2)] });
                const table = new Table({ rows: [left, row, right, row], columnWidths: [1000, 3000] });
                const widths = JSON.stringify(new Formatter().format(table))
                    .split('"w:tr":')
                    .slice(1)
                    .map((written) => [...written.matchAll(/"w:tcW":\{"_attr":\{[^}]*"w:w":(\d+)/g)].map(([, width]) => Number(width)));

                expect(widths).to.deep.equal([
                    [1000, 3000],
                    [1000, 3000],
                    [1000, 3000],
                    [1000, 3000],
                ]);
            });

            it("writes a cell added to a row that is in the table twice, after the table is made", () => {
                const row = new TableRow({ children: [cell("a")] });
                const table = new Table({ rows: [row, row] });
                row.addCellToIndex(cell("b"), 1);

                expect(cellCounts(table)).to.deep.equal([2, 2]);
            });

            it("writes a cell added to a row below a merged cell, after the table is made", () => {
                const row = new TableRow({ children: [cell("c")] });
                const table = new Table({ rows: [new TableRow({ children: [cell("a", 2), cell("b"), cell("d")] }), row] });
                row.addCellToIndex(cell("e"), row.cells.length);

                expect(cellCounts(table)).to.deep.equal([3, 3]);
            });

            it("writes a cell a class that extends TableRow only adds the first time it is written, in each table", () => {
                class AddingOnceRow extends TableRow {
                    private hasAdded = false;
                    public prepForXml(context: IContext): IXmlableObject | undefined {
                        if (!this.hasAdded) {
                            // eslint-disable-next-line functional/immutable-data
                            this.hasAdded = true;
                            this.addCellToIndex(cell("e"), this.cells.length);
                        }
                        return super.prepForXml(context);
                    }
                }
                const row = new AddingOnceRow({ children: [cell("c")] });
                const tables = [1, 2].map(
                    () => new Table({ rows: [new TableRow({ children: [cell("a", 2), cell("b"), cell("d")] }), row] }),
                );

                expect(tables.map(cellCounts)).to.deep.equal([
                    [3, 3],
                    [3, 3],
                ]);
            });

            it("gives a row below a merged cell its cell however the row holds its cells", () => {
                class ReplacingRow extends TableRow {
                    public addCellToIndex(added: TableCell, index: number): void {
                        this.root = [...this.root.slice(0, index + 1), added, ...this.root.slice(index + 1)];
                    }
                }
                const frozenRow = new TableRow({ children: [cell("c")] });
                Object.freeze(frozenRow);
                for (const row of [new ReplacingRow({ children: [cell("c")] }), frozenRow]) {
                    const rows = [new TableRow({ children: [cell("a", 2), cell("b")] }), row];

                    expect(cellCounts(new Table({ rows }))).to.deep.equal([2, 2]);
                    expect(cellCounts(new Table({ rows }))).to.deep.equal([2, 2]);
                    expect(row.cells).to.have.length(1);
                }
            });

            it("writes a row below a merged cell as the components it is written as", () => {
                class RowTwice extends TableRow {
                    public get writtenAs(): readonly TableRow[] {
                        return [this, this];
                    }
                }
                const rows = [new TableRow({ children: [cell("a", 2), cell("b")] }), new RowTwice({ children: [cell("c")] })];

                expect(cellCounts(new Table({ rows }))).to.deep.equal([2, 2, 2]);
            });

            it("writes a row the same each time when its class adds another cell in place of the one the table gives it", () => {
                class ShadingRow extends TableRow {
                    public addCellToIndex(added: TableCell, index: number): void {
                        super.addCellToIndex(new TableCell({ ...added.options, shading: { fill: "FFFF00" } }), index);
                    }
                }
                const row = new ShadingRow({ children: [cell("c")] });
                const table = new Table({ rows: [new TableRow({ children: [cell("a", 2), cell("b")] }), row] });

                expect(cellCounts(table)).to.deep.equal([2, 2]);
                expect(cellCounts(table)).to.deep.equal([2, 2]);
                expect(JSON.stringify(new Formatter().format(table))).to.include("FFFF00");
                expect(row.cells).to.have.lengthOf(1);
            });

            it("takes its cells out of a row that fails as they are added to it", () => {
                class FailingToAddRow extends TableRow {
                    public addCellToIndex(added: TableCell, index: number): void {
                        super.addCellToIndex(added, index);
                        throw new Error("Can't add a cell");
                    }
                }
                const row = new FailingToAddRow({ children: [cell("c")] });

                expect(() => new Table({ rows: [new TableRow({ children: [cell("a", 2), cell("b")] }), row] })).to.throw(
                    "Can't add a cell",
                );
                expect(row.cells).to.have.lengthOf(1);
            });

            it("leaves a row as it was when writing it fails", () => {
                class FailingRow extends TableRow {
                    public prepForXml(): IXmlableObject | undefined {
                        throw new Error("Can't be written");
                    }
                }
                const row = new FailingRow({ children: [cell("c")] });
                const table = new Table({ rows: [new TableRow({ children: [cell("a", 2), cell("b")] }), row] });

                new Table({ rows: [row], columnWidths: [3000] });
                const before = new Formatter().format(row.cells[0]);
                expect(JSON.stringify(before)).to.contain('"w:tcW"');
                expect(() => new Formatter().format(table)).to.throw("Can't be written");
                expect(row.cells).to.have.length(1);
                expect(new Formatter().format(row.cells[0])).to.deep.equal(before);
            });

            it("leaves the rows it is given as they were", () => {
                const rows = mergedRows();
                const cells = rows.map((row) => row.cells);
                new Table({ rows });

                expect(rows.map((row) => row.cells)).to.deep.equal(cells);
            });
        });

        // The first cell of each row of a table, as formatted
        const firstCellsOf = (table: Table): readonly any[] => {
            const tree = new Formatter().format(table);
            return tree["w:tbl"]
                .filter((child: any) => child["w:tr"])
                .map((row: any) => row["w:tr"].find((child: any) => child["w:tc"])["w:tc"]);
        };
        const mergedDownThreeRows = (cell: TableCell): Table =>
            new Table({
                rows: [
                    new TableRow({ children: [cell, new TableCell({ children: [new Paragraph("1")] })] }),
                    new TableRow({ children: [new TableCell({ children: [new Paragraph("2")] })] }),
                    new TableRow({ children: [new TableCell({ children: [new Paragraph("3")] })] }),
                ],
            });

        it("formats the cells it adds below a merged cell as the merged cell, all the way down", () => {
            const cells = firstCellsOf(
                mergedDownThreeRows(
                    new TableCell({
                        rowSpan: 3,
                        width: { size: 3000, type: WidthType.DXA },
                        borders: { left: { style: BorderStyle.DOUBLE, size: 6, color: "FF0000" } },
                        shading: { type: ShadingType.CLEAR, fill: "DDEEFF", color: "auto" },
                        margins: { top: 400, bottom: 400 },
                        textDirection: TextDirection.BOTTOM_TO_TOP_LEFT_TO_RIGHT,
                        verticalAlign: VerticalAlignTable.CENTER,
                        children: [new Paragraph("Merged")],
                    }),
                ),
            );
            // The same properties, but the merge's start
            const properties = cells[0][0]["w:tcPr"].filter((property: any) => !property["w:vMerge"]);

            for (const cell of cells.slice(1)) {
                expect(cell[0]["w:tcPr"]).to.deep.equal([
                    properties[0],
                    { "w:vMerge": { _attr: { "w:val": "continue" } } },
                    ...properties.slice(1),
                ]);
            }
            expect(properties.map((property: any) => Object.keys(property)[0])).to.deep.equal([
                "w:tcW",
                "w:tcBorders",
                "w:shd",
                "w:tcMar",
                "w:textDirection",
                "w:vAlign",
            ]);
        });

        it("aligns the paragraphs of the cells it adds below a merged cell as the merged cell's last paragraph (#1219)", () => {
            const cells = firstCellsOf(
                mergedDownThreeRows(
                    new TableCell({
                        rowSpan: 3,
                        children: [new Paragraph("Title"), new Paragraph({ text: "Merged", alignment: AlignmentType.CENTER })],
                    }),
                ),
            );

            expect(cells[1].slice(1)).to.deep.equal([{ "w:p": [{ "w:pPr": [{ "w:jc": { _attr: { "w:val": "center" } } }] }] }]);
            expect(cells[2].slice(1)).to.deep.equal(cells[1].slice(1));
        });

        it("keeps the side of the page a right-to-left merged cell is aligned to", () => {
            const cells = firstCellsOf(
                mergedDownThreeRows(
                    new TableCell({
                        rowSpan: 2,
                        children: [new Paragraph({ text: "Merged", bidirectional: true, alignment: AlignmentType.LEFT })],
                    }),
                ),
            );

            // A right-to-left paragraph aligned to the left of the page is written as aligned to its end
            expect(cells[1].slice(1)).to.deep.equal([
                { "w:p": [{ "w:pPr": [{ "w:bidi": {} }, { "w:jc": { _attr: { "w:val": "right" } } }] }] },
            ]);
        });

        it("leaves the paragraphs of the cells it adds unaligned when the merged cell's last paragraph is, or it ends with a table", () => {
            const nested = new Table({ rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("Nested")] })] })] });
            for (const children of [
                [new Paragraph("Merged")],
                [new Paragraph({ text: "Merged", alignment: AlignmentType.CENTER }), nested],
            ]) {
                const cells = firstCellsOf(mergedDownThreeRows(new TableCell({ rowSpan: 2, children })));

                expect(cells[1]).to.deep.equal([{ "w:tcPr": [{ "w:vMerge": { _attr: { "w:val": "continue" } } }] }, { "w:p": {} }]);
            }
        });
    });

    describe("rows with no cells", () => {
        // The rows of a table, as formatted
        const rowsOf = (table: Table): readonly any[] => new Formatter().format(table)["w:tbl"].filter((child: any) => child["w:tr"]);
        const row = (text: string): TableRow => new TableRow({ children: [new TableCell({ children: [new Paragraph(text)] })] });

        it("leaves out a row with no cells, as Word can't open a document with one (#2724)", () => {
            const rows = rowsOf(new Table({ rows: [row("1"), new TableRow({ children: [] }), row("2")] }));

            expect(rows).to.deep.equal(rowsOf(new Table({ rows: [row("1"), row("2")] })));
        });

        it("leaves a table whose rows have no cells with no rows, which Word opens and shows nothing for", () => {
            expect(rowsOf(new Table({ rows: [new TableRow({ children: [] }), new TableRow({ children: [] })] }))).to.deep.equal([]);
        });

        it("writes a row with no cells of its own that a cell merged down from the row above fills", () => {
            const rows = rowsOf(
                new Table({
                    rows: [
                        new TableRow({ children: [new TableCell({ rowSpan: 2, children: [new Paragraph("Merged")] })] }),
                        new TableRow({ children: [] }),
                    ],
                }),
            );

            expect(rows).toHaveLength(2);
            expect(rows[1]).to.deep.equal({
                "w:tr": [{ "w:tc": [{ "w:tcPr": [{ "w:vMerge": { _attr: { "w:val": "continue" } } }] }, { "w:p": {} }] }],
            });
        });
    });

    describe("#keepNext", () => {
        it("keeps the cells inserted below a cell merged down rows with the next row, in rows kept with the next", () => {
            // A group of three rows with its name merged down the first column, kept on one page
            const table = new Table({
                rows: [
                    new TableRow({
                        keepNext: true,
                        children: [
                            new TableCell({ rowSpan: 3, children: [new Paragraph("Group")] }),
                            new TableCell({ children: [new Paragraph("1")] }),
                        ],
                    }),
                    new TableRow({ keepNext: true, children: [new TableCell({ children: [new Paragraph("2")] })] }),
                    new TableRow({ children: [new TableCell({ children: [new Paragraph("3")] })] }),
                ],
            });
            const tree = new Formatter().format(table);
            const firstCells = tree["w:tbl"].slice(2).map((row: any) => row["w:tr"].find((child: any) => child["w:tc"])["w:tc"]);
            const paragraphsOf = (cell: readonly any[]): readonly any[] => cell.filter((child) => child["w:p"]);

            expect(paragraphsOf(firstCells[0])[0]["w:p"][0]).to.deep.equal({ "w:pPr": [{ "w:keepNext": {} }] });
            // The continuation cell docx inserts in the second row
            expect(firstCells[1][0]["w:tcPr"]).to.deep.include({ "w:vMerge": { _attr: { "w:val": "continue" } } });
            expect(paragraphsOf(firstCells[1])).to.deep.equal([{ "w:p": [{ "w:pPr": [{ "w:keepNext": {} }] }] }]);
            // The last row of the group may break from the next
            expect(paragraphsOf(firstCells[2])).to.deep.equal([{ "w:p": {} }]);
        });
    });

    describe("#columnWidths", () => {
        const col = (width: number): any => ({ "w:gridCol": { _attr: { "w:w": width } } });
        const gridOf = (tableTree: any): any => tableTree["w:tbl"].find((x: any) => x["w:tblGrid"])["w:tblGrid"];
        const tablesIn = (tree: any, key: string): readonly any[] => tree[key].filter((x: any) => x["w:tbl"]);

        // The table from #1457: 100% wide with 90% / 10% cells
        const percentTable = (options: Partial<ConstructorParameters<typeof Table>[0]> = {}): Table =>
            new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({ width: { size: 90, type: WidthType.PERCENTAGE }, children: [new Paragraph("Hello")] }),
                            new TableCell({ width: { size: 10, type: WidthType.PERCENTAGE }, children: [] }),
                        ],
                    }),
                    new TableRow({
                        children: [
                            new TableCell({ width: { size: 90, type: WidthType.PERCENTAGE }, children: [] }),
                            new TableCell({ width: { size: 10, type: WidthType.PERCENTAGE }, children: [new Paragraph("World")] }),
                        ],
                    }),
                ],
                ...options,
            });

        const twoColumnTable = (options: Partial<ConstructorParameters<typeof Table>[0]> = {}): Table =>
            new Table({
                rows: [
                    new TableRow({
                        children: [new TableCell({ children: [new Paragraph("a")] }), new TableCell({ children: [new Paragraph("b")] })],
                    }),
                ],
                ...options,
            });

        it("derives a twip grid from percentage widths instead of a placeholder grid (#1457)", () => {
            // A4 with 1 inch margins: 9026 twips of text width
            expect(gridOf(new Formatter().format(percentTable()))).to.deep.equal([col(8123), col(903)]);
        });

        it("derives the grid from dxa cell widths", () => {
            const table = new Table({
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({ width: { size: 3505, type: WidthType.DXA }, children: [new Paragraph("Hello")] }),
                            new TableCell({ width: { size: 5505, type: WidthType.DXA }, children: [] }),
                        ],
                    }),
                ],
            });

            expect(gridOf(new Formatter().format(table))).to.deep.equal([col(3505), col(5505)]);
        });

        it("keeps explicit columnWidths untouched even when the cells have percentage widths", () => {
            const table = percentTable({ columnWidths: [1000, 2000] });

            expect(gridOf(new Formatter().format(table))).to.deep.equal([col(1000), col(2000)]);
        });

        /** Each cell's w:tcW attributes, row by row */
        const cellWidthsOf = (tableTree: any): any =>
            tableTree["w:tbl"]
                .filter((x: any) => x["w:tr"])
                .map((row: any) =>
                    row["w:tr"]
                        .filter((x: any) => x["w:tc"])
                        .map(
                            (cell: any) =>
                                cell["w:tc"].find((x: any) => x["w:tcPr"])?.["w:tcPr"].find((x: any) => x["w:tcW"])?.["w:tcW"]._attr,
                        ),
                );
        const dxa = (width: number): any => ({ "w:type": "dxa", "w:w": width });

        it("writes shared rows with each table's own widths in either order (#4123)", () => {
            const formatter = new Formatter();
            const columnWidths = [1000, 3000];
            const expectedPlain = formatter.format(twoColumnTable());
            const expectedSized = formatter.format(twoColumnTable({ columnWidths }));
            for (const widths of [
                [undefined, columnWidths],
                [columnWidths, undefined],
            ]) {
                for (const reverse of [false, true]) {
                    const rows = [new TableRow({ children: ["a", "b"].map((text) => new TableCell({ children: [new Paragraph(text)] })) })];
                    const tables = widths.map((columns) => ({
                        table: new Table({ rows, columnWidths: columns }),
                        expected: columns ? expectedSized : expectedPlain,
                    }));
                    const order = reverse ? [tables[1], tables[0]] : tables;
                    for (const { table, expected } of [...order, ...order]) {
                        expect(formatter.format(table)).to.deep.equal(expected);
                    }
                }
            }
        });

        it("writes a cell from an older copy without swapColumnWidth", () => {
            const olderCell = Object.defineProperty(new TableCell({ children: [] }), "swapColumnWidth", { value: undefined });
            const rows = [new TableRow({ children: [olderCell] })];
            expect(cellWidthsOf(new Formatter().format(new Table({ rows })))).to.deep.equal([[undefined]]);
            expect(cellWidthsOf(new Formatter().format(new Table({ rows, columnWidths: [1000] })))).to.deep.equal([[dxa(1000)]]);
        });

        it("clears column widths below a rowSpan and on repeated rows, keeping the cell's own width", () => {
            const row = new TableRow({
                children: [new TableCell({ children: [] }), new TableCell({ children: [], width: { size: 700, type: WidthType.DXA } })],
            });
            const top = new TableRow({ children: [new TableCell({ children: [], rowSpan: 2 })] });
            const formatter = new Formatter();
            const sized = new Table({ rows: [row], columnWidths: [1000, 3000] });
            formatter.format(sized);
            expect(cellWidthsOf(formatter.format(new Table({ rows: [top, row] })))[1]).to.deep.equal([undefined, undefined, dxa(700)]);
            formatter.format(sized);
            expect(cellWidthsOf(formatter.format(new Table({ rows: [row, row] })))).to.deep.equal([
                [undefined, dxa(700)],
                [undefined, dxa(700)],
            ]);
        });

        it("keeps the width it gives a repeated cell or row even when another table shares it", () => {
            const cell = new TableCell({ children: [] });
            const twice = new TableRow({ children: [cell, cell] });
            const row = new TableRow({ children: [new TableCell({ children: [] })] });
            const top = new TableRow({ children: [new TableCell({ children: [], rowSpan: 2 })] });
            const table = new Table({ rows: [twice, row, top, row], columnWidths: [1000] });
            const formatter = new Formatter();
            const alone = formatter.format(table);
            expect(cellWidthsOf(alone)).to.deep.equal([[dxa(1000), dxa(1000)], [dxa(1000)], [dxa(1000)], [dxa(1000), dxa(1000)]]);
            formatter.format(new Table({ rows: [twice, row], columnWidths: [2000, 3000] }));
            expect(formatter.format(table)).to.deep.equal(alone);
        });

        it("removes widths from another table when a column is zero or missing", () => {
            const rows = [new TableRow({ children: [new TableCell({ children: [] }), new TableCell({ children: [], columnSpan: 2 })] })];
            const formatter = new Formatter();
            const short = new Table({ rows, columnWidths: [0, 2000] });
            const expected = formatter.format(short);
            formatter.format(new Table({ rows, columnWidths: [1000, 2000, 3000] }));
            expect(formatter.format(short)).to.deep.equal(expected);
        });

        it("writes a row shared with a nested table with the widths of each table", () => {
            const row = new TableRow({ children: [new TableCell({ children: [] })] });
            const inner = new Table({ rows: [row] });
            const outer = new Table({
                rows: [new TableRow({ children: [new TableCell({ children: [inner] })] }), row],
                columnWidths: [3000],
            });
            const tree = new Formatter().format(outer);
            expect(cellWidthsOf(tree)).to.deep.equal([[dxa(3000)], [dxa(3000)]]);
            expect(JSON.stringify(tree).match(/"w:tcW"/g)).to.have.length(2);
        });

        it.each([
            { columnWidths: undefined, expected: [undefined, undefined] },
            { columnWidths: [500], expected: [dxa(500), undefined] },
        ])("restores columnWidths $columnWidths after a nested table writes a shared row twice", ({ columnWidths, expected }) => {
            const row = new TableRow({ children: [new TableCell({ children: [] }), new TableCell({ children: [] })] });
            const inner = new Table({ rows: [row, row], columnWidths: [1000, 2000] });
            const rows = [new TableRow({ children: [new TableCell({ children: [inner] })] }), row];
            const outer = new Table({ rows, columnWidths });
            expect(cellWidthsOf(new Formatter().format(outer))[1]).to.deep.equal(expected);
        });

        it("gives each cell without a width the width of its columns, so Word keeps them rather than fitting the text", () => {
            const table = twoColumnTable({ columnWidths: [3000, 6000] });

            expect(cellWidthsOf(new Formatter().format(table))).to.deep.equal([[dxa(3000), dxa(6000)]]);
        });

        it("gives a cell spanning columns their total width, and the cells inserted for rowSpan theirs", () => {
            const table = new Table({
                columnWidths: [1000, 2000, 3000],
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({ columnSpan: 2, children: [new Paragraph("a")] }),
                            new TableCell({ rowSpan: 2, children: [new Paragraph("b")] }),
                        ],
                    }),
                    new TableRow({
                        children: [new TableCell({ children: [new Paragraph("c")] }), new TableCell({ children: [new Paragraph("d")] })],
                    }),
                ],
            });

            expect(cellWidthsOf(new Formatter().format(table))).to.deep.equal([
                [dxa(3000), dxa(3000)],
                [dxa(1000), dxa(2000), dxa(3000)],
            ]);
        });

        it("keeps a cell's own width over its columns' widths", () => {
            const table = percentTable({ columnWidths: [1000, 2000] });

            expect(cellWidthsOf(new Formatter().format(table))[0]).to.deep.equal([
                { "w:type": "pct", "w:w": 4500 },
                { "w:type": "pct", "w:w": 500 },
            ]);
        });

        it("gives no width to a cell past the columns given, or over columns of no width", () => {
            expect(cellWidthsOf(new Formatter().format(twoColumnTable({ columnWidths: [3000] })))).to.deep.equal([[dxa(3000), undefined]]);
            expect(cellWidthsOf(new Formatter().format(twoColumnTable({ columnWidths: [0, 3000] })))).to.deep.equal([
                [undefined, dxa(3000)],
            ]);
        });

        it("scales the cells' widths up to the table's width when it is wider than the columns, as Word and LibreOffice do", () => {
            // Columns given as proportions of a table the page's width
            const proportions = twoColumnTable({ width: { size: 100, type: WidthType.PERCENTAGE }, columnWidths: [20, 80] });
            expect(cellWidthsOf(new Formatter().format(proportions))).to.deep.equal([[dxa(1805), dxa(7221)]]);
            const wider = twoColumnTable({ width: { size: 9026, type: WidthType.DXA }, columnWidths: [2000, 3000] });
            expect(cellWidthsOf(new Formatter().format(wider))).to.deep.equal([[dxa(3610), dxa(5416)]]);
            // A table narrower than its columns, or without a width, keeps them
            const narrower = twoColumnTable({ width: { size: 3000, type: WidthType.DXA }, columnWidths: [2000, 3000] });
            expect(cellWidthsOf(new Formatter().format(narrower))).to.deep.equal([[dxa(2000), dxa(3000)]]);
            // The grid is written as given
            expect(gridOf(new Formatter().format(proportions))).to.deep.equal([col(20), col(80)]);
        });

        it("gives cells no width when the grid is derived rather than given", () => {
            expect(cellWidthsOf(new Formatter().format(twoColumnTable()))).to.deep.equal([[undefined, undefined]]);
        });

        it("exposes the grid widths through ColumnWidths", () => {
            expect(percentTable().ColumnWidths).to.deep.equal([8123, 903]);
            expect(percentTable({ columnWidths: [1000, 2000] }).ColumnWidths).to.deep.equal([1000, 2000]);
        });

        it("accounts for the continuation cells inserted for rowSpan", () => {
            const table = new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({ rowSpan: 2, width: { size: 30, type: WidthType.PERCENTAGE }, children: [new Paragraph("a")] }),
                            new TableCell({ width: { size: 70, type: WidthType.PERCENTAGE }, children: [new Paragraph("b")] }),
                        ],
                    }),
                    new TableRow({
                        children: [new TableCell({ width: { size: 70, type: WidthType.PERCENTAGE }, children: [new Paragraph("c")] })],
                    }),
                ],
            });

            expect(gridOf(new Formatter().format(table))).to.deep.equal([col(2708), col(6318)]);
        });

        it("keeps the grid revision when the grid is derived", () => {
            const table = twoColumnTable({ columnWidthsRevision: { id: 1, columnWidths: [1, 2] } });

            expect(gridOf(new Formatter().format(table))).to.deep.equal([
                col(4513),
                col(4513),
                { "w:tblGridChange": [{ _attr: { "w:id": 1 } }, { "w:tblGrid": [col(1), col(2)] }] },
            ]);
        });

        it("creates an empty grid for a table without rows", () => {
            expect(gridOf(new Formatter().format(new Table({ rows: [] })))).to.deep.equal({});
        });

        it("produces the same output when formatted more than once", () => {
            const table = percentTable();
            const first = new Formatter().format(table);
            const second = new Formatter().format(table);

            expect(second).to.deep.equal(first);
            expect(second["w:tbl"].filter((x: any) => x["w:tblGrid"])).to.have.length(1);
        });

        it("resolves percentages against the page size and margins of the section the table is in", () => {
            const doc = new File({
                sections: [
                    {
                        properties: { page: { size: { width: 12240, height: 15840 }, margin: { left: 1440, right: 1440 } } },
                        children: [percentTable()],
                    },
                ],
            });

            const tree = new Formatter().format(doc.Document.View.Body);

            // Letter with 1 inch margins: 9360 twips of text width
            expect(gridOf(tablesIn(tree, "w:body")[0])).to.deep.equal([col(8424), col(936)]);
        });

        it("resolves each table against its own section in a multi-section document", () => {
            const doc = new File({
                sections: [
                    { properties: { page: { size: { width: 12240, height: 15840 } } }, children: [percentTable()] },
                    {
                        properties: { page: { size: { width: 12240, height: 15840, orientation: PageOrientation.LANDSCAPE } } },
                        children: [percentTable()],
                    },
                ],
            });

            const tables = tablesIn(new Formatter().format(doc.Document.View.Body), "w:body");

            expect(gridOf(tables[0])).to.deep.equal([col(8424), col(936)]);
            // Landscape: 15840 - 2880 = 12960 twips of text width
            expect(gridOf(tables[1])).to.deep.equal([col(11664), col(1296)]);
        });

        it("resolves a table in a header against the first section", () => {
            const doc = new File({
                sections: [
                    {
                        headers: { default: new Header({ children: [percentTable()] }) },
                        properties: { page: { size: { width: 12240, height: 15840 } } },
                        children: [],
                    },
                ],
            });
            const header = doc.Headers[0];

            const tree = new Formatter().format(header.View, { file: doc, viewWrapper: header, stack: [] });

            expect(gridOf(tablesIn(tree, "w:hdr")[0])).to.deep.equal([col(8424), col(936)]);
        });

        it("falls back to the default page when the document has no sections", () => {
            const doc = new File({ sections: [] });

            const tree = new Formatter().format(percentTable(), { file: doc, viewWrapper: doc.Document, stack: [] });

            expect(gridOf(tree)).to.deep.equal([col(8123), col(903)]);
        });

        it("falls back to the default page when formatted without a document", () => {
            const tree = new Formatter().format(percentTable(), { file: {} as any, viewWrapper: {} as any, stack: [] });

            expect(gridOf(tree)).to.deep.equal([col(8123), col(903)]);
        });

        it("falls back to the default page when the cell on the stack is not in a row", () => {
            const cell = new TableCell({ children: [] });

            const tree = new Formatter().format(percentTable(), { stack: [new Paragraph(""), new Paragraph(""), cell] } as any);

            expect(gridOf(tree)).to.deep.equal([col(8123), col(903)]);
        });

        it("falls back to the default page when the row on the stack is not in a table", () => {
            const cell = new TableCell({ children: [] });
            const row = new TableRow({ children: [cell] });

            const tree = new Formatter().format(percentTable(), { stack: [new Paragraph(""), row, cell] } as any);

            expect(gridOf(tree)).to.deep.equal([col(8123), col(903)]);
        });

        it("resolves a nested table against the cell it sits in", () => {
            const inner = twoColumnTable({ width: { size: 100, type: WidthType.PERCENTAGE } });
            const outer = new Table({
                columnWidths: [3000, 6000],
                rows: [
                    new TableRow({
                        children: [new TableCell({ children: [new Paragraph("a")] }), new TableCell({ children: [inner] })],
                    }),
                ],
            });

            new Formatter().format(outer);

            expect(inner.ColumnWidths).to.deep.equal([3000, 3000]);
        });

        it("resolves a nested table against a cell whose columnWidths are scaled up to the parent's width", () => {
            const inner = twoColumnTable();
            const outer = new Table({
                width: { size: 6000, type: WidthType.DXA },
                columnWidths: [1, 2],
                rows: [
                    new TableRow({
                        children: [new TableCell({ children: [new Paragraph("a")] }), new TableCell({ children: [inner] })],
                    }),
                ],
            });

            const tree = new Formatter().format(outer);
            const cellB = tree["w:tbl"].find((x: any) => x["w:tr"])["w:tr"][1];

            expect(gridOf(tree)).to.deep.equal([col(1), col(2)]);
            expect(cellWidthsOf(tree)).to.deep.equal([[dxa(2000), dxa(4000)]]);
            expect(gridOf(tablesIn(cellB, "w:tc")[0])).to.deep.equal([col(2000), col(2000)]);
            expect(inner.ColumnWidths).to.deep.equal([2000, 2000]);
        });

        it("resolves a nested table against a percentage-width parent's scaled cell during serialization", () => {
            const inner = twoColumnTable();
            const outer = new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                columnWidths: [1, 2],
                rows: [
                    new TableRow({
                        children: [new TableCell({ children: [new Paragraph("a")] }), new TableCell({ children: [inner] })],
                    }),
                ],
            });
            const doc = new File({
                sections: [{ properties: { page: { size: { width: 12240, height: 15840 } } }, children: [outer] }],
            });

            const outerTree = tablesIn(new Formatter().format(doc.Document.View.Body), "w:body")[0];
            const cellB = outerTree["w:tbl"].find((x: any) => x["w:tr"])["w:tr"][1];

            // Letter with 1 inch margins: 9360 twips of text width -> columns scale to 3120 and 6240
            expect(cellWidthsOf(outerTree)).to.deep.equal([[dxa(3120), dxa(6240)]]);
            expect(gridOf(tablesIn(cellB, "w:tc")[0])).to.deep.equal([col(3120), col(3120)]);
            expect(inner.ColumnWidths).to.deep.equal([3120, 3120]);
        });

        it("resolves a nested table in a cell spanning two scaled columns", () => {
            const inner = twoColumnTable();
            const outer = new Table({
                width: { size: 6000, type: WidthType.DXA },
                columnWidths: [1, 2, 3],
                rows: [
                    new TableRow({
                        children: [new TableCell({ children: [new Paragraph("a")] }), new TableCell({ columnSpan: 2, children: [inner] })],
                    }),
                ],
            });

            const tree = new Formatter().format(outer);
            const spannedCell = tree["w:tbl"].find((x: any) => x["w:tr"])["w:tr"][1];

            expect(cellWidthsOf(tree)).to.deep.equal([[dxa(1000), dxa(5000)]]);
            expect(gridOf(tablesIn(spannedCell, "w:tc")[0])).to.deep.equal([col(2500), col(2500)]);
            expect(inner.ColumnWidths).to.deep.equal([2500, 2500]);
        });

        it("resolves a table nested two levels deep with proportions on both outer tables", () => {
            const inner = twoColumnTable();
            const middle = new Table({
                width: { size: 100, type: WidthType.PERCENTAGE },
                columnWidths: [1, 3],
                rows: [
                    new TableRow({
                        children: [new TableCell({ children: [new Paragraph("b")] }), new TableCell({ children: [inner] })],
                    }),
                ],
            });
            const outer = new Table({
                width: { size: 9000, type: WidthType.DXA },
                columnWidths: [1, 2],
                rows: [
                    new TableRow({
                        children: [new TableCell({ children: [new Paragraph("a")] }), new TableCell({ children: [middle] })],
                    }),
                ],
            });

            const outerTree = new Formatter().format(outer);
            const middleTree = tablesIn(outerTree["w:tbl"].find((x: any) => x["w:tr"])["w:tr"][1], "w:tc")[0];
            const innerTree = tablesIn(middleTree["w:tbl"].find((x: any) => x["w:tr"])["w:tr"][1], "w:tc")[0];

            expect(cellWidthsOf(outerTree)).to.deep.equal([[dxa(3000), dxa(6000)]]);
            expect(cellWidthsOf(middleTree)).to.deep.equal([[dxa(1500), dxa(4500)]]);
            expect(gridOf(innerTree)).to.deep.equal([col(2250), col(2250)]);
            expect(inner.ColumnWidths).to.deep.equal([2250, 2250]);
        });

        it("leaves a nested table unchanged when the parent's columnWidths already fill its width", () => {
            const inner = twoColumnTable();
            const outer = new Table({
                width: { size: 6000, type: WidthType.DXA },
                columnWidths: [2000, 4000],
                rows: [
                    new TableRow({
                        children: [new TableCell({ children: [new Paragraph("a")] }), new TableCell({ children: [inner] })],
                    }),
                ],
            });

            const tree = new Formatter().format(outer);
            const cellB = tree["w:tbl"].find((x: any) => x["w:tr"])["w:tr"][1];

            expect(gridOf(tree)).to.deep.equal([col(2000), col(4000)]);
            expect(cellWidthsOf(tree)).to.deep.equal([[dxa(2000), dxa(4000)]]);
            expect(gridOf(tablesIn(cellB, "w:tc")[0])).to.deep.equal([col(2000), col(2000)]);
            expect(inner.ColumnWidths).to.deep.equal([2000, 2000]);
        });

        it("does not scale a nested table when the parent cell has its own width", () => {
            const inner = twoColumnTable();
            const outer = new Table({
                width: { size: 6000, type: WidthType.DXA },
                columnWidths: [1000, 2000],
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({ children: [new Paragraph("a")] }),
                            new TableCell({ width: { size: 2000, type: WidthType.DXA }, children: [inner] }),
                        ],
                    }),
                ],
            });

            const tree = new Formatter().format(outer);
            const cellB = tree["w:tbl"].find((x: any) => x["w:tr"])["w:tr"][1];

            expect(cellWidthsOf(tree)).to.deep.equal([[dxa(2000), dxa(2000)]]);
            expect(gridOf(tablesIn(cellB, "w:tc")[0])).to.deep.equal([col(1000), col(1000)]);
            expect(inner.ColumnWidths).to.deep.equal([1000, 1000]);
        });

        it("does not scale a nested table when the parent cell spans past the grid", () => {
            const inner = twoColumnTable();
            const outer = new Table({
                width: { size: 6000, type: WidthType.DXA },
                columnWidths: [1000, 2000],
                rows: [
                    new TableRow({
                        children: [new TableCell({ children: [new Paragraph("a")] }), new TableCell({ columnSpan: 2, children: [inner] })],
                    }),
                ],
            });

            const tree = new Formatter().format(outer);
            const spannedCell = tree["w:tbl"].find((x: any) => x["w:tr"])["w:tr"][1];

            expect(cellWidthsOf(tree)).to.deep.equal([[dxa(2000), undefined]]);
            expect(gridOf(tablesIn(spannedCell, "w:tc")[0])).to.deep.equal([col(1000), col(1000)]);
            expect(inner.ColumnWidths).to.deep.equal([1000, 1000]);
        });

        it("resolves a nested table against columns that aren't whole twips as they are given", () => {
            const inner = twoColumnTable();
            const outer = new Table({
                width: { size: 3000, type: WidthType.DXA },
                columnWidths: [1000.75, 1999.25],
                rows: [
                    new TableRow({
                        children: [new TableCell({ children: [inner] }), new TableCell({ children: [new Paragraph("a")] })],
                    }),
                ],
            });

            const tree = new Formatter().format(outer);
            const cellA = tree["w:tbl"].find((x: any) => x["w:tr"])["w:tr"][0];

            expect(gridOf(tablesIn(cellA, "w:tc")[0])).to.deep.equal([col(500), col(500)]);
            expect(inner.ColumnWidths).to.deep.equal([500, 500]);
        });

        it("resolves a nested table against all the columns its cell spans", () => {
            const inner = twoColumnTable({ width: { size: 50, type: WidthType.PERCENTAGE } });
            const outer = new Table({
                columnWidths: [3000, 6000],
                rows: [new TableRow({ children: [new TableCell({ columnSpan: 2, children: [inner] })] })],
            });

            new Formatter().format(outer);

            expect(inner.ColumnWidths).to.deep.equal([2250, 2250]);
        });

        it("adds up columnWidths given as strings as the numbers they are, as JavaScript callers can pass them", () => {
            const inner = twoColumnTable({ width: { size: 50, type: WidthType.PERCENTAGE } });
            const outer = new Table({
                columnWidths: ["3000", "6000"] as never,
                rows: [new TableRow({ children: [new TableCell({ columnSpan: 2, children: [inner] })] })],
            });

            const tree = new Formatter().format(outer);

            expect(gridOf(tree)).to.deep.equal([col(3000), col(6000)]);
            expect(cellWidthsOf(tree)).to.deep.equal([[dxa(9000)]]);
            expect(inner.ColumnWidths).to.deep.equal([2250, 2250]);
        });

        it("resolves a nested table against a derived outer grid", () => {
            const inner = twoColumnTable({ width: { size: 100, type: WidthType.PERCENTAGE } });
            const outer = new Table({
                rows: [
                    new TableRow({
                        children: [new TableCell({ children: [new Paragraph("a")] }), new TableCell({ children: [inner] })],
                    }),
                ],
            });

            new Formatter().format(outer);

            expect(outer.ColumnWidths).to.deep.equal([4513, 4513]);
            expect(inner.ColumnWidths).to.deep.equal([2257, 2257]);
        });

        it("falls back to the page when the outer grid has no column for the cell", () => {
            const inner = twoColumnTable({ width: { size: 100, type: WidthType.PERCENTAGE } });
            const outer = new Table({
                columnWidths: [3000],
                rows: [
                    new TableRow({
                        children: [new TableCell({ children: [new Paragraph("a")] }), new TableCell({ children: [inner] })],
                    }),
                ],
            });

            new Formatter().format(outer);

            expect(inner.ColumnWidths).to.deep.equal([4513, 4513]);
        });

        it("falls back to the section the outer table is in when the outer grid has no column for the cell", () => {
            const inner = twoColumnTable({ width: { size: 100, type: WidthType.PERCENTAGE } });
            const outer = new Table({
                columnWidths: [3000],
                rows: [
                    new TableRow({
                        children: [new TableCell({ children: [new Paragraph("a")] }), new TableCell({ children: [inner] })],
                    }),
                ],
            });
            const doc = new File({
                sections: [{ properties: { page: { size: { width: 12240, height: 15840 } } }, children: [outer] }],
            });

            new Formatter().format(doc.Document.View.Body);

            // Letter with 1 inch margins: 9360 twips of text width
            expect(inner.ColumnWidths).to.deep.equal([4680, 4680]);
        });

        describe("#getCellWidth", () => {
            it("sums the grid columns the cell spans", () => {
                const row = new TableRow({
                    children: [
                        new TableCell({ children: [new Paragraph("a")] }),
                        new TableCell({ columnSpan: 2, children: [new Paragraph("b")] }),
                    ],
                });
                const table = new Table({ columnWidths: [1000, 2000, 3000], rows: [row] });

                expect(table.getCellWidth(row, row.cells[0])).to.equal(1000);
                expect(table.getCellWidth(row, row.cells[1])).to.equal(5000);
            });

            it("returns undefined for a cell that is not in the row", () => {
                const row = new TableRow({ children: [new TableCell({ children: [new Paragraph("a")] })] });
                const table = new Table({ columnWidths: [1000], rows: [row] });

                expect(table.getCellWidth(row, new TableCell({ children: [] }))).to.be.undefined;
            });
        });
    });

    describe("Cell", () => {
        describe("#prepForXml", () => {
            it("inserts a paragraph at the end of the cell if it is empty", () => {
                const table = new Table({
                    rows: [
                        new TableRow({
                            children: [
                                new TableCell({
                                    children: [new Paragraph("hello")],
                                }),
                            ],
                        }),
                    ],
                });
                const tree = new Formatter().format(table);
                expect(tree).to.have.property("w:tbl").which.is.an("array");
                const row = tree["w:tbl"].find((x: any) => x["w:tr"]);
                expect(row).not.to.be.undefined;
                expect(row["w:tr"]).to.be.an("array").which.has.length.at.least(1);
                expect(row["w:tr"].find((x: any) => x["w:tc"])).to.deep.equal({
                    "w:tc": [
                        {
                            "w:p": [
                                {
                                    "w:r": [
                                        {
                                            "w:t": [
                                                {
                                                    _attr: {
                                                        "xml:space": "preserve",
                                                    },
                                                },
                                                "hello",
                                            ],
                                        },
                                    ],
                                },
                            ],
                        },
                    ],
                });
            });

            // it("inserts a paragraph at the end of the cell even if it has a child table", () => {
            //     const table = new Table({
            //         rows: [
            //             new TableRow({
            //                 children: [
            //                     new TableCell({
            //                         children: [new Paragraph("hello")],
            //                     }),
            //                 ],
            //             }),
            //         ],
            //     });
            //     table.getCell(0, 0).add(
            //         new Table({
            //             rows: [
            //                 new TableRow({
            //                     children: [
            //                         new TableCell({
            //                             children: [new Paragraph("hello")],
            //                         }),
            //                     ],
            //                 }),
            //             ],
            //         }),
            //     );
            //     const tree = new Formatter().format(table);
            //     expect(tree)
            //         .to.have.property("w:tbl")
            //         .which.is.an("array");
            //     const row = tree["w:tbl"].find((x) => x["w:tr"]);
            //     expect(row).not.to.be.undefined;
            //     expect(row["w:tr"])
            //         .to.be.an("array")
            //         .which.has.length.at.least(1);
            //     const cell = row["w:tr"].find((x) => x["w:tc"]);
            //     expect(cell).not.to.be.undefined;
            //     expect(cell["w:tc"][cell["w:tc"].length - 1]).to.deep.equal({
            //         "w:p": EMPTY_OBJECT,
            //     });
            // });

            // it("does not insert a paragraph if it already ends with one", () => {
            //     const table = new Table({
            //         rows: [
            //             new TableRow({
            //                 children: [
            //                     new TableCell({
            //                         children: [new Paragraph("hello")],
            //                     }),
            //                 ],
            //             }),
            //         ],
            //     });
            //     table.getCell(0, 0).add(new Paragraph("Hello"));
            //     const tree = new Formatter().format(table);
            //     expect(tree)
            //         .to.have.property("w:tbl")
            //         .which.is.an("array");
            //     const row = tree["w:tbl"].find((x) => x["w:tr"]);
            //     expect(row).not.to.be.undefined;
            //     expect(row["w:tr"])
            //         .to.be.an("array")
            //         .which.has.length.at.least(1);
            //     expect(row["w:tr"].find((x) => x["w:tc"])).to.deep.equal({
            //         "w:tc": [
            //             {
            //                 "w:p": [{ "w:r": [{ "w:t": [{ _attr: { "xml:space": "preserve" } }, "Hello"] }] }],
            //             },
            //         ],
            //     });
            // });
        });
    });

    describe("#float", () => {
        it("sets the table float properties", () => {
            const table = new Table({
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({
                                children: [new Paragraph("hello")],
                            }),
                        ],
                    }),
                ],
                float: {
                    horizontalAnchor: TableAnchorType.MARGIN,
                    verticalAnchor: TableAnchorType.PAGE,
                    absoluteHorizontalPosition: 10,
                    relativeHorizontalPosition: RelativeHorizontalPosition.CENTER,
                    absoluteVerticalPosition: 20,
                    relativeVerticalPosition: RelativeVerticalPosition.BOTTOM,
                    bottomFromText: 30,
                    topFromText: 40,
                    leftFromText: 50,
                    rightFromText: 60,
                },
            });
            const tree = new Formatter().format(table);
            expect(tree).to.have.property("w:tbl").which.is.an("array").with.has.length.at.least(1);
            expect(tree["w:tbl"][0]).to.deep.equal({
                "w:tblPr": [
                    {
                        "w:tblpPr": {
                            _attr: {
                                "w:horzAnchor": "margin",
                                "w:vertAnchor": "page",
                                "w:tblpX": 10,
                                "w:tblpXSpec": "center",
                                "w:tblpY": 20,
                                "w:tblpYSpec": "bottom",
                                "w:bottomFromText": 30,
                                "w:topFromText": 40,
                                "w:leftFromText": 50,
                                "w:rightFromText": 60,
                            },
                        },
                    },
                    WIDTHS,
                    BORDERS,
                ],
            });
        });

        it("writes a table lined up inline down the page and centered across it as a centered table in line with the text", () => {
            const table = new Table({
                rows: [
                    new TableRow({
                        children: [
                            new TableCell({
                                children: [new Paragraph("hello")],
                            }),
                        ],
                    }),
                ],
                float: {
                    horizontalAnchor: TableAnchorType.TEXT,
                    verticalAnchor: TableAnchorType.TEXT,
                    relativeHorizontalPosition: RelativeHorizontalPosition.CENTER,
                    relativeVerticalPosition: RelativeVerticalPosition.INLINE,
                },
            });
            const tree = new Formatter().format(table);
            expect(tree["w:tbl"][0]).to.deep.equal({
                "w:tblPr": [WIDTHS, { "w:jc": { _attr: { "w:val": "center" } } }, BORDERS],
            });
        });
    });
});
