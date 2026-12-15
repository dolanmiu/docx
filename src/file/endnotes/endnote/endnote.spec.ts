import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { Paragraph, TextRun } from "@file/paragraph";
import { Table, TableCell, TableRow } from "@file/table";

import { Endnote, EndnoteType } from "./endnote";

describe("Endnote", () => {
    describe("#constructor", () => {
        it("should create an endnote with an endnote type", () => {
            const endnote = new Endnote({
                id: 1,
                type: EndnoteType.SEPARATOR,
                children: [],
            });
            const tree = new Formatter().format(endnote);

            expect(Object.keys(tree)).to.deep.equal(["w:endnote"]);
            expect(tree["w:endnote"]).to.deep.equal({ _attr: { "w:type": "separator", "w:id": 1 } });
        });

        it("should create a endnote without a endnote type", () => {
            const endnote = new Endnote({
                id: 1,
                children: [],
            });
            const tree = new Formatter().format(endnote);

            expect(Object.keys(tree)).to.deep.equal(["w:endnote"]);
            expect(tree["w:endnote"]).to.deep.equal({ _attr: { "w:id": 1 } });
        });

        it("should append endnote ref run on the first endnote paragraph", () => {
            const endnote = new Endnote({
                id: 1,
                children: [new Paragraph({ children: [new TextRun("test-endnote")] })],
            });
            const tree = new Formatter().format(endnote);

            expect(tree).to.deep.equal({
                "w:endnote": [
                    {
                        _attr: {
                            "w:id": 1,
                        },
                    },
                    {
                        "w:p": [
                            {
                                "w:r": [
                                    {
                                        "w:rPr": [
                                            {
                                                "w:rStyle": {
                                                    _attr: {
                                                        "w:val": "EndnoteReference",
                                                    },
                                                },
                                            },
                                        ],
                                    },
                                    {
                                        "w:endnoteRef": {},
                                    },
                                ],
                            },
                            {
                                "w:r": [
                                    {
                                        "w:t": [
                                            {
                                                _attr: {
                                                    "xml:space": "preserve",
                                                },
                                            },
                                            "test-endnote",
                                        ],
                                    },
                                ],
                            },
                        ],
                    },
                ],
            });
        });

        it("should add multiple paragraphs", () => {
            const endnote = new Endnote({
                id: 1,
                children: [
                    new Paragraph({ children: [new TextRun("test-endnote")] }),
                    new Paragraph({ children: [new TextRun("test-endnote-2")] }),
                ],
            });
            const tree = new Formatter().format(endnote);

            expect(tree).to.deep.equal({
                "w:endnote": [
                    {
                        _attr: {
                            "w:id": 1,
                        },
                    },
                    {
                        "w:p": [
                            {
                                "w:r": [
                                    {
                                        "w:rPr": [
                                            {
                                                "w:rStyle": {
                                                    _attr: {
                                                        "w:val": "EndnoteReference",
                                                    },
                                                },
                                            },
                                        ],
                                    },
                                    {
                                        "w:endnoteRef": {},
                                    },
                                ],
                            },
                            {
                                "w:r": [
                                    {
                                        "w:t": [
                                            {
                                                _attr: {
                                                    "xml:space": "preserve",
                                                },
                                            },
                                            "test-endnote",
                                        ],
                                    },
                                ],
                            },
                        ],
                    },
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
                                            "test-endnote-2",
                                        ],
                                    },
                                ],
                            },
                        ],
                    },
                ],
            });
        });

        it("should put the number in a paragraph of its own before a table the endnote starts with", () => {
            const mark = { "w:r": [{ "w:rPr": [{ "w:rStyle": { _attr: { "w:val": "EndnoteReference" } } }] }, { "w:endnoteRef": {} }] };
            const table = new Table({ rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("Cell")] })] })] });
            const after = new Paragraph("After");

            expect(new Formatter().format(new Endnote({ id: 1, children: [table, after] }))).to.deep.equal({
                "w:endnote": [{ _attr: { "w:id": 1 } }, { "w:p": [mark] }, new Formatter().format(table), new Formatter().format(after)],
            });
        });

        it("should put the number in the paragraph before a table, when the endnote starts with a paragraph", () => {
            const table = new Table({ rows: [new TableRow({ children: [new TableCell({ children: [new Paragraph("Cell")] })] })] });
            const tree = new Formatter().format(new Endnote({ id: 1, children: [new Paragraph("Before"), table] }));

            expect(Object.keys(tree["w:endnote"][1])).to.deep.equal(["w:p"]);
            expect(JSON.stringify(tree["w:endnote"][1])).to.contain("w:endnoteRef").and.to.contain("Before");
            expect(tree["w:endnote"][2]).to.deep.equal(new Formatter().format(table));
            expect(tree["w:endnote"]).to.have.length(3);
        });
    });
});
