import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { BorderStyle } from "@file/border";
import { VerticalAlignTable } from "@file/vertical-align";

import { WidthType } from "../table-width";
import { TextDirection, VerticalMergeType } from "./table-cell-components";
import { TableCellProperties } from "./table-cell-properties";

describe("TableCellProperties", () => {
    describe("#constructor", () => {
        it("creates an initially empty property object", () => {
            const properties = new TableCellProperties({});
            // The TableCellProperties is ignorable if there are no attributes,
            // which results in prepForXml returning undefined, which causes
            // the formatter to throw an error if that is the only object it
            // has been asked to format.
            expect(() => new Formatter().format(properties)).to.throw("XMLComponent did not format correctly");
        });

        it("adds grid span", () => {
            const properties = new TableCellProperties({ columnSpan: 1 });
            const tree = new Formatter().format(properties);
            expect(tree).to.deep.equal({ "w:tcPr": [{ "w:gridSpan": { _attr: { "w:val": 1 } } }] });
        });

        it("adds vertical merge", () => {
            const properties = new TableCellProperties({ verticalMerge: VerticalMergeType.CONTINUE });
            const tree = new Formatter().format(properties);
            expect(tree).to.deep.equal({ "w:tcPr": [{ "w:vMerge": { _attr: { "w:val": "continue" } } }] });
        });

        it("sets vertical align", () => {
            const properties = new TableCellProperties({ verticalAlign: VerticalAlignTable.BOTTOM });
            const tree = new Formatter().format(properties);
            expect(tree).to.deep.equal({ "w:tcPr": [{ "w:vAlign": { _attr: { "w:val": "bottom" } } }] });
        });

        it("should set width", () => {
            const properties = new TableCellProperties({
                width: {
                    size: 1,
                    type: WidthType.DXA,
                },
            });
            const tree = new Formatter().format(properties);
            expect(tree).to.deep.equal({ "w:tcPr": [{ "w:tcW": { _attr: { "w:type": "dxa", "w:w": 1 } } }] });
        });

        it("should set width using default of AUTO", () => {
            const properties = new TableCellProperties({
                width: {
                    size: 1,
                },
            });
            const tree = new Formatter().format(properties);
            expect(tree).to.deep.equal({ "w:tcPr": [{ "w:tcW": { _attr: { "w:type": "auto", "w:w": 1 } } }] });
        });

        it("sets shading", () => {
            const properties = new TableCellProperties({
                shading: {
                    fill: "ffffff",
                    color: "000000",
                },
            });
            const tree = new Formatter().format(properties);
            expect(tree).to.deep.equal({
                "w:tcPr": [{ "w:shd": { _attr: { "w:fill": "ffffff", "w:color": "000000", "w:val": "clear" } } }],
            });
        });

        it("writes noWrap when the cell's text doesn't wrap, after its shading and before its margins, as the schema orders them", () => {
            const properties = new TableCellProperties({
                margins: { top: 100 },
                wrapText: false,
                shading: { fill: "ffffff" },
            });
            const tree = new Formatter().format(properties);
            expect(tree).to.deep.equal({
                "w:tcPr": [
                    { "w:shd": { _attr: { "w:fill": "ffffff", "w:val": "clear" } } },
                    { "w:noWrap": {} },
                    { "w:tcMar": [{ "w:top": { _attr: { "w:type": "dxa", "w:w": 100 } } }] },
                ],
            });
        });

        it("writes nothing for text that wraps, as Word wraps a cell's text unless it says otherwise", () => {
            const properties = new TableCellProperties({ wrapText: true, includeIfEmpty: true });
            const tree = new Formatter().format(properties);
            expect(tree).to.deep.equal({ "w:tcPr": {} });
        });

        it("writes tcFitText when the cell's text is fitted to it, after its text direction and before its vertical alignment, as the schema orders them", () => {
            const properties = new TableCellProperties({
                verticalAlign: VerticalAlignTable.CENTER,
                fitText: true,
                textDirection: TextDirection.BOTTOM_TO_TOP_LEFT_TO_RIGHT,
            });
            const tree = new Formatter().format(properties);
            expect(tree).to.deep.equal({
                "w:tcPr": [
                    { "w:textDirection": { _attr: { "w:val": "btLr" } } },
                    { "w:tcFitText": {} },
                    { "w:vAlign": { _attr: { "w:val": "center" } } },
                ],
            });
        });

        it("writes nothing for text that isn't fitted to its cell", () => {
            const properties = new TableCellProperties({ fitText: false, includeIfEmpty: true });
            const tree = new Formatter().format(properties);
            expect(tree).to.deep.equal({ "w:tcPr": {} });
        });

        it("should set the TableCellBorders", () => {
            const properties = new TableCellProperties({
                borders: {
                    top: {
                        style: BorderStyle.DASH_DOT_STROKED,
                        color: "ff0000",
                        size: 3,
                    },
                },
            });

            const tree = new Formatter().format(properties);

            expect(tree["w:tcPr"][0]).to.deep.equal({
                "w:tcBorders": [{ "w:top": { _attr: { "w:val": "dashDotStroked", "w:sz": 3, "w:color": "ff0000" } } }],
            });
        });

        it("should set the margins", () => {
            const properties = new TableCellProperties({
                margins: {
                    marginUnitType: WidthType.DXA,
                    top: 5,
                    left: 10,
                    bottom: 15,
                    right: 20,
                },
            });

            const tree = new Formatter().format(properties);

            expect(tree["w:tcPr"][0]).to.deep.equal({
                "w:tcMar": [
                    { "w:top": { _attr: { "w:type": "dxa", "w:w": 5 } } },
                    { "w:left": { _attr: { "w:type": "dxa", "w:w": 10 } } },
                    { "w:bottom": { _attr: { "w:type": "dxa", "w:w": 15 } } },
                    { "w:right": { _attr: { "w:type": "dxa", "w:w": 20 } } },
                ],
            });
        });

        it("should not add margins when all margin values are undefined", () => {
            const properties = new TableCellProperties({
                margins: {},
            });
            expect(() => new Formatter().format(properties)).to.throw("XMLComponent did not format correctly");
        });

        it("sets cellIns to track cell insertion", () => {
            const cellProperties = new TableCellProperties({ insertion: { id: 1, author: "Firstname Lastname", date: "123" } });
            const tree = new Formatter().format(cellProperties);
            expect(tree).to.deep.equal({
                "w:tcPr": [{ "w:cellIns": { _attr: { "w:id": 1, "w:author": "Firstname Lastname", "w:date": "123" } } }],
            });
        });

        it("sets cellDel to track cell deletion", () => {
            const cellProperties = new TableCellProperties({ deletion: { id: 1, author: "Firstname Lastname", date: "123" } });
            const tree = new Formatter().format(cellProperties);
            expect(tree).to.deep.equal({
                "w:tcPr": [{ "w:cellDel": { _attr: { "w:id": 1, "w:author": "Firstname Lastname", "w:date": "123" } } }],
            });
        });

        it("sets cellMerge to track vertical merge revision", () => {
            const cellProperties = new TableCellProperties({
                cellMerge: { id: 1, author: "Firstname Lastname", date: "123", verticalMerge: "rest" },
            });
            const tree = new Formatter().format(cellProperties);
            expect(tree).to.deep.equal({
                "w:tcPr": [
                    { "w:cellMerge": { _attr: { "w:id": 1, "w:author": "Firstname Lastname", "w:date": "123", "w:vMerge": "rest" } } },
                ],
            });
        });

        // The schema's EG_CellMarkupElements allows only one of the three in a cell. They are all written on purpose, as Word
        // reads them all and writes them all back, and leaving one out would lose someone's tracked change (#4264)
        it("should write both the insertion and the deletion of a cell, as Word keeps both", () => {
            const cellProperties = new TableCellProperties({
                insertion: { id: 1, author: "John Doe", date: "122" },
                deletion: { id: 2, author: "Jane Smith", date: "123" },
            });
            const tree = new Formatter().format(cellProperties);
            expect(tree).to.deep.equal({
                "w:tcPr": [
                    { "w:cellIns": { _attr: { "w:id": 1, "w:author": "John Doe", "w:date": "122" } } },
                    { "w:cellDel": { _attr: { "w:id": 2, "w:author": "Jane Smith", "w:date": "123" } } },
                ],
            });
        });

        it("should write the insertion, the deletion and the merge of a cell, as Word keeps all three", () => {
            const cellProperties = new TableCellProperties({
                insertion: { id: 1, author: "John Doe", date: "122" },
                deletion: { id: 2, author: "Jane Smith", date: "123" },
                cellMerge: { id: 3, author: "John Doe", date: "124", verticalMerge: "rest" },
            });
            const tree = new Formatter().format(cellProperties);
            expect(tree).to.deep.equal({
                "w:tcPr": [
                    { "w:cellIns": { _attr: { "w:id": 1, "w:author": "John Doe", "w:date": "122" } } },
                    { "w:cellDel": { _attr: { "w:id": 2, "w:author": "Jane Smith", "w:date": "123" } } },
                    { "w:cellMerge": { _attr: { "w:id": 3, "w:author": "John Doe", "w:date": "124", "w:vMerge": "rest" } } },
                ],
            });
        });

        it("should add a revision property", () => {
            const cellProperties = new TableCellProperties({
                revision: {
                    id: 1,
                    author: "Firstname Lastname",
                    date: "123",
                },
            });
            const tree = new Formatter().format(cellProperties);
            expect(tree).to.deep.equal({
                "w:tcPr": [
                    {
                        "w:tcPrChange": [
                            {
                                _attr: {
                                    "w:author": "Firstname Lastname",
                                    "w:date": "123",
                                    "w:id": 1,
                                },
                            },
                            {
                                "w:tcPr": {},
                            },
                        ],
                    },
                ],
            });
        });

        it("should leave out the revision of the earlier properties, as CT_TcPrInner has no tcPrChange", () => {
            const previous = { columnSpan: 2, revision: { id: 1, author: "John Doe", date: "122" } };
            const cellProperties = new TableCellProperties({
                revision: { ...previous, id: 2, author: "Firstname Lastname", date: "123" },
            });
            const tree = new Formatter().format(cellProperties);
            expect(tree).to.deep.equal({
                "w:tcPr": [
                    {
                        "w:tcPrChange": [
                            { _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 2 } },
                            { "w:tcPr": [{ "w:gridSpan": { _attr: { "w:val": 2 } } }] },
                        ],
                    },
                ],
            });
        });

        it("should write a merge revision before the previous cell properties, as the schema wants", () => {
            const cellProperties = new TableCellProperties({
                cellMerge: { id: 1, author: "Firstname Lastname", date: "123", verticalMerge: "rest" },
                revision: { id: 2, author: "Firstname Lastname", date: "123" },
            });
            const tree = new Formatter().format(cellProperties);
            expect(tree).to.deep.equal({
                "w:tcPr": [
                    { "w:cellMerge": { _attr: { "w:id": 1, "w:author": "Firstname Lastname", "w:date": "123", "w:vMerge": "rest" } } },
                    { "w:tcPrChange": [{ _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 2 } }, { "w:tcPr": {} }] },
                ],
            });
        });
    });

    describe("#setColumnWidth", () => {
        it("should put the width of the cell's columns first, replacing one given before", () => {
            const properties = new TableCellProperties({ columnSpan: 2 });
            properties.setColumnWidth(1000);
            properties.setColumnWidth(3000);

            expect(new Formatter().format(properties)).to.deep.equal({
                "w:tcPr": [{ "w:tcW": { _attr: { "w:type": "dxa", "w:w": 3000 } } }, { "w:gridSpan": { _attr: { "w:val": 2 } } }],
            });
        });

        it("should keep the cell's own width", () => {
            const properties = new TableCellProperties({ width: { size: 50, type: WidthType.PERCENTAGE } });
            properties.setColumnWidth(3000);

            expect(new Formatter().format(properties)).to.deep.equal({
                "w:tcPr": [{ "w:tcW": { _attr: { "w:type": "pct", "w:w": 2500 } } }],
            });
        });
    });
});
