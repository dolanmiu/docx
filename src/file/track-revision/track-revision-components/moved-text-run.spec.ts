import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";

import { MovedFromTextRun, MovedToTextRun } from "./moved-text-run";

const change = { id: 1, author: "Author", date: "2020-10-06T09:00:00Z" };
const attributes = { _attr: { "w:id": 1, "w:author": "Author", "w:date": "2020-10-06T09:00:00Z" } };
const run = { "w:r": [{ "w:rPr": [{ "w:b": {} }, { "w:bCs": {} }] }, { "w:t": [{ _attr: { "xml:space": "preserve" } }, "some text"] }] };

describe("MovedFromTextRun", () => {
    it("should write the text in w:t, not w:delText", () => {
        const tree = new Formatter().format(new MovedFromTextRun({ ...change, text: "some text", bold: true }));
        expect(tree).to.deep.equal({ "w:moveFrom": [attributes, run] });
    });
});

describe("MovedToTextRun", () => {
    it("should write the text", () => {
        const tree = new Formatter().format(new MovedToTextRun({ ...change, text: "some text", bold: true }));
        expect(tree).to.deep.equal({ "w:moveTo": [attributes, run] });
    });
});
