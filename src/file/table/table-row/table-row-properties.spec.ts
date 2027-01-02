import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { HeightRule } from "@file/table/table-row/table-row-height";

import { CellSpacingType } from "../table-cell-spacing";
import { TableRowProperties } from "./table-row-properties";

describe("TableRowProperties", () => {
    describe("#constructor", () => {
        it("creates an initially empty property object", () => {
            const rowProperties = new TableRowProperties({});
            // The TableRowProperties is ignorable if there are no attributes,
            // which results in prepForXml returning undefined, which causes
            // the formatter to throw an error if that is the only object it
            // has been asked to format.
            expect(() => new Formatter().format(rowProperties)).to.throw("XMLComponent did not format correctly");
        });

        it("sets cantSplit to avoid row been paginated", () => {
            const rowProperties = new TableRowProperties({ cantSplit: true });
            const tree = new Formatter().format(rowProperties);
            expect(tree).to.deep.equal({ "w:trPr": [{ "w:cantSplit": {} }] });
        });

        it("sets ins to track row insertion", () => {
            const rowProperties = new TableRowProperties({ insertion: { id: 1, author: "Firstname Lastname", date: "123" } });
            const tree = new Formatter().format(rowProperties);
            expect(tree).to.deep.equal({
                "w:trPr": [{ "w:ins": { _attr: { "w:id": 1, "w:author": "Firstname Lastname", "w:date": "123" } } }],
            });
        });

        it("sets del to track row deletion", () => {
            const rowProperties = new TableRowProperties({ deletion: { id: 1, author: "Firstname Lastname", date: "123" } });
            const tree = new Formatter().format(rowProperties);
            expect(tree).to.deep.equal({
                "w:trPr": [{ "w:del": { _attr: { "w:id": 1, "w:author": "Firstname Lastname", "w:date": "123" } } }],
            });
        });

        it("sets row as table header (repeat row on each page of table)", () => {
            const rowProperties = new TableRowProperties({ tableHeader: true });
            const tree = new Formatter().format(rowProperties);
            expect(tree).to.deep.equal({ "w:trPr": [{ "w:tblHeader": {} }] });
        });

        it("writes a row that can split and isn't a header row as off, the only false value Office takes there", () => {
            const rowProperties = new TableRowProperties({ cantSplit: false, tableHeader: false });
            const tree = new Formatter().format(rowProperties);
            expect(tree).to.deep.equal({
                "w:trPr": [{ "w:cantSplit": { _attr: { "w:val": "off" } } }, { "w:tblHeader": { _attr: { "w:val": "off" } } }],
            });
        });

        it("sets row height exact", () => {
            const rowProperties = new TableRowProperties({
                height: {
                    value: 100,
                    rule: HeightRule.EXACT,
                },
            });
            const tree = new Formatter().format(rowProperties);
            expect(tree).to.deep.equal({ "w:trPr": [{ "w:trHeight": { _attr: { "w:val": 100, "w:hRule": "exact" } } }] });
        });

        it("sets row height auto", () => {
            const rowProperties = new TableRowProperties({
                height: {
                    value: 100,
                    rule: HeightRule.AUTO,
                },
            });
            const tree = new Formatter().format(rowProperties);
            expect(tree).to.deep.equal({ "w:trPr": [{ "w:trHeight": { _attr: { "w:val": 100, "w:hRule": "auto" } } }] });
        });

        it("sets row height at least", () => {
            const rowProperties = new TableRowProperties({
                height: {
                    value: 100,
                    rule: HeightRule.ATLEAST,
                },
            });
            const tree = new Formatter().format(rowProperties);
            expect(tree).to.deep.equal({ "w:trPr": [{ "w:trHeight": { _attr: { "w:val": 100, "w:hRule": "atLeast" } } }] });
        });

        it("should add a table cell spacing property", () => {
            const rowProperties = new TableRowProperties({
                cellSpacing: {
                    value: 1234,
                    type: CellSpacingType.DXA,
                },
            });
            const tree = new Formatter().format(rowProperties);
            expect(tree).to.deep.equal({
                "w:trPr": [{ "w:tblCellSpacing": { _attr: { "w:type": "dxa", "w:w": 1234 } } }],
            });
        });

        it("should add a revision property", () => {
            const rowProperties = new TableRowProperties({
                revision: {
                    id: 1,
                    author: "Firstname Lastname",
                    date: "123",
                },
            });
            const tree = new Formatter().format(rowProperties);
            expect(tree).to.deep.equal({
                "w:trPr": [
                    {
                        "w:trPrChange": [
                            {
                                _attr: {
                                    "w:author": "Firstname Lastname",
                                    "w:date": "123",
                                    "w:id": 1,
                                },
                            },
                            {
                                "w:trPr": {},
                            },
                        ],
                    },
                ],
            });
        });

        it("should leave out the revision of the earlier properties, as CT_TrPrBase has no trPrChange", () => {
            const previous = { cantSplit: true, revision: { id: 1, author: "John Doe", date: "122" } };
            const rowProperties = new TableRowProperties({
                revision: { ...previous, id: 2, author: "Firstname Lastname", date: "123" },
            });
            const tree = new Formatter().format(rowProperties);
            expect(tree).to.deep.equal({
                "w:trPr": [
                    {
                        "w:trPrChange": [
                            { _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 2 } },
                            { "w:trPr": [{ "w:cantSplit": {} }] },
                        ],
                    },
                ],
            });
        });

        it("should leave out the insertion of the earlier properties, as CT_TrPrBase has no ins", () => {
            const previous = { cantSplit: true, insertion: { id: 1, author: "John Doe", date: "122" } };
            const rowProperties = new TableRowProperties({
                revision: { ...previous, id: 2, author: "Firstname Lastname", date: "123" },
            });
            const tree = new Formatter().format(rowProperties);
            expect(tree).to.deep.equal({
                "w:trPr": [
                    {
                        "w:trPrChange": [
                            { _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 2 } },
                            { "w:trPr": [{ "w:cantSplit": {} }] },
                        ],
                    },
                ],
            });
        });

        it("should leave out the deletion of the earlier properties, as CT_TrPrBase has no del", () => {
            const previous = { cantSplit: true, deletion: { id: 1, author: "John Doe", date: "122" } };
            const rowProperties = new TableRowProperties({
                revision: { ...previous, id: 2, author: "Firstname Lastname", date: "123" },
            });
            const tree = new Formatter().format(rowProperties);
            expect(tree).to.deep.equal({
                "w:trPr": [
                    {
                        "w:trPrChange": [
                            { _attr: { "w:author": "Firstname Lastname", "w:date": "123", "w:id": 2 } },
                            { "w:trPr": [{ "w:cantSplit": {} }] },
                        ],
                    },
                ],
            });
        });

        it("writes a revision's previous cantSplit and tableHeader of false as off", () => {
            const rowProperties = new TableRowProperties({
                cantSplit: true,
                tableHeader: true,
                revision: {
                    id: 1,
                    author: "Firstname Lastname",
                    date: "123",
                    cantSplit: false,
                    tableHeader: false,
                },
            });
            const tree = new Formatter().format(rowProperties);
            expect(tree).to.deep.equal({
                "w:trPr": [
                    { "w:cantSplit": {} },
                    { "w:tblHeader": {} },
                    {
                        "w:trPrChange": [
                            {
                                _attr: {
                                    "w:author": "Firstname Lastname",
                                    "w:date": "123",
                                    "w:id": 1,
                                },
                            },
                            {
                                "w:trPr": [
                                    { "w:cantSplit": { _attr: { "w:val": "off" } } },
                                    { "w:tblHeader": { _attr: { "w:val": "off" } } },
                                ],
                            },
                        ],
                    },
                ],
            });
        });
    });
});
