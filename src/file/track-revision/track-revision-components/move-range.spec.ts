import { describe, expect, it } from "vitest";

import { Formatter } from "@export/formatter";
import { File } from "@file/file";
import { Paragraph } from "@file/paragraph";

import { MoveFromRangeEnd, MoveFromRangeStart, MoveToRangeEnd, MoveToRangeStart } from "./move-range";

const options = { id: 1, name: "move1", author: "Author", date: "2020-10-06T09:00:00Z" };
const attributes = { "w:id": 1, "w:name": "move1", "w:author": "Author", "w:date": "2020-10-06T09:00:00Z" };

describe("move ranges", () => {
    it("should write the start with the name of the move, and the end with only the id", () => {
        const format = new Formatter();
        expect(format.format(new MoveFromRangeStart(options))).to.deep.equal({ "w:moveFromRangeStart": { _attr: attributes } });
        expect(format.format(new MoveFromRangeEnd(1))).to.deep.equal({ "w:moveFromRangeEnd": { _attr: { "w:id": 1 } } });
        expect(format.format(new MoveToRangeStart(options))).to.deep.equal({ "w:moveToRangeStart": { _attr: attributes } });
        expect(format.format(new MoveToRangeEnd(1))).to.deep.equal({ "w:moveToRangeEnd": { _attr: { "w:id": 1 } } });
    });

    it("should write an end after a paragraph, in a section's children", () => {
        const file = new File({
            sections: [{ children: [new Paragraph({ children: [new MoveFromRangeStart(options)] }), new MoveFromRangeEnd(1)] }],
        });
        const body = new Formatter().format(file.Document.View.Body, {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            viewWrapper: file.Document as any,
            file,
            stack: [],
        })["w:body"];

        expect(body.slice(0, 2)).to.deep.equal([
            { "w:p": [{ "w:moveFromRangeStart": { _attr: attributes } }] },
            { "w:moveFromRangeEnd": { _attr: { "w:id": 1 } } },
        ]);
    });
});
