import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";

import { InsertedTextRun } from "./inserted-text-run";

describe("InsertedTextRun", () => {
    describe("#constructor", () => {
        it("should create a inserted text run", () => {
            const insertedTextRun = new InsertedTextRun({ text: "some text", id: 0, date: "123", author: "Author" });
            const tree = new Formatter().format(insertedTextRun);
            expect(tree).to.deep.equal({
                "w:ins": [
                    {
                        _attr: {
                            "w:author": "Author",
                            "w:date": "123",
                            "w:id": 0,
                        },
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
                                    "some text",
                                ],
                            },
                        ],
                    },
                ],
            });
        });

        it("should put the run in a w:del in the w:ins when it was deleted after it was inserted", () => {
            const insertedTextRun = new InsertedTextRun({
                text: "some text",
                bold: true,
                id: 0,
                date: "123",
                author: "Author",
                deletion: { id: 1, date: "456", author: "Reviewer" },
            });
            const tree = new Formatter().format(insertedTextRun);
            expect(tree).to.deep.equal({
                "w:ins": [
                    { _attr: { "w:id": 0, "w:author": "Author", "w:date": "123" } },
                    {
                        "w:del": [
                            { _attr: { "w:id": 1, "w:author": "Reviewer", "w:date": "456" } },
                            {
                                "w:r": [
                                    { "w:rPr": [{ "w:b": {} }, { "w:bCs": {} }] },
                                    { "w:delText": [{ _attr: { "xml:space": "preserve" } }, "some text"] },
                                ],
                            },
                        ],
                    },
                ],
            });
        });

        it("should take only the change from the deletion, not other properties it has", () => {
            const change = { id: 0, date: "123", author: "Author" };
            const deletion = { id: 1, date: "456", author: "Reviewer" };
            const other = { ...deletion, text: "other text" };
            const format = (options: ConstructorParameters<typeof InsertedTextRun>[0]): object =>
                new Formatter().format(new InsertedTextRun(options));
            expect(format({ text: "some text", ...change, deletion: other })).to.deep.equal(
                format({ text: "some text", ...change, deletion }),
            );
        });
    });
});
